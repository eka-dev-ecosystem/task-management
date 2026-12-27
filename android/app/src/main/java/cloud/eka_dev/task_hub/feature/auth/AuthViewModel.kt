package cloud.eka_dev.task_hub.feature.auth

import android.content.Context
import android.util.Log
import androidx.credentials.CredentialManager
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import cloud.eka_dev.task_hub.R
import cloud.eka_dev.task_hub.core.datastore.TokenManager
import cloud.eka_dev.task_hub.core.model.LoginRequest
import cloud.eka_dev.task_hub.core.model.OAuthLoginRequest
import cloud.eka_dev.task_hub.core.model.RegisterRequest
import cloud.eka_dev.task_hub.core.model.ResetPasswordRequest
import cloud.eka_dev.task_hub.core.model.SendPinRequest
import cloud.eka_dev.task_hub.core.network.ApiClient
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import retrofit2.HttpException

sealed class AuthState {
    object Idle : AuthState()
    object Loading : AuthState()
    data class Authenticated(val userName: String) : AuthState()
    data class Error(
        val message: String? = null,
        val messageRes: Int? = null,
        val formatArgs: List<Any> = emptyList()
    ) : AuthState()
}

enum class AuthMode {
    SIGN_IN,
    REGISTER,
    RESET_PASSWORD
}

internal fun mapAuthError(throwable: Throwable, json: Json): AuthState.Error {
    if (throwable is HttpException) {
        val rawBody = throwable.response()?.errorBody()?.string().orEmpty()
        var code: String? = null
        var serverMsg: String? = null
        if (rawBody.isNotBlank()) {
            runCatching {
                val obj = json.parseToJsonElement(rawBody).jsonObject
                code = obj["code"]?.jsonPrimitive?.content
                serverMsg = obj["message"]?.jsonPrimitive?.content
            }
        }
        val mappedRes = when (code) {
            "INVALID_CREDENTIALS" -> R.string.auth_err_invalid_credentials
            "EMAIL_ALREADY_EXISTS" -> R.string.auth_err_email_exists
            "INVALID_VERIFICATION_PIN" -> R.string.auth_err_invalid_pin
            "VERIFICATION_PIN_EXPIRED" -> R.string.auth_err_pin_expired
            "PIN_MAX_ATTEMPTS_EXCEEDED" -> R.string.auth_err_pin_max_attempts
            "PIN_COOLDOWN_ACTIVE" -> R.string.auth_err_pin_cooldown
            "PIN_DAILY_LIMIT_EXCEEDED" -> R.string.auth_err_pin_daily_limit
            "ACCOUNT_DEACTIVATED" -> R.string.auth_err_account_deactivated
            "EMAIL_SERVICE_NOT_CONFIGURED" -> R.string.auth_err_email_not_configured
            else -> null
        }
        return if (mappedRes != null) {
            AuthState.Error(messageRes = mappedRes)
        } else if (!serverMsg.isNullOrBlank()) {
            AuthState.Error(message = serverMsg)
        } else {
            AuthState.Error(messageRes = R.string.auth_error_login_failed)
        }
    }
    return AuthState.Error(
        message = throwable.localizedMessage?.takeIf { it.isNotBlank() },
        messageRes = R.string.auth_error_login_failed
    )
}

class AuthViewModel(
    private val apiClient: ApiClient,
    private val tokenManager: TokenManager
) : ViewModel() {

    private val _state = MutableStateFlow<AuthState>(AuthState.Idle)
    val state: StateFlow<AuthState> = _state.asStateFlow()

    private val _pinCooldownSeconds = MutableStateFlow(0)
    val pinCooldownSeconds: StateFlow<Int> = _pinCooldownSeconds.asStateFlow()

    private val _isSendingPin = MutableStateFlow(false)
    val isSendingPin: StateFlow<Boolean> = _isSendingPin.asStateFlow()

    private val _pinSentEmail = MutableStateFlow<String?>(null)
    val pinSentEmail: StateFlow<String?> = _pinSentEmail.asStateFlow()

    private val _successMessageRes = MutableStateFlow<Int?>(null)
    val successMessageRes: StateFlow<Int?> = _successMessageRes.asStateFlow()

    private var cooldownJob: Job? = null

    init {
        checkExistingSession()
    }

    private fun checkExistingSession() {
        viewModelScope.launch {
            val token = tokenManager.getAccessToken()
            if (!token.isNullOrEmpty()) {
                val userName = tokenManager.getUserName().orEmpty()
                _state.value = AuthState.Authenticated(userName)
            }
        }
    }

    fun clearFeedback() {
        if (_state.value is AuthState.Error) {
            _state.value = AuthState.Idle
        }
        _successMessageRes.value = null
    }

    private fun isValidEmail(email: String): Boolean {
        val trimmed = email.trim()
        val at = trimmed.indexOf('@')
        if (at <= 0) return false
        val domain = trimmed.substring(at + 1)
        return domain.contains('.') && !domain.startsWith('.') && !domain.endsWith('.')
    }

    private fun startCooldown(seconds: Int) {
        cooldownJob?.cancel()
        _pinCooldownSeconds.value = seconds.coerceAtLeast(0)
        cooldownJob = viewModelScope.launch {
            while (_pinCooldownSeconds.value > 0) {
                delay(1000)
                _pinCooldownSeconds.value = (_pinCooldownSeconds.value - 1).coerceAtLeast(0)
            }
        }
    }

    fun sendVerificationPin(email: String, purpose: String) {
        val cleanEmail = email.trim().lowercase()
        _successMessageRes.value = null
        if (!isValidEmail(cleanEmail)) {
            _state.value = AuthState.Error(messageRes = R.string.auth_validation_email)
            return
        }
        viewModelScope.launch {
            _isSendingPin.value = true
            _state.value = AuthState.Idle
            try {
                val res = apiClient.apiService.sendVerificationPin(
                    SendPinRequest(email = cleanEmail, purpose = purpose)
                )
                if (res.success) {
                    val cd = res.data?.cooldownSeconds ?: 60
                    _pinSentEmail.value = cleanEmail
                    startCooldown(cd)
                } else {
                    _state.value = AuthState.Error(
                        message = res.message.ifEmpty { null },
                        messageRes = R.string.auth_error_login_failed
                    )
                }
            } catch (e: Exception) {
                _state.value = mapAuthError(e, apiClient.json)
            } finally {
                _isSendingPin.value = false
            }
        }
    }

    fun signInWithEmail(email: String, password: String) {
        val cleanEmail = email.trim().lowercase()
        _successMessageRes.value = null
        if (!isValidEmail(cleanEmail)) {
            _state.value = AuthState.Error(messageRes = R.string.auth_validation_email)
            return
        }
        if (password.isEmpty()) {
            _state.value = AuthState.Error(messageRes = R.string.auth_validation_password)
            return
        }
        viewModelScope.launch {
            _state.value = AuthState.Loading
            try {
                val res = apiClient.apiService.login(LoginRequest(email = cleanEmail, password = password))
                if (res.success && res.data?.tokens != null) {
                    val tokens = res.data.tokens
                    val user = res.data.user
                    tokenManager.saveTokens(tokens.accessToken, tokens.refreshToken)
                    tokenManager.saveUserInfo(user.id, user.name, user.email)
                    _state.value = AuthState.Authenticated(user.name)
                } else {
                    _state.value = AuthState.Error(
                        message = res.message.ifEmpty { null },
                        messageRes = R.string.auth_error_login_failed
                    )
                }
            } catch (e: Exception) {
                _state.value = mapAuthError(e, apiClient.json)
            }
        }
    }

    fun registerWithEmail(name: String, email: String, password: String, pin: String) {
        val cleanName = name.trim()
        val cleanEmail = email.trim().lowercase()
        val cleanPin = pin.filter { it.isDigit() }
        _successMessageRes.value = null
        if (cleanName.length < 3) {
            _state.value = AuthState.Error(messageRes = R.string.auth_validation_name)
            return
        }
        if (!isValidEmail(cleanEmail)) {
            _state.value = AuthState.Error(messageRes = R.string.auth_validation_email)
            return
        }
        if (cleanPin.length != 6) {
            _state.value = AuthState.Error(messageRes = R.string.auth_validation_pin)
            return
        }
        if (password.length < 8 || password.length > 72) {
            _state.value = AuthState.Error(messageRes = R.string.auth_validation_password)
            return
        }
        viewModelScope.launch {
            _state.value = AuthState.Loading
            try {
                val res = apiClient.apiService.register(
                    RegisterRequest(name = cleanName, email = cleanEmail, password = password, pin = cleanPin)
                )
                if (res.success && res.data?.tokens != null) {
                    val tokens = res.data.tokens
                    val user = res.data.user
                    tokenManager.saveTokens(tokens.accessToken, tokens.refreshToken)
                    tokenManager.saveUserInfo(user.id, user.name, user.email)
                    _state.value = AuthState.Authenticated(user.name)
                } else {
                    _state.value = AuthState.Error(
                        message = res.message.ifEmpty { null },
                        messageRes = R.string.auth_error_login_failed
                    )
                }
            } catch (e: Exception) {
                _state.value = mapAuthError(e, apiClient.json)
            }
        }
    }

    fun resetPassword(email: String, pin: String, newPassword: String, onSuccess: () -> Unit) {
        val cleanEmail = email.trim().lowercase()
        val cleanPin = pin.filter { it.isDigit() }
        _successMessageRes.value = null
        if (!isValidEmail(cleanEmail)) {
            _state.value = AuthState.Error(messageRes = R.string.auth_validation_email)
            return
        }
        if (cleanPin.length != 6) {
            _state.value = AuthState.Error(messageRes = R.string.auth_validation_pin)
            return
        }
        if (newPassword.length < 8 || newPassword.length > 72) {
            _state.value = AuthState.Error(messageRes = R.string.auth_validation_password)
            return
        }
        viewModelScope.launch {
            _state.value = AuthState.Loading
            try {
                val res = apiClient.apiService.resetPassword(
                    ResetPasswordRequest(email = cleanEmail, pin = cleanPin, newPassword = newPassword)
                )
                if (res.success) {
                    _pinSentEmail.value = null
                    _state.value = AuthState.Idle
                    _successMessageRes.value = R.string.auth_reset_success
                    onSuccess()
                } else {
                    _state.value = AuthState.Error(
                        message = res.message.ifEmpty { null },
                        messageRes = R.string.auth_error_login_failed
                    )
                }
            } catch (e: Exception) {
                _state.value = mapAuthError(e, apiClient.json)
            }
        }
    }

    fun signInWithGoogle(context: Context, serverClientId: String) {
        viewModelScope.launch {
            _state.value = AuthState.Loading
            _successMessageRes.value = null
            try {
                val credentialManager = CredentialManager.create(context)
                val googleIdOption = GetGoogleIdOption.Builder()
                    .setFilterByAuthorizedAccounts(false)
                    .setServerClientId(serverClientId)
                    .setAutoSelectEnabled(false)
                    .build()

                val request = GetCredentialRequest.Builder()
                    .addCredentialOption(googleIdOption)
                    .build()

                val result = credentialManager.getCredential(context, request)
                val credential = result.credential

                if (credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
                    val googleIdTokenCredential = GoogleIdTokenCredential.createFrom(credential.data)
                    val idToken = googleIdTokenCredential.idToken

                    val response = apiClient.apiService.oauthLogin(
                        OAuthLoginRequest(
                            provider = "google",
                            idToken = idToken,
                            name = googleIdTokenCredential.displayName,
                            email = googleIdTokenCredential.id
                        )
                    )

                    if (response.success && response.data?.tokens != null) {
                        val tokens = response.data.tokens
                        val user = response.data.user
                        tokenManager.saveTokens(tokens.accessToken, tokens.refreshToken)
                        tokenManager.saveUserInfo(user.id, user.name, user.email)
                        _state.value = AuthState.Authenticated(user.name)
                    } else {
                        val err = response.message.ifEmpty { null }
                        if (err != null) {
                            _state.value = AuthState.Error(message = err)
                        } else {
                            _state.value = AuthState.Error(messageRes = R.string.auth_error_login_failed)
                        }
                    }
                } else {
                    _state.value = AuthState.Error(
                        messageRes = R.string.auth_error_unsupported_credential,
                        formatArgs = listOf(credential.type)
                    )
                }
            } catch (e: GetCredentialCancellationException) {
                Log.d("AuthViewModel", "Google sign-in was cancelled by user: ${e.message}")
                _state.value = AuthState.Idle
            } catch (e: GetCredentialException) {
                Log.e("AuthViewModel", "Google credential error [${e.javaClass.simpleName}]: ${e.message}", e)
                val detail = e.localizedMessage ?: e.message.orEmpty()
                _state.value = AuthState.Error(
                    messageRes = R.string.auth_error_google_failed,
                    formatArgs = listOf(detail)
                )
            } catch (e: Exception) {
                Log.e("AuthViewModel", "Google sign-in unexpected error", e)
                val detail = e.localizedMessage ?: e.message.orEmpty()
                _state.value = AuthState.Error(
                    messageRes = R.string.auth_error_google_failed,
                    formatArgs = listOf(detail)
                )
            }
        }
    }

    fun signOut() {
        cooldownJob?.cancel()
        viewModelScope.launch {
            tokenManager.clearSession()
            _state.value = AuthState.Idle
        }
    }
}
