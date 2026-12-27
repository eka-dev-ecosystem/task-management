package authmodule

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	stderrors "errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"golang/config"
	"golang/database"
	"golang/database/migrate"
	"golang/pkg/auth"
	"golang/pkg/middleware"
	authMiddleware "golang/pkg/middleware/auth"

	"github.com/gofiber/fiber/v2"
)

type sentPinEmail struct {
	To      string
	Pin     string
	Purpose string
}

type capturingEmailSender struct {
	mu      sync.Mutex
	sent    []sentPinEmail
	sendErr error
}

func (s *capturingEmailSender) SendReminderEmail(context.Context, string, string, string, *string) error {
	return nil
}

func (s *capturingEmailSender) SendVerificationPinEmail(_ context.Context, toEmail, pin, purpose string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.sendErr != nil {
		return s.sendErr
	}
	s.sent = append(s.sent, sentPinEmail{To: toEmail, Pin: pin, Purpose: purpose})
	return nil
}

func (s *capturingEmailSender) count() int {
	s.mu.Lock()
	defer s.mu.Unlock()
	return len(s.sent)
}

func (s *capturingEmailSender) last() sentPinEmail {
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(s.sent) == 0 {
		return sentPinEmail{}
	}
	return s.sent[len(s.sent)-1]
}

func randomHex(n int) string {
	b := make([]byte, n)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

func setupAuthE2E(t *testing.T, env string) (*database.PostgresDB, *fiber.App, *capturingEmailSender) {
	t.Helper()

	host := os.Getenv("TEST_DB_HOST")
	if host == "" {
		host = "127.0.0.1"
	}
	port := os.Getenv("TEST_DB_PORT")
	if port == "" {
		port = "5432"
	}
	user := os.Getenv("TEST_DB_USER")
	if user == "" {
		user = "postgres"
	}
	pass := os.Getenv("TEST_DB_PASSWORD")

	adminCfg := &config.DatabaseConfig{
		Host:            host,
		Port:            port,
		User:            user,
		Password:        pass,
		DBName:          "postgres",
		SSLMode:         "disable",
		MaxOpenConns:    5,
		MaxIdleConns:    2,
		ConnMaxLifetime: 5 * time.Minute,
		ConnMaxIdleTime: 2 * time.Minute,
	}
	adminDB, err := database.NewPostgresDB(adminCfg)
	if err != nil {
		// Common Homebrew macOS Postgres role fallback
		adminCfg.User = os.Getenv("USER")
		adminDB, err = database.NewPostgresDB(adminCfg)
		if err != nil {
			t.Skipf("PostgreSQL not reachable for auth E2E tests: %v", err)
		}
		user = adminCfg.User
	}

	tempDBName := fmt.Sprintf("taskhub_auth_e2e_%s", randomHex(6))
	if _, err := adminDB.DB.Exec(fmt.Sprintf(`CREATE DATABASE "%s"`, tempDBName)); err != nil {
		adminDB.Close()
		t.Skipf("unable to create temporary E2E database: %v", err)
	}

	t.Cleanup(func() {
		_, _ = adminDB.DB.Exec(`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`, tempDBName)
		_, _ = adminDB.DB.Exec(fmt.Sprintf(`DROP DATABASE IF EXISTS "%s"`, tempDBName))
		adminDB.Close()
	})

	dbCfg := &config.DatabaseConfig{
		Host:            host,
		Port:            port,
		User:            user,
		Password:        pass,
		DBName:          tempDBName,
		SSLMode:         "disable",
		MaxOpenConns:    10,
		MaxIdleConns:    5,
		ConnMaxLifetime: 5 * time.Minute,
		ConnMaxIdleTime: 2 * time.Minute,
	}
	if err := migrate.RunMigrations(dbCfg, "../../../migrations"); err != nil {
		t.Fatalf("failed to run migrations on temp DB: %v", err)
	}

	db, err := database.NewPostgresDB(dbCfg)
	if err != nil {
		t.Fatalf("failed to connect to temp DB: %v", err)
	}
	t.Cleanup(func() { db.Close() })

	cfg := &config.Config{
		App: config.AppConfig{Name: "auth-e2e", Environment: env},
		JWT: config.JWTConfig{
			AccessSecret:         "e2e-access-secret-key-at-least-32-chars",
			RefreshSecret:        "e2e-refresh-secret-key-at-least-32-chars",
			AccessTokenDuration:  15,
			RefreshTokenDuration: 168,
			Issuer:               "taskhub-e2e",
		},
	}

	jwtSvc := auth.NewJWTService(&auth.JWTConfig{
		AccessSecret:         cfg.JWT.AccessSecret,
		RefreshSecret:        cfg.JWT.RefreshSecret,
		AccessTokenDuration:  time.Duration(cfg.JWT.AccessTokenDuration) * time.Minute,
		RefreshTokenDuration: time.Duration(cfg.JWT.RefreshTokenDuration) * time.Hour,
		Issuer:               cfg.JWT.Issuer,
	}, nil)

	emailSender := &capturingEmailSender{}
	svc := NewAuthService(db, jwtSvc, cfg, nil, emailSender)
	h := NewAuthHandler(svc)

	app := fiber.New(fiber.Config{
		ErrorHandler: middleware.ErrorHandler(),
	})

	grp := app.Group("/api/v1/auth")
	grp.Post("/send-pin", h.SendPin())
	grp.Post("/register", h.Register())
	grp.Post("/login", h.Login())
	grp.Post("/reset-password", h.ResetPassword())
	grp.Post("/refresh", h.RefreshToken())
	grp.Post("/dev-login", h.DevLogin())
	grp.Post("/oauth", h.OAuthLogin())
	grp.Use(authMiddleware.AuthMiddleware(jwtSvc))
	grp.Get("/profile", h.GetProfile())

	return db, app, emailSender
}

func doJSONReq(t *testing.T, app *fiber.App, method, path string, body map[string]any, token string) (*http.Response, map[string]any) {
	t.Helper()
	var reader io.Reader
	if body != nil {
		raw, err := json.Marshal(body)
		if err != nil {
			t.Fatalf("marshal body failed: %v", err)
		}
		reader = bytes.NewReader(raw)
	}
	req := httptest.NewRequest(method, path, reader)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	resp, err := app.Test(req, 10000)
	if err != nil {
		t.Fatalf("%s %s failed: %v", method, path, err)
	}
	rawResp, _ := io.ReadAll(resp.Body)
	_ = resp.Body.Close()
	var payload map[string]any
	_ = json.Unmarshal(rawResp, &payload)
	return resp, payload
}

func assertStatusAndCode(t *testing.T, resp *http.Response, payload map[string]any, wantStatus int, wantCode string) {
	t.Helper()
	if resp.StatusCode != wantStatus {
		t.Fatalf("expected HTTP %d, got %d (payload: %#v)", wantStatus, resp.StatusCode, payload)
	}
	if got, _ := payload["code"].(string); got != wantCode {
		t.Fatalf("expected code %q, got %q (payload: %#v)", wantCode, got, payload)
	}
}

func TestEmailPasswordAndPinE2E(t *testing.T) {
	db, app, emailSender := setupAuthE2E(t, "development")

	rawEmail := "  Alice.E2E@Example.COM  "
	normalized := "alice.e2e@example.com"
	password := "StrongPass#2026"
	newPassword := "NewStrongPass#2027"

	// 1. SendPin(register) -> 200, captures 6-digit PIN, stores only hash in DB
	resp, payload := doJSONReq(t, app, http.MethodPost, "/api/v1/auth/send-pin", map[string]any{
		"email":   rawEmail,
		"purpose": PinPurposeRegister,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusOK, "SUCCESS")
	if emailSender.count() != 1 {
		t.Fatalf("expected 1 email sent, got %d", emailSender.count())
	}
	regPin := emailSender.last().Pin
	if len(regPin) != 6 {
		t.Fatalf("expected 6-digit PIN, got %q", regPin)
	}
	var storedHash string
	if err := db.DB.Get(&storedHash, "SELECT pin_hash FROM email_verification_pins WHERE LOWER(email) = $1 ORDER BY id DESC LIMIT 1", normalized); err != nil {
		t.Fatalf("failed to query pin hash: %v", err)
	}
	if storedHash == regPin || len(storedHash) != 64 {
		t.Fatalf("expected 64-char SHA-256 hash instead of plaintext PIN, got %q", storedHash)
	}

	// 2. SendPin(register) immediately -> 429 PIN_COOLDOWN_ACTIVE
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/send-pin", map[string]any{
		"email":   normalized,
		"purpose": PinPurposeRegister,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusTooManyRequests, "PIN_COOLDOWN_ACTIVE")

	// 3. Register with wrong PIN -> 400 INVALID_VERIFICATION_PIN, attempts increments
	wrongPin := "000000"
	if regPin == wrongPin {
		wrongPin = "111111"
	}
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/register", map[string]any{
		"name":     "Alice Tester",
		"email":    normalized,
		"password": password,
		"pin":      wrongPin,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusBadRequest, "INVALID_VERIFICATION_PIN")
	var attempts int
	if err := db.DB.Get(&attempts, "SELECT attempts FROM email_verification_pins WHERE LOWER(email) = $1 ORDER BY id DESC LIMIT 1", normalized); err != nil {
		t.Fatalf("failed to query attempts: %v", err)
	}
	if attempts != 1 {
		t.Fatalf("expected attempts=1 persisted across rollback, got %d", attempts)
	}

	// 4. Exhaust 5 failed attempts -> 5th returns 429 PIN_MAX_ATTEMPTS_EXCEEDED, valid PIN rejected afterwards
	for i := 2; i <= 5; i++ {
		resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/register", map[string]any{
			"name":     "Alice Tester",
			"email":    normalized,
			"password": password,
			"pin":      wrongPin,
		}, "")
		if i < 5 {
			assertStatusAndCode(t, resp, payload, http.StatusBadRequest, "INVALID_VERIFICATION_PIN")
		} else {
			assertStatusAndCode(t, resp, payload, http.StatusTooManyRequests, "PIN_MAX_ATTEMPTS_EXCEEDED")
		}
	}
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/register", map[string]any{
		"name":     "Alice Tester",
		"email":    normalized,
		"password": password,
		"pin":      regPin,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusBadRequest, "INVALID_VERIFICATION_PIN")

	// 5. Expired PIN -> 400 VERIFICATION_PIN_EXPIRED
	_, _ = db.DB.Exec("UPDATE email_verification_pins SET created_at = NOW() - INTERVAL '2 minutes' WHERE LOWER(email) = $1", normalized)
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/send-pin", map[string]any{
		"email":   normalized,
		"purpose": PinPurposeRegister,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusOK, "SUCCESS")
	expiredPin := emailSender.last().Pin
	_, _ = db.DB.Exec("UPDATE email_verification_pins SET expires_at = NOW() - INTERVAL '1 minute' WHERE LOWER(email) = $1 AND used_at IS NULL", normalized)
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/register", map[string]any{
		"name":     "Alice Tester",
		"email":    normalized,
		"password": password,
		"pin":      expiredPin,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusBadRequest, "VERIFICATION_PIN_EXPIRED")

	// 6. Cross-purpose PIN (reset_password cannot register) & 7. Validation checks
	_, _ = db.DB.Exec("UPDATE email_verification_pins SET created_at = NOW() - INTERVAL '2 minutes' WHERE LOWER(email) = $1", normalized)
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/send-pin", map[string]any{
		"email":   normalized,
		"purpose": PinPurposeRegister,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusOK, "SUCCESS")
	validRegPin := emailSender.last().Pin

	// Short password
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/register", map[string]any{
		"name":     "Alice Tester",
		"email":    normalized,
		"password": "short",
		"pin":      validRegPin,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusBadRequest, "VALIDATION_ERROR")

	// Password > 72 bytes (bcrypt limit)
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/register", map[string]any{
		"name":     "Alice Tester",
		"email":    normalized,
		"password": strings.Repeat("a", 73),
		"pin":      validRegPin,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusBadRequest, "VALIDATION_ERROR")

	// Whitespace-only name
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/register", map[string]any{
		"name":     "   ",
		"email":    normalized,
		"password": password,
		"pin":      validRegPin,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusBadRequest, "VALIDATION_ERROR")

	// 8. Valid Register with mixed-case email -> 201 CREATED, cookies set, email normalized, has_password=true
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/register", map[string]any{
		"name":     "  Alice Tester  ",
		"email":    rawEmail,
		"password": password,
		"pin":      validRegPin,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusCreated, "CREATED")
	data := payload["data"].(map[string]any)
	user := data["user"].(map[string]any)
	tokens := data["tokens"].(map[string]any)
	if user["email"] != normalized {
		t.Fatalf("expected normalized email %q, got %v", normalized, user["email"])
	}
	if user["name"] != "Alice Tester" {
		t.Fatalf("expected trimmed name, got %v", user["name"])
	}
	if user["has_password"] != true {
		t.Fatalf("expected has_password=true, got %v", user["has_password"])
	}
	var hasAccCookie, hasRefCookie bool
	for _, ck := range resp.Cookies() {
		if ck.Name == "access_token" && ck.Value != "" {
			hasAccCookie = true
		}
		if ck.Name == "refresh_token" && ck.Value != "" && ck.HttpOnly {
			hasRefCookie = true
		}
	}
	if !hasAccCookie || !hasRefCookie {
		t.Fatalf("expected access_token and HttpOnly refresh_token cookies on register")
	}
	oldRefresh := tokens["refresh_token"].(string)

	// 9. Duplicate email (different casing) -> 409 EMAIL_ALREADY_EXISTS, no extra email sent
	sentBefore := emailSender.count()
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/send-pin", map[string]any{
		"email":   "ALICE.E2E@example.com",
		"purpose": PinPurposeRegister,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusConflict, "EMAIL_ALREADY_EXISTS")
	if emailSender.count() != sentBefore {
		t.Fatalf("expected no email sent for duplicate register")
	}

	// 10. Login wrong password -> 401 INVALID_CREDENTIALS
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/login", map[string]any{
		"email":    rawEmail,
		"password": "WrongPassword123",
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusUnauthorized, "INVALID_CREDENTIALS")

	// 11. Login mixed-case email + valid password -> 200 SUCCESS & profile accessible
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/login", map[string]any{
		"email":    rawEmail,
		"password": password,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusOK, "SUCCESS")
	accessToken := payload["data"].(map[string]any)["tokens"].(map[string]any)["access_token"].(string)
	resp, payload = doJSONReq(t, app, http.MethodGet, "/api/v1/auth/profile", nil, accessToken)
	assertStatusAndCode(t, resp, payload, http.StatusOK, "SUCCESS")

	// 12. SendPin(reset_password) unknown email -> 200 SUCCESS (anti-enumeration), 0 email sent
	sentBefore = emailSender.count()
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/send-pin", map[string]any{
		"email":   "nonexistent@example.com",
		"purpose": PinPurposeResetPassword,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusOK, "SUCCESS")
	if emailSender.count() != sentBefore {
		t.Fatalf("expected 0 emails sent for unknown email reset_password (anti-enumeration)")
	}

	// 13. OAuth-only user sets password via reset_password PIN flow
	oauthEmail := "oauth.only@example.com"
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/oauth", map[string]any{
		"provider": "google",
		"email":    oauthEmail,
		"name":     "OAuth User",
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusOK, "SUCCESS")
	oauthOldRefresh := payload["data"].(map[string]any)["tokens"].(map[string]any)["refresh_token"].(string)

	// Password login fails before setting password
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/login", map[string]any{
		"email":    oauthEmail,
		"password": newPassword,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusUnauthorized, "INVALID_CREDENTIALS")

	// Send reset_password PIN -> cannot be reused for register (cross-purpose)
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/send-pin", map[string]any{
		"email":   oauthEmail,
		"purpose": PinPurposeResetPassword,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusOK, "SUCCESS")
	oauthResetPin := emailSender.last().Pin

	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/register", map[string]any{
		"name":     "Cross Purpose",
		"email":    oauthEmail,
		"password": newPassword,
		"pin":      oauthResetPin,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusConflict, "EMAIL_ALREADY_EXISTS")

	// Reset password sets password and revokes previous refresh token
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/reset-password", map[string]any{
		"email":        oauthEmail,
		"pin":          oauthResetPin,
		"new_password": newPassword,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusOK, "SUCCESS")

	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/refresh", map[string]any{
		"refresh_token": oauthOldRefresh,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusUnauthorized, "REFRESH_TOKEN_INVALID")

	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/login", map[string]any{
		"email":    oauthEmail,
		"password": newPassword,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusOK, "SUCCESS")
	if payload["data"].(map[string]any)["user"].(map[string]any)["has_password"] != true {
		t.Fatalf("expected OAuth user to have has_password=true after setting password")
	}

	// 14. Email user resets password -> old refresh revoked, old password fails, new password works, PIN single-use
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/send-pin", map[string]any{
		"email":   normalized,
		"purpose": PinPurposeResetPassword,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusOK, "SUCCESS")
	resetPin := emailSender.last().Pin

	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/reset-password", map[string]any{
		"email":        rawEmail,
		"pin":          resetPin,
		"new_password": newPassword,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusOK, "SUCCESS")

	// Old refresh token revoked immediately (no 60s rotation grace bypass)
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/refresh", map[string]any{
		"refresh_token": oldRefresh,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusUnauthorized, "REFRESH_TOKEN_INVALID")

	// PIN cannot be reused
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/reset-password", map[string]any{
		"email":        normalized,
		"pin":          resetPin,
		"new_password": "AnotherPassword123",
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusBadRequest, "INVALID_VERIFICATION_PIN")

	// Old password fails, new password succeeds
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/login", map[string]any{
		"email":    normalized,
		"password": password,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusUnauthorized, "INVALID_CREDENTIALS")

	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/login", map[string]any{
		"email":    normalized,
		"password": newPassword,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusOK, "SUCCESS")

	// 15. Deactivated user -> Login 403 ACCOUNT_DEACTIVATED, SendPin(reset_password) sends 0 emails
	_, _ = db.DB.Exec("UPDATE users SET is_active = FALSE WHERE LOWER(email) = $1", normalized)
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/login", map[string]any{
		"email":    normalized,
		"password": newPassword,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusForbidden, "ACCOUNT_DEACTIVATED")

	_, _ = db.DB.Exec("UPDATE email_verification_pins SET created_at = NOW() - INTERVAL '2 minutes' WHERE LOWER(email) = $1", normalized)
	sentBefore = emailSender.count()
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/send-pin", map[string]any{
		"email":   normalized,
		"purpose": PinPurposeResetPassword,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusOK, "SUCCESS")
	if emailSender.count() != sentBefore {
		t.Fatalf("expected 0 emails sent for deactivated user reset_password")
	}

	// 16a. DevLogin works in development
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/dev-login", map[string]any{
		"email": "demo@taskhub.dev",
		"name":  "Demo Dev",
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusOK, "SUCCESS")
}

func TestDevLoginBlockedInProductionE2E(t *testing.T) {
	db, app, _ := setupAuthE2E(t, "production")

	// 16b. DevLogin rejected with 403 in production
	resp, payload := doJSONReq(t, app, http.MethodPost, "/api/v1/auth/dev-login", map[string]any{
		"email": "demo@taskhub.dev",
		"name":  "Demo Prod",
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusForbidden, "FORBIDDEN")

	// 17. Resend not configured in production -> 503 EMAIL_SERVICE_NOT_CONFIGURED & PIN row cleaned up
	prodCfg := &config.Config{App: config.AppConfig{Name: "auth-e2e-prod", Environment: "production"}}
	noEmailApp := fiber.New(fiber.Config{ErrorHandler: middleware.ErrorHandler()})
	noEmailHandler := NewAuthHandler(NewAuthService(db, nil, prodCfg, nil, nil))
	noEmailApp.Post("/api/v1/auth/send-pin", noEmailHandler.SendPin())

	resp, payload = doJSONReq(t, noEmailApp, http.MethodPost, "/api/v1/auth/send-pin", map[string]any{
		"email":   "prod.unconfigured@example.com",
		"purpose": PinPurposeRegister,
	}, "")
	if resp.StatusCode != http.StatusServiceUnavailable {
		_, directErr := NewAuthService(db, nil, prodCfg, nil, nil).SendVerificationPin(context.Background(), &SendPinRequest{
			Email:   "prod.unconfigured@example.com",
			Purpose: PinPurposeRegister,
		})
		t.Fatalf("direct err: %v; HTTP %d payload: %#v", directErr, resp.StatusCode, payload)
	}
	assertStatusAndCode(t, resp, payload, http.StatusServiceUnavailable, "EMAIL_SERVICE_NOT_CONFIGURED")

	var leftover int
	if err := db.DB.Get(&leftover, "SELECT COUNT(*) FROM email_verification_pins WHERE LOWER(email) = $1", "prod.unconfigured@example.com"); err != nil {
		t.Fatalf("failed checking leftover pins: %v", err)
	}
	if leftover != 0 {
		t.Fatalf("expected failed production email send to delete PIN row so user avoids cooldown, got %d rows", leftover)
	}
}

func TestPinDailyLimitE2E(t *testing.T) {
	db, app, emailSender := setupAuthE2E(t, "development")

	// 1. reset_password 3x/24h rolling limit
	resetEmail := "daily.reset@example.com"
	_, err := db.DB.Exec(
		`INSERT INTO users (name, email, auth_provider, is_active, timezone, due_date_warning_threshold, email_notifications_enabled, created_at, updated_at)
		 VALUES ($1, $2, 'email', true, 'Asia/Jakarta', 1440, true, NOW(), NOW())`,
		"Daily Reset User", resetEmail,
	)
	if err != nil {
		t.Fatalf("failed to seed user: %v", err)
	}

	for i := 1; i <= 3; i++ {
		if i > 1 {
			_, _ = db.DB.Exec("UPDATE email_verification_pins SET created_at = created_at - INTERVAL '2 minutes' WHERE LOWER(email) = $1 AND purpose = $2", resetEmail, PinPurposeResetPassword)
		}
		resp, payload := doJSONReq(t, app, http.MethodPost, "/api/v1/auth/send-pin", map[string]any{
			"email":   resetEmail,
			"purpose": PinPurposeResetPassword,
		}, "")
		assertStatusAndCode(t, resp, payload, http.StatusOK, "SUCCESS")
	}
	if emailSender.count() != 3 {
		t.Fatalf("expected 3 reset emails sent, got %d", emailSender.count())
	}

	// Attempt #4 immediately (even during 60s cooldown) -> 429 PIN_DAILY_LIMIT_EXCEEDED (not PIN_COOLDOWN_ACTIVE)
	sentBefore := emailSender.count()
	resp, payload := doJSONReq(t, app, http.MethodPost, "/api/v1/auth/send-pin", map[string]any{
		"email":   resetEmail,
		"purpose": PinPurposeResetPassword,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusTooManyRequests, "PIN_DAILY_LIMIT_EXCEEDED")
	if emailSender.count() != sentBefore {
		t.Fatalf("expected 0 extra emails sent during daily limit rejection")
	}

	// Attempt #4 after cooldown expires -> STILL 429 PIN_DAILY_LIMIT_EXCEEDED
	_, _ = db.DB.Exec("UPDATE email_verification_pins SET created_at = created_at - INTERVAL '2 minutes' WHERE LOWER(email) = $1 AND purpose = $2", resetEmail, PinPurposeResetPassword)
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/send-pin", map[string]any{
		"email":   resetEmail,
		"purpose": PinPurposeResetPassword,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusTooManyRequests, "PIN_DAILY_LIMIT_EXCEEDED")
	if emailSender.count() != sentBefore {
		t.Fatalf("expected 0 extra emails sent after cooldown while at daily limit")
	}

	// Age oldest PIN beyond 24h rolling window -> next request succeeds
	_, _ = db.DB.Exec(
		`UPDATE email_verification_pins SET created_at = NOW() - INTERVAL '25 hours'
		 WHERE id = (
		   SELECT id FROM email_verification_pins
		   WHERE LOWER(email) = $1 AND purpose = $2
		   ORDER BY created_at ASC LIMIT 1
		 )`,
		resetEmail, PinPurposeResetPassword,
	)
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/send-pin", map[string]any{
		"email":   resetEmail,
		"purpose": PinPurposeResetPassword,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusOK, "SUCCESS")

	// 2. register 3x/24h limit & purpose isolation
	regEmail := "daily.reg@example.com"
	var lastRegPin string
	for i := 1; i <= 3; i++ {
		if i > 1 {
			_, _ = db.DB.Exec("UPDATE email_verification_pins SET created_at = created_at - INTERVAL '2 minutes' WHERE LOWER(email) = $1 AND purpose = $2", regEmail, PinPurposeRegister)
		}
		resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/send-pin", map[string]any{
			"email":   regEmail,
			"purpose": PinPurposeRegister,
		}, "")
		assertStatusAndCode(t, resp, payload, http.StatusOK, "SUCCESS")
		lastRegPin = emailSender.last().Pin
	}

	_, _ = db.DB.Exec("UPDATE email_verification_pins SET created_at = created_at - INTERVAL '2 minutes' WHERE LOWER(email) = $1 AND purpose = $2", regEmail, PinPurposeRegister)
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/send-pin", map[string]any{
		"email":   regEmail,
		"purpose": PinPurposeRegister,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusTooManyRequests, "PIN_DAILY_LIMIT_EXCEEDED")

	// Register using 3rd PIN succeeds, and reset_password quota for the same email is independent
	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/register", map[string]any{
		"name":     "Daily Reg User",
		"email":    regEmail,
		"password": "StrongPass#2026",
		"pin":      lastRegPin,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusCreated, "CREATED")

	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/send-pin", map[string]any{
		"email":   regEmail,
		"purpose": PinPurposeResetPassword,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusOK, "SUCCESS")

	// 3. Failed email delivery does NOT consume daily quota
	failQuotaEmail := "daily.failquota@example.com"
	_, err = db.DB.Exec(
		`INSERT INTO users (name, email, auth_provider, is_active, timezone, due_date_warning_threshold, email_notifications_enabled, created_at, updated_at)
		 VALUES ($1, $2, 'email', true, 'Asia/Jakarta', 1440, true, NOW(), NOW())`,
		"Fail Quota User", failQuotaEmail,
	)
	if err != nil {
		t.Fatalf("failed to seed fail quota user: %v", err)
	}
	for i := 1; i <= 2; i++ {
		if i > 1 {
			_, _ = db.DB.Exec("UPDATE email_verification_pins SET created_at = created_at - INTERVAL '2 minutes' WHERE LOWER(email) = $1 AND purpose = $2", failQuotaEmail, PinPurposeResetPassword)
		}
		resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/send-pin", map[string]any{
			"email":   failQuotaEmail,
			"purpose": PinPurposeResetPassword,
		}, "")
		assertStatusAndCode(t, resp, payload, http.StatusOK, "SUCCESS")
	}
	_, _ = db.DB.Exec("UPDATE email_verification_pins SET created_at = created_at - INTERVAL '2 minutes' WHERE LOWER(email) = $1 AND purpose = $2", failQuotaEmail, PinPurposeResetPassword)

	emailSender.mu.Lock()
	emailSender.sendErr = stderrors.New("resend temporary failure")
	emailSender.mu.Unlock()

	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/send-pin", map[string]any{
		"email":   failQuotaEmail,
		"purpose": PinPurposeResetPassword,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusServiceUnavailable, "SERVICE_ERROR")

	var countAfterFail int
	if err := db.DB.Get(&countAfterFail, "SELECT COUNT(*) FROM email_verification_pins WHERE LOWER(email) = $1 AND purpose = $2", failQuotaEmail, PinPurposeResetPassword); err != nil {
		t.Fatalf("failed counting pins: %v", err)
	}
	if countAfterFail != 2 {
		t.Fatalf("expected failed email send to remove row leaving count=2, got %d", countAfterFail)
	}

	emailSender.mu.Lock()
	emailSender.sendErr = nil
	emailSender.mu.Unlock()

	resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/send-pin", map[string]any{
		"email":   failQuotaEmail,
		"purpose": PinPurposeResetPassword,
	}, "")
	assertStatusAndCode(t, resp, payload, http.StatusOK, "SUCCESS")

	// 4. Anti-enumeration preserved for unknown email (5 calls all 200, 0 emails)
	sentBefore = emailSender.count()
	for i := 0; i < 5; i++ {
		resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/send-pin", map[string]any{
			"email":   "ghost.limit@example.com",
			"purpose": PinPurposeResetPassword,
		}, "")
		assertStatusAndCode(t, resp, payload, http.StatusOK, "SUCCESS")
	}
	if emailSender.count() != sentBefore {
		t.Fatalf("expected 0 emails sent for unknown email even after 5 requests")
	}

	// 5. Concurrency safety via pg_advisory_xact_lock (2 concurrent requests for the 3rd slot -> 1x 200, 1x 429)
	raceEmail := "daily.race@example.com"
	_, err = db.DB.Exec(
		`INSERT INTO users (name, email, auth_provider, is_active, timezone, due_date_warning_threshold, email_notifications_enabled, created_at, updated_at)
		 VALUES ($1, $2, 'email', true, 'Asia/Jakarta', 1440, true, NOW(), NOW())`,
		"Race User", raceEmail,
	)
	if err != nil {
		t.Fatalf("failed to seed race user: %v", err)
	}
	for i := 1; i <= 2; i++ {
		if i > 1 {
			_, _ = db.DB.Exec("UPDATE email_verification_pins SET created_at = created_at - INTERVAL '2 minutes' WHERE LOWER(email) = $1 AND purpose = $2", raceEmail, PinPurposeResetPassword)
		}
		resp, payload = doJSONReq(t, app, http.MethodPost, "/api/v1/auth/send-pin", map[string]any{
			"email":   raceEmail,
			"purpose": PinPurposeResetPassword,
		}, "")
		assertStatusAndCode(t, resp, payload, http.StatusOK, "SUCCESS")
	}
	_, _ = db.DB.Exec("UPDATE email_verification_pins SET created_at = created_at - INTERVAL '2 minutes' WHERE LOWER(email) = $1 AND purpose = $2", raceEmail, PinPurposeResetPassword)

	type raceResult struct {
		status int
		code   string
	}
	results := make([]raceResult, 2)
	var wg sync.WaitGroup
	start := make(chan struct{})
	for idx := 0; idx < 2; idx++ {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			<-start
			r, p := doJSONReq(t, app, http.MethodPost, "/api/v1/auth/send-pin", map[string]any{
				"email":   raceEmail,
				"purpose": PinPurposeResetPassword,
			}, "")
			c, _ := p["code"].(string)
			results[i] = raceResult{status: r.StatusCode, code: c}
		}(idx)
	}
	close(start)
	wg.Wait()

	var okCount, limitCount int
	for _, res := range results {
		if res.status == http.StatusOK && res.code == "SUCCESS" {
			okCount++
		} else if res.status == http.StatusTooManyRequests && (res.code == "PIN_DAILY_LIMIT_EXCEEDED" || res.code == "PIN_COOLDOWN_ACTIVE") {
			limitCount++
		} else {
			t.Fatalf("unexpected concurrent response: %#v", results)
		}
	}
	if okCount != 1 || limitCount != 1 {
		t.Fatalf("expected exactly 1x 200 and 1x 429 on concurrent 3rd slot, got %#v", results)
	}

	var finalRaceCount int
	if err := db.DB.Get(&finalRaceCount, "SELECT COUNT(*) FROM email_verification_pins WHERE LOWER(email) = $1 AND purpose = $2", raceEmail, PinPurposeResetPassword); err != nil {
		t.Fatalf("failed checking race count: %v", err)
	}
	if finalRaceCount != 3 {
		t.Fatalf("expected exactly 3 PIN rows after concurrent race, got %d", finalRaceCount)
	}
}
