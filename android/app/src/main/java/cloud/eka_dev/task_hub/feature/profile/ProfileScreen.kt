package cloud.eka_dev.task_hub.feature.profile

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import cloud.eka_dev.task_hub.R
import cloud.eka_dev.task_hub.core.datastore.TokenManager
import cloud.eka_dev.task_hub.core.designsystem.AppButton
import cloud.eka_dev.task_hub.core.designsystem.AppCard
import cloud.eka_dev.task_hub.core.designsystem.BrandLogo
import cloud.eka_dev.task_hub.core.designsystem.BrandPrimary
import cloud.eka_dev.task_hub.core.designsystem.LanguageManager
import cloud.eka_dev.task_hub.core.designsystem.StatusDone
import cloud.eka_dev.task_hub.core.model.*
import cloud.eka_dev.task_hub.core.network.ApiClient
import cloud.eka_dev.task_hub.feature.auth.mapAuthError
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.RequestBody.Companion.toRequestBody

class ProfileViewModel(
    private val apiClient: ApiClient,
    private val tokenManager: TokenManager
) : ViewModel() {
    private val _user = MutableStateFlow<User?>(null)
    val user: StateFlow<User?> = _user.asStateFlow()

    private val _isLoading = MutableStateFlow(false)
    val isLoading: StateFlow<Boolean> = _isLoading.asStateFlow()

    private val _message = MutableStateFlow<String?>(null)
    val message: StateFlow<String?> = _message.asStateFlow()

    private val _error = MutableStateFlow<String?>(null)
    val error: StateFlow<String?> = _error.asStateFlow()

    private val _isSendingPin = MutableStateFlow(false)
    val isSendingPin: StateFlow<Boolean> = _isSendingPin.asStateFlow()

    private val _isResettingPassword = MutableStateFlow(false)
    val isResettingPassword: StateFlow<Boolean> = _isResettingPassword.asStateFlow()

    private val _pinCooldown = MutableStateFlow(0)
    val pinCooldown: StateFlow<Int> = _pinCooldown.asStateFlow()

    private val _passwordPinSent = MutableStateFlow(false)
    val passwordPinSent: StateFlow<Boolean> = _passwordPinSent.asStateFlow()

    private val _passwordErrorRes = MutableStateFlow<Int?>(null)
    val passwordErrorRes: StateFlow<Int?> = _passwordErrorRes.asStateFlow()

    private val _passwordErrorText = MutableStateFlow<String?>(null)
    val passwordErrorText: StateFlow<String?> = _passwordErrorText.asStateFlow()

    private var cooldownJob: Job? = null

    init {
        loadProfile()
    }

    fun loadProfile() {
        viewModelScope.launch {
            if (tokenManager.getAccessToken().isNullOrEmpty()) return@launch
            _error.value = null
            _isLoading.value = true
            try {
                val res = apiClient.apiService.getCurrentUser()
                if (res.success && res.data != null) {
                    _user.value = res.data
                }
            } catch (e: Exception) {
                _error.value = e.localizedMessage
            } finally {
                _isLoading.value = false
            }
        }
    }

    fun updateProfile(name: String) {
        viewModelScope.launch {
            try {
                val res = apiClient.apiService.updateProfile(UpdateProfileRequest(name = name))
                if (res.success && res.data != null) {
                    _user.value = res.data
                    _message.value = "Profil berhasil diperbarui"
                }
            } catch (e: Exception) {
                _error.value = e.localizedMessage
            }
        }
    }

    fun updatePreferences(timezone: String, threshold: Int, emailEnabled: Boolean) {
        viewModelScope.launch {
            try {
                val res = apiClient.apiService.updateProfile(
                    UpdateProfileRequest(
                        timezone = timezone,
                        dueDateWarningThreshold = threshold,
                        emailNotificationsEnabled = emailEnabled
                    )
                )
                if (res.success && res.data != null) {
                    _user.value = res.data
                    _message.value = "Preferensi berhasil disimpan"
                }
            } catch (e: Exception) {
                _error.value = e.localizedMessage
            }
        }
    }

    fun uploadAvatar(bytes: ByteArray, mimeType: String = "image/jpeg") {
        viewModelScope.launch {
            try {
                val reqBody = bytes.toRequestBody(mimeType.toMediaType())
                val part = MultipartBody.Part.createFormData("avatar", "avatar.jpg", reqBody)
                val res = apiClient.apiService.uploadAvatar(part)
                if (res.success && res.data != null) {
                    _user.value = res.data
                    _message.value = "Foto profil berhasil diunggah"
                }
            } catch (e: Exception) {
                _error.value = e.localizedMessage
            }
        }
    }

    fun deleteAccount(confirmation: String, onDeleted: () -> Unit) {
        viewModelScope.launch {
            try {
                val res = apiClient.apiService.deleteAccount(DeleteAccountRequest(confirmation))
                if (res.success) {
                    tokenManager.clearSession()
                    onDeleted()
                }
            } catch (e: Exception) {
                _error.value = e.localizedMessage
            }
        }
    }

    fun sendPasswordPin() {
        val targetEmail = _user.value?.email?.trim()?.lowercase().orEmpty()
        if (targetEmail.isEmpty()) return
        viewModelScope.launch {
            _isSendingPin.value = true
            _passwordErrorRes.value = null
            _passwordErrorText.value = null
            try {
                val res = apiClient.apiService.sendVerificationPin(
                    SendPinRequest(email = targetEmail, purpose = "reset_password")
                )
                if (res.success) {
                    _passwordPinSent.value = true
                    cooldownJob?.cancel()
                    _pinCooldown.value = res.data?.cooldownSeconds ?: 60
                    cooldownJob = viewModelScope.launch {
                        while (_pinCooldown.value > 0) {
                            delay(1000)
                            _pinCooldown.value = (_pinCooldown.value - 1).coerceAtLeast(0)
                        }
                    }
                } else {
                    _passwordErrorText.value = res.message.ifEmpty { null }
                    _passwordErrorRes.value = R.string.auth_error_login_failed
                }
            } catch (e: Exception) {
                val mapped = mapAuthError(e, apiClient.json)
                _passwordErrorRes.value = mapped.messageRes
                _passwordErrorText.value = mapped.message
            } finally {
                _isSendingPin.value = false
            }
        }
    }

    fun resetPasswordWithPin(pin: String, newPassword: String, onSuccess: () -> Unit) {
        val targetEmail = _user.value?.email?.trim()?.lowercase().orEmpty()
        val cleanPin = pin.filter { it.isDigit() }
        if (cleanPin.length != 6) {
            _passwordErrorRes.value = R.string.auth_validation_pin
            _passwordErrorText.value = null
            return
        }
        if (newPassword.length < 8 || newPassword.length > 72) {
            _passwordErrorRes.value = R.string.auth_validation_password
            _passwordErrorText.value = null
            return
        }
        viewModelScope.launch {
            _isResettingPassword.value = true
            _passwordErrorRes.value = null
            _passwordErrorText.value = null
            try {
                val res = apiClient.apiService.resetPassword(
                    ResetPasswordRequest(email = targetEmail, pin = cleanPin, newPassword = newPassword)
                )
                if (res.success) {
                    _passwordPinSent.value = false
                    tokenManager.clearSession()
                    onSuccess()
                } else {
                    _passwordErrorText.value = res.message.ifEmpty { null }
                    _passwordErrorRes.value = R.string.auth_error_login_failed
                }
            } catch (e: Exception) {
                val mapped = mapAuthError(e, apiClient.json)
                _passwordErrorRes.value = mapped.messageRes
                _passwordErrorText.value = mapped.message
            } finally {
                _isResettingPassword.value = false
            }
        }
    }

    fun clearPasswordError() {
        _passwordErrorRes.value = null
        _passwordErrorText.value = null
    }

    fun clearFeedback() {
        _message.value = null
        _error.value = null
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ProfileScreen(
    viewModel: ProfileViewModel,
    onNavigateToMcp: () -> Unit = {},
    onSignOut: () -> Unit
) {
    val user by viewModel.user.collectAsState()
    val message by viewModel.message.collectAsState()
    val error by viewModel.error.collectAsState()
    val context = LocalContext.current

    var showEditNameDialog by remember { mutableStateOf(false) }
    var showDeleteAccountDialog by remember { mutableStateOf(false) }
    var showPasswordDialog by remember { mutableStateOf(false) }
    val isSendingPin by viewModel.isSendingPin.collectAsState()
    val isResettingPassword by viewModel.isResettingPassword.collectAsState()
    val pinCooldown by viewModel.pinCooldown.collectAsState()
    val passwordPinSent by viewModel.passwordPinSent.collectAsState()
    val passwordErrorRes by viewModel.passwordErrorRes.collectAsState()
    val passwordErrorText by viewModel.passwordErrorText.collectAsState()

    // Preferences states
    var selectedTimezone by remember(user?.timezone) {
        mutableStateOf(user?.timezone ?: "Asia/Jakarta")
    }
    var warningThreshold by remember(user?.dueDateWarningThreshold) {
        mutableIntStateOf(user?.dueDateWarningThreshold ?: 24)
    }
    var emailNotifications by remember(user?.emailNotificationsEnabled) {
        mutableStateOf(user?.emailNotificationsEnabled ?: true)
    }

    val avatarLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        if (uri != null) {
            try {
                val inputStream = context.contentResolver.openInputStream(uri)
                val bytes = inputStream?.readBytes()
                inputStream?.close()
                if (bytes != null) {
                    val mime = context.contentResolver.getType(uri) ?: "image/jpeg"
                    viewModel.uploadAvatar(bytes, mime)
                }
            } catch (e: Exception) {
                // error reading file
            }
        }
    }

    val snackbarHostState = remember { SnackbarHostState() }
    LaunchedEffect(message, error) {
        message?.let {
            snackbarHostState.showSnackbar(it)
            viewModel.clearFeedback()
        }
        error?.let {
            snackbarHostState.showSnackbar(it)
            viewModel.clearFeedback()
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        BrandLogo(size = 28.dp)
                        Text(stringResource(R.string.profile_title), fontWeight = FontWeight.Bold)
                    }
                }
            )
        },
        snackbarHost = { SnackbarHost(snackbarHostState) }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // Profile Card with Avatar
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    // Avatar Box with photo picker trigger
                    Box(
                        modifier = Modifier
                            .size(64.dp)
                            .clip(CircleShape)
                            .background(BrandPrimary.copy(alpha = 0.12f))
                            .clickable { avatarLauncher.launch("image/*") },
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            Icons.Default.Person,
                            contentDescription = "Avatar",
                            tint = BrandPrimary,
                            modifier = Modifier.size(36.dp)
                        )
                        Box(
                            modifier = Modifier
                                .fillMaxSize()
                                .background(Color.Black.copy(alpha = 0.2f)),
                            contentAlignment = Alignment.BottomEnd
                        ) {
                            Icon(
                                Icons.Default.CameraAlt,
                                contentDescription = stringResource(R.string.change_photo),
                                tint = Color.White,
                                modifier = Modifier
                                    .padding(4.dp)
                                    .size(16.dp)
                            )
                        }
                    }

                    Spacer(modifier = Modifier.width(14.dp))

                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = user?.name ?: "User",
                            fontSize = 17.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = user?.email ?: "user@example.com",
                            fontSize = 13.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        Surface(
                            shape = CircleShape,
                            color = Color(0xFF10B981).copy(alpha = 0.12f)
                        ) {
                            Text(
                                stringResource(R.string.account_active),
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color(0xFF10B981),
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                            )
                        }
                    }

                    IconButton(onClick = { showEditNameDialog = true }) {
                        Icon(Icons.Default.Edit, contentDescription = stringResource(R.string.change_name), tint = BrandPrimary)
                    }
                }
            }

            // Appearance & Language Card
            AppCard(
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Text(
                        stringResource(R.string.settings_appearance),
                        fontWeight = FontWeight.Bold,
                        fontSize = 15.sp
                    )

                    val currentLanguage by LanguageManager.currentLanguage.collectAsState()

                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            stringResource(R.string.settings_language),
                            fontSize = 13.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            FilterChip(
                                selected = currentLanguage == "id",
                                onClick = { LanguageManager.setLanguage("id") },
                                leadingIcon = { Text("🇮🇩", fontSize = 14.sp) },
                                label = { Text(stringResource(R.string.language_indonesian), fontSize = 12.sp) }
                            )
                            FilterChip(
                                selected = currentLanguage == "en",
                                onClick = { LanguageManager.setLanguage("en") },
                                leadingIcon = { Text("🇺🇸", fontSize = 14.sp) },
                                label = { Text(stringResource(R.string.language_english), fontSize = 12.sp) }
                            )
                        }
                    }
                }
            }

            // Notification & Preferences Card
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    Text(stringResource(R.string.notification_preferences), fontWeight = FontWeight.Bold, fontSize = 15.sp)

                    // Timezone Picker
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(stringResource(R.string.timezone_label), fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            listOf("Asia/Jakarta" to "WIB", "Asia/Makassar" to "WITA", "Asia/Jayapura" to "WIT", "UTC" to "UTC").forEach { (tz, label) ->
                                FilterChip(
                                    selected = selectedTimezone == tz,
                                    onClick = { selectedTimezone = tz },
                                    label = { Text(label, fontSize = 11.sp) }
                                )
                            }
                        }
                    }

                    // Due Date Warning Threshold
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(stringResource(R.string.warning_threshold_label), fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            listOf(1 to "1h", 6 to "6h", 12 to "12h", 24 to "24h", 48 to "48h").forEach { (th, label) ->
                                FilterChip(
                                    selected = warningThreshold == th,
                                    onClick = { warningThreshold = th },
                                    label = { Text(label, fontSize = 11.sp) }
                                )
                            }
                        }
                    }

                    // Email Notifications Switch
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(stringResource(R.string.email_notifications_title), fontSize = 14.sp, fontWeight = FontWeight.Medium)
                            Text(stringResource(R.string.email_notifications_desc), fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        Switch(
                            checked = emailNotifications,
                            onCheckedChange = { emailNotifications = it }
                        )
                    }

                    AppButton(
                        text = stringResource(R.string.save_preferences),
                        onClick = {
                            viewModel.updatePreferences(selectedTimezone, warningThreshold, emailNotifications)
                        }
                    )
                }
            }

            // Connected Accounts
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Text(stringResource(R.string.connected_accounts), fontWeight = FontWeight.Bold, fontSize = 15.sp)

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Icon(Icons.Default.AccountCircle, contentDescription = null, tint = Color(0xFFEA4335), modifier = Modifier.size(24.dp))
                            Text("Google", fontWeight = FontWeight.Medium, fontSize = 14.sp)
                        }
                        Text(
                            text = if (user?.googleBound == true) stringResource(R.string.connected_status) else stringResource(R.string.connected_on_login),
                            fontSize = 12.sp,
                            color = if (user?.googleBound == true) Color(0xFF10B981) else MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }

                    Divider(color = MaterialTheme.colorScheme.surfaceVariant)

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Icon(Icons.Default.PhoneIphone, contentDescription = null, tint = MaterialTheme.colorScheme.onSurface, modifier = Modifier.size(24.dp))
                            Text("Apple ID", fontWeight = FontWeight.Medium, fontSize = 14.sp)
                        }
                        Text(
                            text = if (user?.appleBound == true) stringResource(R.string.connected_status) else stringResource(R.string.not_connected),
                            fontSize = 12.sp,
                            color = if (user?.appleBound == true) Color(0xFF10B981) else MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }

            // Password & Security Card
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Icon(Icons.Default.Lock, contentDescription = null, tint = BrandPrimary)
                        Text(
                            stringResource(R.string.password_security_title),
                            fontWeight = FontWeight.Bold,
                            fontSize = 15.sp
                        )
                    }
                    Text(
                        stringResource(R.string.password_security_desc),
                        fontSize = 12.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        val hasPw = user?.hasPassword == true
                        Text(
                            text = if (hasPw) stringResource(R.string.password_status_set) else stringResource(R.string.password_status_not_set),
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = if (hasPw) StatusDone else Color(0xFFF59E0B)
                        )
                        FilledTonalButton(
                            onClick = {
                                viewModel.clearPasswordError()
                                showPasswordDialog = true
                            },
                            shape = RoundedCornerShape(10.dp)
                        ) {
                            Text(
                                text = if (hasPw) stringResource(R.string.password_manage_btn) else stringResource(R.string.password_set_btn),
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                    }
                }
            }

            // Developer Tools / MCP Tokens
            Card(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .clickable { onNavigateToMcp() },
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        Icon(Icons.Default.Key, contentDescription = null, tint = BrandPrimary, modifier = Modifier.size(24.dp))
                        Column {
                            Text(stringResource(R.string.mcp_card_title), fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                            Text(stringResource(R.string.mcp_card_desc), fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                    Icon(Icons.Default.ChevronRight, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }

            // Sign Out Button
            Button(
                onClick = onSignOut,
                colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.surfaceVariant),
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp)
            ) {
                Icon(Icons.Default.Logout, contentDescription = null, tint = MaterialTheme.colorScheme.onSurface)
                Spacer(modifier = Modifier.width(8.dp))
                Text(stringResource(R.string.sign_out), color = MaterialTheme.colorScheme.onSurface)
            }

            // Danger Zone: Delete Account
            OutlinedButton(
                onClick = { showDeleteAccountDialog = true },
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp),
                colors = ButtonDefaults.outlinedButtonColors(contentColor = MaterialTheme.colorScheme.error),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.error.copy(alpha = 0.5f))
            ) {
                Icon(Icons.Default.DeleteForever, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text(stringResource(R.string.delete_account_button), fontWeight = FontWeight.SemiBold)
            }
        }
    }

    if (showEditNameDialog) {
        var newName by remember { mutableStateOf(user?.name ?: "") }
        AlertDialog(
            onDismissRequest = { showEditNameDialog = false },
            title = { Text(stringResource(R.string.edit_name_dialog_title), fontWeight = FontWeight.Bold) },
            text = {
                OutlinedTextField(
                    value = newName,
                    onValueChange = { newName = it },
                    label = { Text(stringResource(R.string.full_name_label)) },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true
                )
            },
            confirmButton = {
                AppButton(
                    text = stringResource(R.string.save),
                    enabled = newName.isNotBlank(),
                    onClick = {
                        viewModel.updateProfile(newName.trim())
                        showEditNameDialog = false
                    }
                )
            },
            dismissButton = {
                TextButton(onClick = { showEditNameDialog = false }) { Text(stringResource(R.string.cancel)) }
            }
        )
    }

    if (showPasswordDialog) {
        var pinValue by remember { mutableStateOf("") }
        var newPasswordValue by remember { mutableStateOf("") }
        var showPw by remember { mutableStateOf(false) }

        AlertDialog(
            onDismissRequest = { showPasswordDialog = false },
            title = { Text(stringResource(R.string.password_security_title), fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(stringResource(R.string.password_security_desc), fontSize = 12.sp)

                    OutlinedButton(
                        onClick = { viewModel.sendPasswordPin() },
                        enabled = !isSendingPin && pinCooldown == 0,
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(10.dp)
                    ) {
                        if (isSendingPin) {
                            CircularProgressIndicator(modifier = Modifier.size(16.dp), strokeWidth = 2.dp)
                        } else {
                            Text(
                                if (pinCooldown > 0) stringResource(R.string.auth_resend_in, pinCooldown)
                                else stringResource(R.string.auth_send_pin)
                            )
                        }
                    }

                    if (passwordPinSent) {
                        Text(
                            text = stringResource(R.string.auth_pin_sent_notice, user?.email.orEmpty()),
                            fontSize = 11.sp,
                            color = StatusDone
                        )
                    }

                    val pwErr = when {
                        passwordErrorRes != null -> stringResource(passwordErrorRes!!)
                        !passwordErrorText.isNullOrBlank() -> passwordErrorText
                        else -> null
                    }
                    if (pwErr != null) {
                        Surface(
                            color = MaterialTheme.colorScheme.errorContainer,
                            shape = RoundedCornerShape(8.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = pwErr,
                                color = MaterialTheme.colorScheme.onErrorContainer,
                                fontSize = 12.sp,
                                modifier = Modifier.padding(10.dp)
                            )
                        }
                    }

                    OutlinedTextField(
                        value = pinValue,
                        onValueChange = { pinValue = it.filter { ch -> ch.isDigit() }.take(6) },
                        label = { Text(stringResource(R.string.auth_pin_label)) },
                        placeholder = { Text(stringResource(R.string.auth_pin_placeholder)) },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        textStyle = LocalTextStyle.current.copy(
                            fontFamily = FontFamily.Monospace,
                            letterSpacing = 4.sp
                        ),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )

                    OutlinedTextField(
                        value = newPasswordValue,
                        onValueChange = { newPasswordValue = it },
                        label = { Text(stringResource(R.string.auth_new_password_label)) },
                        placeholder = { Text(stringResource(R.string.auth_new_password_placeholder)) },
                        visualTransformation = if (showPw) VisualTransformation.None else PasswordVisualTransformation(),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                        trailingIcon = {
                            IconButton(onClick = { showPw = !showPw }) {
                                Icon(
                                    imageVector = if (showPw) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                                    contentDescription = if (showPw) stringResource(R.string.auth_hide_password) else stringResource(R.string.auth_show_password)
                                )
                            }
                        },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                AppButton(
                    text = stringResource(R.string.auth_submit_reset),
                    isLoading = isResettingPassword,
                    onClick = {
                        viewModel.resetPasswordWithPin(pinValue, newPasswordValue) {
                            showPasswordDialog = false
                            onSignOut()
                        }
                    }
                )
            },
            dismissButton = {
                TextButton(onClick = { showPasswordDialog = false }) {
                    Text(stringResource(R.string.cancel))
                }
            }
        )
    }

    if (showDeleteAccountDialog) {
        var confirmText by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { showDeleteAccountDialog = false },
            title = { Text(stringResource(R.string.delete_account_dialog_title), fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.error) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        stringResource(R.string.delete_account_dialog_desc),
                        fontSize = 13.sp
                    )
                    Text(stringResource(R.string.delete_account_prompt), fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    OutlinedTextField(
                        value = confirmText,
                        onValueChange = { confirmText = it },
                        placeholder = { Text("DELETE") },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        viewModel.deleteAccount("DELETE") {
                            showDeleteAccountDialog = false
                            onSignOut()
                        }
                    },
                    enabled = confirmText == "DELETE",
                    colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error)
                ) {
                    Text(stringResource(R.string.delete_account_confirm_btn), color = Color.White)
                }
            },
            dismissButton = {
                TextButton(onClick = { showDeleteAccountDialog = false }) { Text(stringResource(R.string.cancel)) }
            }
        )
    }
}
