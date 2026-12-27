import SwiftUI
import AuthenticationServices
import GoogleSignIn

public enum AuthMode: String, CaseIterable {
    case signIn
    case register
    case resetPassword
}

@MainActor
@Observable
public final class AuthViewModel {
    public var mode: AuthMode = .signIn
    public var name: String = ""
    public var email: String = ""
    public var password: String = ""
    public var pin: String = ""
    public var showPassword: Bool = false

    public var isLoading = false
    public var isEmailLoading = false
    public var isSendingPin = false
    public var isAppleLoading = false
    public var isGoogleLoading = false
    public var pinCooldownSeconds = 0
    public var infoMessage: String?
    public var successMessage: String?
    public var errorMessage: String?
    public var isAuthenticated = false

    private let apiClient = APIClient.shared
    private let keychain = KeychainManager.shared
    private var cooldownTask: Task<Void, Never>?

    public init() {
        checkSession()
        setupNotificationObservers()
    }

    private func setupNotificationObservers() {
        NotificationCenter.default.addObserver(
            forName: .sessionExpired,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            Task { @MainActor [weak self] in
                AppLogger.warn("Session expired notification received; signing out user", category: .auth)
                self?.signOut(withMessage: L10n.Auth.sessionExpired)
            }
        }
    }

    public func switchMode(_ newMode: AuthMode) {
        mode = newMode
        errorMessage = nil
        infoMessage = nil
        successMessage = nil
        password = ""
        pin = ""
        showPassword = false
    }

    private func isValidEmail(_ value: String) -> Bool {
        let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let atIdx = trimmed.firstIndex(of: "@") else { return false }
        let local = trimmed[..<atIdx]
        let domain = trimmed[trimmed.index(after: atIdx)...]
        return !local.isEmpty && domain.contains(".") && !domain.hasPrefix(".") && !domain.hasSuffix(".")
    }

    private func startCooldown(seconds: Int) {
        cooldownTask?.cancel()
        pinCooldownSeconds = max(seconds, 0)
        cooldownTask = Task { [weak self] in
            while let self = self, self.pinCooldownSeconds > 0, !Task.isCancelled {
                try? await Task.sleep(nanoseconds: 1_000_000_000)
                if !Task.isCancelled && self.pinCooldownSeconds > 0 {
                    self.pinCooldownSeconds -= 1
                }
            }
        }
    }

    public func handleSendPin() {
        let cleanEmail = email.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        errorMessage = nil
        successMessage = nil
        guard isValidEmail(cleanEmail) else {
            errorMessage = L10n.Auth.validationEmail
            return
        }

        let purpose = mode == .register ? "register" : "reset_password"
        isSendingPin = true
        Task {
            do {
                let res = try await apiClient.sendVerificationPin(
                    req: SendPinRequest(email: cleanEmail, purpose: purpose)
                )
                startCooldown(seconds: res.cooldownSeconds)
                infoMessage = L10n.Auth.pinSentNotice(email: cleanEmail)
            } catch {
                if !error.isTaskOrURLCancelled {
                    errorMessage = L10n.Errors.message(for: error)
                }
            }
            isSendingPin = false
        }
    }

    public func handleEmailSubmit() {
        let cleanEmail = email.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        errorMessage = nil
        successMessage = nil

        guard isValidEmail(cleanEmail) else {
            errorMessage = L10n.Auth.validationEmail
            return
        }

        switch mode {
        case .signIn:
            guard !password.isEmpty else {
                errorMessage = L10n.Auth.validationPassword
                return
            }
            isEmailLoading = true
            isLoading = true
            Task {
                do {
                    _ = try await apiClient.login(req: LoginRequest(email: cleanEmail, password: password))
                    self.isAuthenticated = true
                    self.password = ""
                    await PushNotificationManager.shared.registerDeviceTokenWithBackend()
                } catch {
                    if !error.isTaskOrURLCancelled {
                        self.errorMessage = L10n.Errors.message(for: error)
                    }
                }
                self.isEmailLoading = false
                self.isLoading = false
            }

        case .register:
            let cleanName = name.trimmingCharacters(in: .whitespacesAndNewlines)
            guard cleanName.count >= 3 else {
                errorMessage = L10n.Auth.validationName
                return
            }
            let cleanPin = pin.filter(\.isNumber)
            guard cleanPin.count == 6 else {
                errorMessage = L10n.Auth.validationPin
                return
            }
            guard password.count >= 8 && password.count <= 72 else {
                errorMessage = L10n.Auth.validationPassword
                return
            }
            isEmailLoading = true
            isLoading = true
            Task {
                do {
                    _ = try await apiClient.register(
                        req: RegisterRequest(name: cleanName, email: cleanEmail, password: password, pin: cleanPin)
                    )
                    self.isAuthenticated = true
                    self.password = ""
                    self.pin = ""
                    await PushNotificationManager.shared.registerDeviceTokenWithBackend()
                } catch {
                    if !error.isTaskOrURLCancelled {
                        self.errorMessage = L10n.Errors.message(for: error)
                    }
                }
                self.isEmailLoading = false
                self.isLoading = false
            }

        case .resetPassword:
            let cleanPin = pin.filter(\.isNumber)
            guard cleanPin.count == 6 else {
                errorMessage = L10n.Auth.validationPin
                return
            }
            guard password.count >= 8 && password.count <= 72 else {
                errorMessage = L10n.Auth.validationPassword
                return
            }
            isEmailLoading = true
            isLoading = true
            Task {
                do {
                    try await apiClient.resetPassword(
                        req: ResetPasswordRequest(email: cleanEmail, pin: cleanPin, newPassword: password)
                    )
                    self.mode = .signIn
                    self.password = ""
                    self.pin = ""
                    self.infoMessage = nil
                    self.successMessage = L10n.Auth.resetSuccess
                } catch {
                    if !error.isTaskOrURLCancelled {
                        self.errorMessage = L10n.Errors.message(for: error)
                    }
                }
                self.isEmailLoading = false
                self.isLoading = false
            }
        }
    }

    public func checkSession() {
        if let token = keychain.get(key: "access_token") ?? SharedWidgetDataManager.shared.getAuthToken() {
            isAuthenticated = true
            SharedWidgetDataManager.shared.saveAuthToken(token)
            AppLogger.info("Active session token found", category: .auth)
            Task {
                await PushNotificationManager.shared.registerDeviceTokenWithBackend()
            }
        } else if (keychain.get(key: "refresh_token") ?? SharedWidgetDataManager.shared.getRefreshToken()) != nil {
            isAuthenticated = true
            AppLogger.info("Refresh token found, validating session in background...", category: .auth)
            Task {
                let refreshed = await apiClient.refreshToken()
                if !refreshed {
                    let hasAccess = (keychain.get(key: "access_token") ?? SharedWidgetDataManager.shared.getAuthToken()) != nil
                    let hasRefresh = (keychain.get(key: "refresh_token") ?? SharedWidgetDataManager.shared.getRefreshToken()) != nil
                    if !hasAccess && !hasRefresh {
                        self.isAuthenticated = false
                    }
                } else {
                    await PushNotificationManager.shared.registerDeviceTokenWithBackend()
                }
            }
        } else {
            isAuthenticated = false
            SharedWidgetDataManager.shared.clearAllTokens()
        }
    }

    public func handleAppleSignIn(result: Result<ASAuthorization, Error>) {
        isAppleLoading = true
        isLoading = true
        errorMessage = nil

        switch result {
        case .success(let auth):
            if let appleIDCredential = auth.credential as? ASAuthorizationAppleIDCredential,
               let tokenData = appleIDCredential.identityToken,
               let idToken = String(data: tokenData, encoding: .utf8) {

                let fullName = [
                    appleIDCredential.fullName?.givenName,
                    appleIDCredential.fullName?.familyName
                ].compactMap { $0 }.joined(separator: " ")

                AppLogger.info("Initiating Apple Sign-In exchange with backend", category: .auth)
                Task {
                    do {
                        _ = try await apiClient.oauthLogin(
                            req: OAuthLoginRequest(
                                provider: "apple",
                                idToken: idToken,
                                code: nil,
                                email: appleIDCredential.email,
                                name: fullName.isEmpty ? "Apple User" : fullName,
                                avatarUrl: nil
                            )
                        )
                        self.isAuthenticated = true
                        AppLogger.success("Apple Sign-In completed successfully", category: .auth)
                        await PushNotificationManager.shared.registerDeviceTokenWithBackend()
                    } catch {
                        if error.isTaskOrURLCancelled {
                            AppLogger.debug("Apple Sign-In backend exchange cancelled", category: .auth)
                        } else {
                            AppLogger.error("Apple Sign-In backend verification failed", error: error, category: .auth)
                            self.errorMessage = L10n.Errors.message(for: error)
                        }
                    }
                    self.isAppleLoading = false
                    self.isLoading = false
                }
            } else {
                AppLogger.error("Failed to extract Apple ID Token from authorization credential", category: .auth)
                isAppleLoading = false
                isLoading = false
                errorMessage = L10n.Auth.appleTokenFailed
            }
        case .failure(let error):
            let authError = error as? ASAuthorizationError
            if authError?.code != .canceled {
                AppLogger.warn("Apple Sign-In authorization flow cancelled or failed", category: .auth, metadata: ["error": error.localizedDescription])
                errorMessage = L10n.Errors.message(for: error)
            } else {
                AppLogger.info("User cancelled Apple Sign-In sheet", category: .auth)
            }
            isAppleLoading = false
            isLoading = false
        }
    }

    public func handleGoogleSignIn() {
        guard let windowScene = UIApplication.shared.connectedScenes.first as? UIWindowScene,
              let rootVC = windowScene.windows.first(where: { $0.isKeyWindow })?.rootViewController ?? windowScene.windows.first?.rootViewController else {
            AppLogger.warn("Could not find key window view controller for Google Sign-In presentation", category: .auth)
            errorMessage = L10n.Auth.windowNotFound
            return
        }

        isGoogleLoading = true
        isLoading = true
        errorMessage = nil
        AppLogger.info("Presenting Google Sign-In dialog", category: .auth)

        GIDSignIn.sharedInstance.signIn(withPresenting: rootVC) { [weak self] signInResult, error in
            Task { @MainActor [weak self] in
                guard let self = self else { return }

                if let error = error {
                    let nsError = error as NSError
                    if nsError.code != -5 {
                        AppLogger.error("Google Sign-In presented error", error: error, category: .auth)
                        self.errorMessage = L10n.Errors.message(for: error)
                    } else {
                        AppLogger.info("User cancelled Google Sign-In dialog", category: .auth)
                    }
                    self.isGoogleLoading = false
                    self.isLoading = false
                    return
                }

                guard let user = signInResult?.user,
                      let idToken = user.idToken?.tokenString else {
                    AppLogger.error("Google Sign-In returned empty user or idToken", category: .auth)
                    self.errorMessage = L10n.Auth.googleTokenFailed
                    self.isGoogleLoading = false
                    self.isLoading = false
                    return
                }

                let email = user.profile?.email
                let name = user.profile?.name ?? "Google User"
                let avatarUrl = user.profile?.imageURL(withDimension: 200)?.absoluteString

                AppLogger.info("Exchanging Google ID token with backend", category: .auth)
                do {
                    _ = try await self.apiClient.oauthLogin(
                        req: OAuthLoginRequest(
                            provider: "google",
                            idToken: idToken,
                            code: nil,
                            email: email,
                            name: name,
                            avatarUrl: avatarUrl
                        )
                    )
                    self.isAuthenticated = true
                    AppLogger.success("Google Sign-In completed successfully", category: .auth)
                    await PushNotificationManager.shared.registerDeviceTokenWithBackend()
                } catch {
                    if error.isTaskOrURLCancelled {
                        AppLogger.debug("Google Sign-In backend exchange cancelled", category: .auth)
                    } else {
                        AppLogger.error("Google Sign-In backend verification failed", error: error, category: .auth)
                        self.errorMessage = L10n.Errors.message(for: error)
                    }
                }
                self.isGoogleLoading = false
                self.isLoading = false
            }
        }
    }

    public func signOut(withMessage message: String? = nil) {
        cooldownTask?.cancel()
        GIDSignIn.sharedInstance.signOut()
        keychain.clearAll()
        SharedWidgetDataManager.shared.clearAllTokens()
        isAuthenticated = false
        if let message {
            errorMessage = message
        }
    }
}
