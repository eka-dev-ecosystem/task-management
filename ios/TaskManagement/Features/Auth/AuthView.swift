import SwiftUI
import AuthenticationServices

public struct AuthView: View {
    @Bindable var viewModel: AuthViewModel
    let onAuthSuccess: () -> Void

    public init(viewModel: AuthViewModel, onAuthSuccess: @escaping () -> Void) {
        self.viewModel = viewModel
        self.onAuthSuccess = onAuthSuccess
    }

    public var body: some View {
        ZStack {
            Color(.systemBackground)
                .ignoresSafeArea()

            RadialGradient(
                gradient: Gradient(colors: [
                    AppColors.primary.opacity(0.18),
                    AppColors.violet.opacity(0.12),
                    Color.clear
                ]),
                center: .top,
                startRadius: 40,
                endRadius: 450
            )
            .ignoresSafeArea()

            VStack(spacing: 0) {
                // Top Header Bar: Language Switcher
                HStack {
                    Spacer()
                    Button(action: {
                        I18n.shared.toggleLanguage()
                    }) {
                        HStack(spacing: 6) {
                            Image(systemName: "globe")
                                .font(.system(size: 11, weight: .semibold))
                            Text(I18n.shared.currentLanguage.displayName)
                                .font(.system(size: 12, weight: .semibold))
                            Text(I18n.shared.currentLanguage.flag)
                                .font(.system(size: 12))
                        }
                        .padding(.horizontal, 12)
                        .padding(.vertical, 7)
                        .background(Color(.secondarySystemGroupedBackground).opacity(0.85))
                        .foregroundColor(.primary)
                        .clipShape(Capsule())
                        .overlay(
                            Capsule().stroke(Color.primary.opacity(0.1), lineWidth: 1)
                        )
                        .shadow(color: Color.black.opacity(0.04), radius: 4, x: 0, y: 2)
                    }
                    .buttonStyle(.plain)
                }
                .padding(.horizontal, 20)
                .padding(.top, 12)

                ScrollView(showsIndicators: false) {
                    VStack(spacing: 20) {
                        // Brand Logo & Title
                        VStack(spacing: 12) {
                            BrandLogoView(size: 64)

                            VStack(spacing: 4) {
                                Text(L10n.Auth.title)
                                    .font(.system(size: 28, weight: .bold, design: .rounded))
                                    .foregroundStyle(
                                        LinearGradient(
                                            colors: [AppColors.indigo, AppColors.violet],
                                            startPoint: .leading,
                                            endPoint: .trailing
                                        )
                                    )

                                Text(L10n.Auth.subtitle)
                                    .font(.system(size: 14))
                                    .foregroundColor(.secondary)
                                    .multilineTextAlignment(.center)
                            }
                        }
                        .padding(.top, 8)

                        // Email / Password / PIN Card
                        VStack(spacing: 14) {
                            if viewModel.mode != .resetPassword {
                                Picker("", selection: Binding(
                                    get: { viewModel.mode },
                                    set: { viewModel.switchMode($0) }
                                )) {
                                    Text(L10n.Auth.tabSignIn).tag(AuthMode.signIn)
                                    Text(L10n.Auth.tabRegister).tag(AuthMode.register)
                                }
                                .pickerStyle(.segmented)
                            }

                            if let error = viewModel.errorMessage {
                                HStack(spacing: 8) {
                                    Image(systemName: "exclamationmark.triangle.fill")
                                        .foregroundColor(.red)
                                    Text(error)
                                        .font(.system(size: 12))
                                        .foregroundColor(.red)
                                    Spacer()
                                }
                                .padding(10)
                                .background(Color.red.opacity(0.1))
                                .clipShape(RoundedRectangle(cornerRadius: 10))
                            }

                            if let success = viewModel.successMessage {
                                HStack(spacing: 8) {
                                    Image(systemName: "checkmark.circle.fill")
                                        .foregroundColor(AppColors.statusDone)
                                    Text(success)
                                        .font(.system(size: 12))
                                        .foregroundColor(AppColors.statusDone)
                                    Spacer()
                                }
                                .padding(10)
                                .background(AppColors.statusDone.opacity(0.12))
                                .clipShape(RoundedRectangle(cornerRadius: 10))
                            }

                            if viewModel.mode == .register {
                                VStack(alignment: .leading, spacing: 4) {
                                    Text(L10n.Auth.nameLabel)
                                        .font(.system(size: 12, weight: .semibold))
                                        .foregroundColor(.secondary)
                                    TextField(L10n.Auth.namePlaceholder, text: $viewModel.name)
                                        .textContentType(.name)
                                        .autocorrectionDisabled()
                                        .padding(12)
                                        .background(Color(.tertiarySystemGroupedBackground))
                                        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                                }
                            }

                            VStack(alignment: .leading, spacing: 4) {
                                Text(L10n.Auth.emailLabel)
                                    .font(.system(size: 12, weight: .semibold))
                                    .foregroundColor(.secondary)
                                HStack(spacing: 8) {
                                    TextField(L10n.Auth.emailPlaceholder, text: $viewModel.email)
                                        .textContentType(.username)
                                        .keyboardType(.emailAddress)
                                        .textInputAutocapitalization(.never)
                                        .autocorrectionDisabled()
                                        .padding(12)
                                        .background(Color(.tertiarySystemGroupedBackground))
                                        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))

                                    if viewModel.mode != .signIn {
                                        Button(action: { viewModel.handleSendPin() }) {
                                            Group {
                                                if viewModel.isSendingPin {
                                                    ProgressView()
                                                        .scaleEffect(0.8)
                                                } else if viewModel.pinCooldownSeconds > 0 {
                                                    Text(L10n.Auth.resendIn(seconds: viewModel.pinCooldownSeconds))
                                                        .font(.system(size: 12, weight: .semibold))
                                                } else {
                                                    Text(L10n.Auth.sendPin)
                                                        .font(.system(size: 12, weight: .semibold))
                                                }
                                            }
                                            .padding(.horizontal, 12)
                                            .frame(height: 44)
                                            .background(AppColors.primary.opacity(0.14))
                                            .foregroundColor(AppColors.primary)
                                            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                                        }
                                        .disabled(viewModel.isSendingPin || viewModel.pinCooldownSeconds > 0 || viewModel.isLoading)
                                    }
                                }

                                if let info = viewModel.infoMessage, viewModel.mode != .signIn {
                                    Text(info)
                                        .font(.system(size: 11))
                                        .foregroundColor(AppColors.statusDone)
                                }
                            }

                            if viewModel.mode != .signIn {
                                VStack(alignment: .leading, spacing: 4) {
                                    Text(L10n.Auth.pinLabel)
                                        .font(.system(size: 12, weight: .semibold))
                                        .foregroundColor(.secondary)
                                    TextField(L10n.Auth.pinPlaceholder, text: Binding(
                                        get: { viewModel.pin },
                                        set: { viewModel.pin = String($0.filter(\.isNumber).prefix(6)) }
                                    ))
                                    .textContentType(.oneTimeCode)
                                    .keyboardType(.numberPad)
                                    .font(.system(size: 16, weight: .bold, design: .monospaced))
                                    .padding(12)
                                    .background(Color(.tertiarySystemGroupedBackground))
                                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                                }
                            }

                            VStack(alignment: .leading, spacing: 4) {
                                HStack {
                                    Text(viewModel.mode == .resetPassword ? L10n.Auth.newPasswordLabel : L10n.Auth.passwordLabel)
                                        .font(.system(size: 12, weight: .semibold))
                                        .foregroundColor(.secondary)
                                    Spacer()
                                    if viewModel.mode == .signIn {
                                        Button(L10n.Auth.forgotPassword) {
                                            viewModel.switchMode(.resetPassword)
                                        }
                                        .font(.system(size: 12, weight: .medium))
                                        .foregroundColor(AppColors.primary)
                                    }
                                }

                                HStack {
                                    if viewModel.showPassword {
                                        TextField(
                                            viewModel.mode == .signIn ? L10n.Auth.passwordPlaceholder : L10n.Auth.newPasswordPlaceholder,
                                            text: $viewModel.password
                                        )
                                        .textInputAutocapitalization(.never)
                                        .autocorrectionDisabled()
                                        .textContentType(viewModel.mode == .signIn ? .password : .newPassword)
                                    } else {
                                        SecureField(
                                            viewModel.mode == .signIn ? L10n.Auth.passwordPlaceholder : L10n.Auth.newPasswordPlaceholder,
                                            text: $viewModel.password
                                        )
                                        .textContentType(viewModel.mode == .signIn ? .password : .newPassword)
                                    }

                                    Button(action: { viewModel.showPassword.toggle() }) {
                                        Image(systemName: viewModel.showPassword ? "eye.slash" : "eye")
                                            .foregroundColor(.secondary)
                                    }
                                    .buttonStyle(.plain)
                                }
                                .padding(12)
                                .background(Color(.tertiarySystemGroupedBackground))
                                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                            }

                            Button(action: { viewModel.handleEmailSubmit() }) {
                                HStack(spacing: 8) {
                                    if viewModel.isEmailLoading {
                                        ProgressView()
                                            .tint(.white)
                                    }
                                    Text(
                                        viewModel.mode == .signIn
                                            ? L10n.Auth.submitSignIn
                                            : (viewModel.mode == .register ? L10n.Auth.submitRegister : L10n.Auth.submitReset)
                                    )
                                    .font(.system(size: 15, weight: .bold))
                                }
                                .frame(maxWidth: .infinity)
                                .frame(height: 48)
                                .background(AppColors.primary)
                                .foregroundColor(.white)
                                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                            }
                            .disabled(viewModel.isLoading)

                            if viewModel.mode == .resetPassword {
                                Button(action: { viewModel.switchMode(.signIn) }) {
                                    Label(L10n.Auth.backToSignIn, systemImage: "arrow.left")
                                        .font(.system(size: 13, weight: .medium))
                                        .foregroundColor(.secondary)
                                }
                            }
                        }
                        .padding(18)
                        .glassCardStyle()
                        .padding(.horizontal, 20)

                        // Divider
                        HStack(spacing: 12) {
                            Rectangle().fill(Color.secondary.opacity(0.25)).frame(height: 1)
                            Text(L10n.Auth.orContinueWith)
                                .font(.system(size: 11, weight: .semibold))
                                .foregroundColor(.secondary)
                            Rectangle().fill(Color.secondary.opacity(0.25)).frame(height: 1)
                        }
                        .padding(.horizontal, 28)

                        // SSO Actions
                        VStack(spacing: 12) {
                            ZStack {
                                SignInWithAppleButton(
                                    onRequest: { request in
                                        request.requestedScopes = [.fullName, .email]
                                    },
                                    onCompletion: { result in
                                        viewModel.handleAppleSignIn(result: result)
                                    }
                                )
                                .signInWithAppleButtonStyle(.black)
                                .frame(height: 50)
                                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                                .environment(\.locale, Locale(identifier: I18n.shared.currentLanguage.rawValue))
                                .disabled(viewModel.isLoading)

                                if viewModel.isAppleLoading {
                                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                                        .fill(Color.black.opacity(0.85))
                                        .frame(height: 50)
                                        .overlay(
                                            HStack(spacing: 8) {
                                                ProgressView().tint(.white)
                                                Text(L10n.General.loading)
                                                    .font(.system(size: 15, weight: .semibold))
                                                    .foregroundColor(.white)
                                            }
                                        )
                                }
                            }

                            Button(action: { viewModel.handleGoogleSignIn() }) {
                                HStack(spacing: 10) {
                                    if viewModel.isGoogleLoading {
                                        ProgressView().tint(.primary)
                                    } else {
                                        Image(systemName: "g.circle.fill")
                                            .font(.system(size: 20, weight: .bold))
                                            .foregroundColor(AppColors.primary)
                                    }
                                    Text(viewModel.isGoogleLoading ? L10n.General.loading : L10n.Auth.signInGoogle)
                                        .font(.system(size: 15, weight: .semibold))
                                }
                                .frame(maxWidth: .infinity)
                                .frame(height: 50)
                                .background(Color(.secondarySystemGroupedBackground))
                                .foregroundColor(.primary)
                                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                                .overlay(
                                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                                        .stroke(Color.secondary.opacity(0.2), lineWidth: 1)
                                )
                            }
                            .buttonStyle(.plain)
                            .disabled(viewModel.isLoading)
                        }
                        .padding(.horizontal, 20)

                        Spacer().frame(height: 24)
                    }
                }
            }
        }
        .onChange(of: viewModel.isAuthenticated) { _, newValue in
            if newValue {
                onAuthSuccess()
            }
        }
    }
}

struct FeatureHighlightRow: View {
    let icon: String
    let title: String
    let desc: String
    let color: Color

    var body: some View {
        HStack(spacing: 12) {
            ZStack {
                Circle()
                    .fill(color.opacity(0.15))
                    .frame(width: 34, height: 34)
                Image(systemName: icon)
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundColor(color)
            }

            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .font(.system(size: 14, weight: .semibold))
                Text(desc)
                    .font(.system(size: 12))
                    .foregroundColor(.secondary)
            }
            Spacer()
        }
    }
}

extension Color {
    static let emeraldGreen = Color(red: 16/255, green: 185/255, blue: 129/255)
}
