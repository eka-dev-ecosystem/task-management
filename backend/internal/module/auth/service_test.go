package authmodule

import (
	"regexp"
	"testing"

	"golang/config"
)

func TestAppleAllowedAudiences(t *testing.T) {
	t.Run("matches when both AppleClientID and AppleBundleID are set", func(t *testing.T) {
		service := &AuthService{
			cfg: &config.Config{
				OAuth: config.OAuthConfig{
					AppleClientID: "cloud.eka-dev.task-hub.service",
					AppleBundleID: "cloud.eka-dev.task-hub",
				},
			},
		}

		if !service.isAllowedAppleAudience("cloud.eka-dev.task-hub.service") {
			t.Errorf("expected web audience to be allowed")
		}

		if !service.isAllowedAppleAudience("cloud.eka-dev.task-hub") {
			t.Errorf("expected mobile bundle ID to be allowed")
		}

		if service.isAllowedAppleAudience("com.other.app") {
			t.Errorf("expected unrelated audience to be rejected")
		}
	})

	t.Run("matches comma-separated AppleClientID", func(t *testing.T) {
		service := &AuthService{
			cfg: &config.Config{
				OAuth: config.OAuthConfig{
					AppleClientID: "cloud.eka-dev.task-hub.service, cloud.eka-dev.task-hub",
				},
			},
		}

		if !service.isAllowedAppleAudience("cloud.eka-dev.task-hub.service") {
			t.Errorf("expected first audience to be allowed")
		}

		if !service.isAllowedAppleAudience("cloud.eka-dev.task-hub") {
			t.Errorf("expected second audience to be allowed")
		}

		if service.isAllowedAppleAudience("random.client") {
			t.Errorf("expected random audience to be rejected")
		}
	})

	t.Run("allows all when no apple client ID or bundle ID is configured", func(t *testing.T) {
		service := &AuthService{
			cfg: &config.Config{},
		}

		if !service.isAllowedAppleAudience("any.audience") {
			t.Errorf("expected any audience to be allowed if unconfigured")
		}
	})
}

func TestHashToken(t *testing.T) {
	tok1 := "test-token-value-1"
	tok2 := "test-token-value-2"

	h1 := hashToken(tok1)
	h2 := hashToken(tok2)

	if h1 == "" || h2 == "" {
		t.Fatal("hashToken should produce non-empty hashes")
	}
	if h1 == h2 {
		t.Fatal("different tokens should produce different hashes")
	}
	if hashToken(tok1) != h1 {
		t.Fatal("hashToken should be deterministic")
	}
}

func TestNormalizeEmail(t *testing.T) {
	cases := []struct {
		in   string
		want string
	}{
		{"  Alice.Doe@Example.COM  ", "alice.doe@example.com"},
		{"USER@DOMAIN.ID", "user@domain.id"},
		{"\talice@taskhub.dev\n", "alice@taskhub.dev"},
	}

	for _, tc := range cases {
		if got := normalizeEmail(tc.in); got != tc.want {
			t.Errorf("normalizeEmail(%q) = %q, want %q", tc.in, got, tc.want)
		}
	}
}

func TestGenerateSixDigitPinAndVerify(t *testing.T) {
	sixDigitRe := regexp.MustCompile(`^\d{6}$`)
	pin, err := generateSixDigitPin()
	if err != nil {
		t.Fatalf("generateSixDigitPin error: %v", err)
	}
	if !sixDigitRe.MatchString(pin) {
		t.Fatalf("expected 6-digit PIN, got %q", pin)
	}

	hash := hashVerificationPin("  Alice@Example.COM ", PinPurposeRegister, pin)
	if !verifyPinHash(hash, "alice@example.com", PinPurposeRegister, pin) {
		t.Fatal("expected normalized email and matching purpose/pin to verify")
	}
	if verifyPinHash(hash, "alice@example.com", PinPurposeResetPassword, pin) {
		t.Fatal("expected cross-purpose verification to fail")
	}
	if verifyPinHash(hash, "bob@example.com", PinPurposeRegister, pin) {
		t.Fatal("expected different email verification to fail")
	}
	if verifyPinHash(hash, "alice@example.com", PinPurposeRegister, "000000") && pin != "000000" {
		t.Fatal("expected wrong PIN verification to fail")
	}
}

func TestDevLoginBlockedInProduction(t *testing.T) {
	svc := &AuthService{
		cfg: &config.Config{
			App: config.AppConfig{Environment: "production"},
		},
	}

	_, err := svc.DevLogin(&DevLoginRequest{
		Email: "creator@taskhub.dev",
		Name:  "Creator Demo",
	})
	if err == nil {
		t.Fatal("expected DevLogin to fail in production")
	}
}
