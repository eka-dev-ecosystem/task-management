package cloud.eka_dev.task_hub.feature.auth

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.eka_dev.task_hub.BuildConfig
import cloud.eka_dev.task_hub.R
import cloud.eka_dev.task_hub.core.designsystem.*

@Composable
fun AuthScreen(
    viewModel: AuthViewModel,
    onAuthSuccess: () -> Unit
) {
    val state by viewModel.state.collectAsState()
    val pinCooldown by viewModel.pinCooldownSeconds.collectAsState()
    val isSendingPin by viewModel.isSendingPin.collectAsState()
    val pinSentEmail by viewModel.pinSentEmail.collectAsState()
    val successRes by viewModel.successMessageRes.collectAsState()
    val context = LocalContext.current
    val hostActivity = LocalAppActivity.current

    var mode by remember { mutableStateOf(AuthMode.SIGN_IN) }
    var name by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var pin by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }

    val isLoading = state is AuthState.Loading

    fun switchMode(next: AuthMode) {
        mode = next
        password = ""
        pin = ""
        showPassword = false
        viewModel.clearFeedback()
    }

    LaunchedEffect(state) {
        if (state is AuthState.Authenticated) {
            onAuthSuccess()
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 20.dp)
        ) {
            // Language Switcher
            Box(
                modifier = Modifier.fillMaxWidth(),
                contentAlignment = Alignment.TopEnd
            ) {
                val currentLang by LanguageManager.currentLanguage.collectAsState()
                Surface(
                    onClick = { LanguageManager.toggleLanguage() },
                    shape = RoundedCornerShape(20.dp),
                    color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.6f),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.3f))
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Text(
                            text = if (currentLang == "id") "🇮🇩 ID" else "🇺🇸 EN",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Icon(
                            Icons.Default.Language,
                            contentDescription = "Switch Language",
                            tint = BrandPrimary,
                            modifier = Modifier.size(14.dp)
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(6.dp))

            BrandLogo(size = 64.dp)

            Spacer(modifier = Modifier.height(10.dp))

            Text(
                text = "Task Hub",
                fontSize = 28.sp,
                fontWeight = FontWeight.Bold,
                color = BrandPrimary
            )

            Text(
                text = stringResource(R.string.auth_tagline),
                fontSize = 14.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(top = 4.dp)
            )

            Spacer(modifier = Modifier.height(20.dp))

            // Email / Password / PIN Card
            Card(
                shape = RoundedCornerShape(20.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                elevation = CardDefaults.cardElevation(defaultElevation = 2.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    if (mode != AuthMode.RESET_PASSWORD) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            FilterChip(
                                selected = mode == AuthMode.SIGN_IN,
                                onClick = { switchMode(AuthMode.SIGN_IN) },
                                label = {
                                    Text(
                                        stringResource(R.string.auth_tab_sign_in),
                                        modifier = Modifier.fillMaxWidth(),
                                        textAlign = TextAlign.Center
                                    )
                                },
                                modifier = Modifier.weight(1f)
                            )
                            FilterChip(
                                selected = mode == AuthMode.REGISTER,
                                onClick = { switchMode(AuthMode.REGISTER) },
                                label = {
                                    Text(
                                        stringResource(R.string.auth_tab_register),
                                        modifier = Modifier.fillMaxWidth(),
                                        textAlign = TextAlign.Center
                                    )
                                },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }

                    if (state is AuthState.Error) {
                        val errorState = state as AuthState.Error
                        val errorMessage = when {
                            errorState.messageRes != null -> stringResource(
                                errorState.messageRes,
                                *errorState.formatArgs.toTypedArray()
                            )
                            !errorState.message.isNullOrEmpty() -> errorState.message
                            else -> stringResource(R.string.auth_error_unknown)
                        }
                        Surface(
                            color = MaterialTheme.colorScheme.errorContainer,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = errorMessage,
                                color = MaterialTheme.colorScheme.onErrorContainer,
                                modifier = Modifier.padding(12.dp),
                                fontSize = 12.sp
                            )
                        }
                    }

                    if (successRes != null) {
                        Surface(
                            color = StatusDone.copy(alpha = 0.14f),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = stringResource(successRes!!),
                                color = StatusDone,
                                modifier = Modifier.padding(12.dp),
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium
                            )
                        }
                    }

                    if (mode == AuthMode.REGISTER) {
                        OutlinedTextField(
                            value = name,
                            onValueChange = { name = it },
                            label = { Text(stringResource(R.string.auth_name_label)) },
                            placeholder = { Text(stringResource(R.string.auth_name_placeholder)) },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(12.dp)
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        OutlinedTextField(
                            value = email,
                            onValueChange = { email = it },
                            label = { Text(stringResource(R.string.auth_email_label)) },
                            placeholder = { Text(stringResource(R.string.auth_email_placeholder)) },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                            singleLine = true,
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(12.dp)
                        )

                        if (mode != AuthMode.SIGN_IN) {
                            OutlinedButton(
                                onClick = {
                                    val purpose = if (mode == AuthMode.REGISTER) "register" else "reset_password"
                                    viewModel.sendVerificationPin(email, purpose)
                                },
                                enabled = !isSendingPin && pinCooldown == 0 && !isLoading,
                                shape = RoundedCornerShape(12.dp),
                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 14.dp)
                            ) {
                                if (isSendingPin) {
                                    CircularProgressIndicator(modifier = Modifier.size(16.dp), strokeWidth = 2.dp)
                                } else {
                                    Text(
                                        text = if (pinCooldown > 0) {
                                            stringResource(R.string.auth_resend_in, pinCooldown)
                                        } else {
                                            stringResource(R.string.auth_send_pin)
                                        },
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                }
                            }
                        }
                    }

                    if (mode != AuthMode.SIGN_IN && pinSentEmail != null) {
                        Text(
                            text = stringResource(R.string.auth_pin_sent_notice, pinSentEmail!!),
                            fontSize = 11.sp,
                            color = StatusDone
                        )
                    }

                    if (mode != AuthMode.SIGN_IN) {
                        OutlinedTextField(
                            value = pin,
                            onValueChange = { pin = it.filter { ch -> ch.isDigit() }.take(6) },
                            label = { Text(stringResource(R.string.auth_pin_label)) },
                            placeholder = { Text(stringResource(R.string.auth_pin_placeholder)) },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            textStyle = LocalTextStyle.current.copy(
                                fontFamily = FontFamily.Monospace,
                                letterSpacing = 4.sp,
                                fontWeight = FontWeight.Bold
                            ),
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(12.dp)
                        )
                    }

                    OutlinedTextField(
                        value = password,
                        onValueChange = { password = it },
                        label = {
                            Text(
                                if (mode == AuthMode.RESET_PASSWORD) {
                                    stringResource(R.string.auth_new_password_label)
                                } else {
                                    stringResource(R.string.auth_password_label)
                                }
                            )
                        },
                        placeholder = {
                            Text(
                                if (mode == AuthMode.SIGN_IN) {
                                    stringResource(R.string.auth_password_placeholder)
                                } else {
                                    stringResource(R.string.auth_new_password_placeholder)
                                }
                            )
                        },
                        visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                        trailingIcon = {
                            IconButton(onClick = { showPassword = !showPassword }) {
                                Icon(
                                    imageVector = if (showPassword) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                                    contentDescription = if (showPassword) {
                                        stringResource(R.string.auth_hide_password)
                                    } else {
                                        stringResource(R.string.auth_show_password)
                                    }
                                )
                            }
                        },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp)
                    )

                    if (mode == AuthMode.SIGN_IN) {
                        Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.CenterEnd) {
                            TextButton(
                                onClick = { switchMode(AuthMode.RESET_PASSWORD) },
                                contentPadding = PaddingValues(horizontal = 4.dp, vertical = 0.dp)
                            ) {
                                Text(stringResource(R.string.auth_forgot_password), fontSize = 12.sp)
                            }
                        }
                    }

                    AppButton(
                        text = when (mode) {
                            AuthMode.SIGN_IN -> stringResource(R.string.auth_submit_sign_in)
                            AuthMode.REGISTER -> stringResource(R.string.auth_submit_register)
                            AuthMode.RESET_PASSWORD -> stringResource(R.string.auth_submit_reset)
                        },
                        onClick = {
                            when (mode) {
                                AuthMode.SIGN_IN -> viewModel.signInWithEmail(email, password)
                                AuthMode.REGISTER -> viewModel.registerWithEmail(name, email, password, pin)
                                AuthMode.RESET_PASSWORD -> viewModel.resetPassword(email, pin, password) {
                                    mode = AuthMode.SIGN_IN
                                    password = ""
                                    pin = ""
                                }
                            }
                        },
                        isLoading = isLoading,
                        modifier = Modifier.fillMaxWidth()
                    )

                    if (mode == AuthMode.RESET_PASSWORD) {
                        TextButton(
                            onClick = { switchMode(AuthMode.SIGN_IN) },
                            modifier = Modifier.align(Alignment.CenterHorizontally)
                        ) {
                            Icon(Icons.Default.ArrowBack, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(stringResource(R.string.auth_back_to_sign_in), fontSize = 13.sp)
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                HorizontalDivider(modifier = Modifier.weight(1f))
                Text(
                    text = stringResource(R.string.auth_or_continue_with),
                    fontSize = 11.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                HorizontalDivider(modifier = Modifier.weight(1f))
            }

            Spacer(modifier = Modifier.height(16.dp))

            // Google 1-Tap Sign-In
            OutlinedButton(
                onClick = {
                    val activityContext = hostActivity ?: context.findActivity() ?: context
                    viewModel.signInWithGoogle(activityContext, BuildConfig.GOOGLE_WEB_CLIENT_ID)
                },
                enabled = !isLoading,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(48.dp)
            ) {
                Icon(Icons.Default.AccountCircle, contentDescription = null, modifier = Modifier.size(20.dp))
                Spacer(modifier = Modifier.width(8.dp))
                Text(stringResource(R.string.sign_in_google), fontWeight = FontWeight.SemiBold)
            }
        }
    }
}

private fun Context.findActivity(): Activity? {
    var currentContext = this
    while (currentContext is ContextWrapper) {
        if (currentContext is Activity) return currentContext
        currentContext = currentContext.baseContext
    }
    return null
}
