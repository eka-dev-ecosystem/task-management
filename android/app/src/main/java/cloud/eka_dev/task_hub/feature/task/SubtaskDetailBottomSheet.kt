package cloud.eka_dev.task_hub.feature.task

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.eka_dev.task_hub.R
import cloud.eka_dev.task_hub.core.designsystem.*
import cloud.eka_dev.task_hub.core.model.Subtask
import cloud.eka_dev.task_hub.core.model.Task
import java.util.Calendar

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SubtaskDetailBottomSheet(
    task: Task,
    initialSubtaskId: Long,
    viewModel: TaskViewModel,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    var currentSubtaskId by remember(initialSubtaskId) { mutableLongStateOf(initialSubtaskId) }
    var isEditing by remember { mutableStateOf(false) }
    var showDeleteConfirm by remember { mutableStateOf(false) }

    val subtasks = task.subtasks
    val currentIndex = subtasks.indexOfFirst { it.id == currentSubtaskId }
    val subtask = subtasks.getOrNull(currentIndex)

    if (subtask == null) {
        LaunchedEffect(Unit) { onDismiss() }
        return
    }

    var editTitle by remember(subtask.id, isEditing) { mutableStateOf(subtask.title) }
    var editDesc by remember(subtask.id, isEditing) { mutableStateOf(subtask.description) }
    var editSkippable by remember(subtask.id, isEditing) { mutableStateOf(subtask.isSkippable) }
    var hasDueDate by remember(subtask.id, isEditing) { mutableStateOf(!subtask.dueDate.isNullOrBlank()) }
    var dueDateDate by remember(subtask.id, isEditing) {
        mutableStateOf(
            if (!subtask.dueDate.isNullOrBlank() && subtask.dueDate.length >= 10) subtask.dueDate.substring(0, 10) else ""
        )
    }
    var dueDateTime by remember(subtask.id, isEditing) {
        mutableStateOf(
            if (!subtask.dueDate.isNullOrBlank() && subtask.dueDate.length >= 16) subtask.dueDate.substring(11, 16) else "17:00"
        )
    }

    val fullSubtaskDueDate = if (hasDueDate && dueDateDate.isNotBlank()) "${dueDateDate}T${dueDateTime}:00Z" else null
    val isExceeding = task.dueDate != null && fullSubtaskDueDate != null && fullSubtaskDueDate > task.dueDate

    val hasPrev = currentIndex > 0
    val hasNext = currentIndex < subtasks.lastIndex

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = MaterialTheme.colorScheme.surface
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // Top Header: Subtask Position + Edit/Delete/Close
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = BrandPrimary.copy(alpha = 0.12f)
                ) {
                    Text(
                        text = stringResource(R.string.subtask_position, currentIndex + 1, subtasks.size),
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = BrandPrimary,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                    )
                }

                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    if (!isEditing) {
                        TextButton(onClick = { isEditing = true }) {
                            Icon(Icons.Default.Edit, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(stringResource(R.string.edit), fontWeight = FontWeight.SemiBold)
                        }
                        IconButton(onClick = { showDeleteConfirm = true }) {
                            Icon(
                                Icons.Default.DeleteOutline,
                                contentDescription = stringResource(R.string.delete_subtask),
                                tint = MaterialTheme.colorScheme.error
                            )
                        }
                    } else {
                        TextButton(onClick = { isEditing = false }) {
                            Text(stringResource(R.string.cancel))
                        }
                    }
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Default.Close, contentDescription = stringResource(R.string.close))
                    }
                }
            }

            // Scrollable Body
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f, fill = false)
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                if (!isEditing) {
                    ReadSubtaskContent(
                        task = task,
                        subtask = subtask,
                        onToggleComplete = {
                            if (subtask.isCancelled) {
                                viewModel.toggleSubtask(task.id, subtask.id, false)
                            } else {
                                viewModel.toggleSubtask(task.id, subtask.id, subtask.isCompleted)
                            }
                        },
                        onToggleCancel = {
                            viewModel.toggleSubtaskCancelled(task.id, subtask.id, subtask.isCancelled)
                        },
                        onEditClick = { isEditing = true }
                    )
                } else {
                    // Edit Mode Form
                    OutlinedTextField(
                        value = editTitle,
                        onValueChange = { editTitle = it },
                        label = { Text(stringResource(R.string.task_title_label)) },
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth(),
                        maxLines = 3
                    )

                    FlexMarkdownEditor(
                        value = editDesc,
                        onValueChange = { editDesc = it },
                        label = stringResource(R.string.subtask_description_label),
                        minLines = 6
                    )

                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.4f),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(stringResource(R.string.subtask_skippable), fontSize = 13.sp, fontWeight = FontWeight.Medium)
                                Switch(
                                    checked = editSkippable,
                                    onCheckedChange = { editSkippable = it },
                                    enabled = !subtask.isCancelled
                                )
                            }

                            if (!task.isRecurring) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text(stringResource(R.string.subtask_due_date_label), fontSize = 13.sp, fontWeight = FontWeight.Medium)
                                    Switch(checked = hasDueDate, onCheckedChange = { hasDueDate = it })
                                }
                                if (hasDueDate) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        val cal = Calendar.getInstance()
                                        OutlinedButton(
                                            onClick = {
                                                android.app.DatePickerDialog(
                                                    context,
                                                    { _, year, month, dayOfMonth ->
                                                        dueDateDate = String.format("%04d-%02d-%02d", year, month + 1, dayOfMonth)
                                                    },
                                                    cal.get(Calendar.YEAR), cal.get(Calendar.MONTH), cal.get(Calendar.DAY_OF_MONTH)
                                                ).show()
                                            },
                                            modifier = Modifier.weight(1f)
                                        ) {
                                            Text(dueDateDate.ifEmpty { "Tanggal" }, fontSize = 12.sp)
                                        }
                                        OutlinedButton(
                                            onClick = {
                                                android.app.TimePickerDialog(
                                                    context,
                                                    { _, h, m ->
                                                        dueDateTime = String.format("%02d:%02d", h, m)
                                                    },
                                                    cal.get(Calendar.HOUR_OF_DAY), cal.get(Calendar.MINUTE), true
                                                ).show()
                                            },
                                            modifier = Modifier.weight(1f)
                                        ) {
                                            Text(dueDateTime, fontSize = 12.sp)
                                        }
                                    }
                                    if (isExceeding) {
                                        Text(
                                            stringResource(R.string.subtask_due_date_exceed_warning),
                                            fontSize = 11.sp,
                                            color = MaterialTheme.colorScheme.error
                                        )
                                    }
                                }
                            }
                        }
                    }

                    AppButton(
                        text = stringResource(R.string.save),
                        enabled = editTitle.isNotBlank() && !isExceeding,
                        onClick = {
                            viewModel.updateSubtask(
                                taskId = task.id,
                                subtaskId = subtask.id,
                                title = editTitle.trim(),
                                description = editDesc.trim(),
                                dueDate = if (task.isRecurring) null else fullSubtaskDueDate,
                                isSkippable = editSkippable
                            )
                            isEditing = false
                        }
                    )
                }
            }

            // Bottom Prev / Next Stepper
            if (!isEditing && subtasks.size > 1) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    OutlinedButton(
                        onClick = { if (hasPrev) currentSubtaskId = subtasks[currentIndex - 1].id },
                        enabled = hasPrev,
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(10.dp)
                    ) {
                        Icon(Icons.Default.ChevronLeft, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(stringResource(R.string.prev_subtask), fontSize = 13.sp)
                    }
                    OutlinedButton(
                        onClick = { if (hasNext) currentSubtaskId = subtasks[currentIndex + 1].id },
                        enabled = hasNext,
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(10.dp)
                    ) {
                        Text(stringResource(R.string.next_subtask), fontSize = 13.sp)
                        Spacer(modifier = Modifier.width(4.dp))
                        Icon(Icons.Default.ChevronRight, contentDescription = null, modifier = Modifier.size(18.dp))
                    }
                }
            }
        }
    }

    if (showDeleteConfirm) {
        AlertDialog(
            onDismissRequest = { showDeleteConfirm = false },
            title = { Text(stringResource(R.string.delete_subtask), fontWeight = FontWeight.Bold) },
            text = { Text(subtask.title) },
            confirmButton = {
                Button(
                    onClick = {
                        viewModel.deleteSubtask(task.id, subtask.id)
                        showDeleteConfirm = false
                        onDismiss()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error)
                ) {
                    Text(stringResource(R.string.delete), color = Color.White)
                }
            },
            dismissButton = {
                TextButton(onClick = { showDeleteConfirm = false }) {
                    Text(stringResource(R.string.cancel))
                }
            }
        )
    }
}

@Composable
private fun ReadSubtaskContent(
    task: Task,
    subtask: Subtask,
    onToggleComplete: () -> Unit,
    onToggleCancel: () -> Unit,
    onEditClick: () -> Unit
) {
    // Parent Breadcrumb
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        modifier = Modifier
            .clip(RoundedCornerShape(8.dp))
            .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f))
            .padding(horizontal = 10.dp, vertical = 5.dp)
    ) {
        Icon(Icons.Default.Checklist, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(14.dp))
        Text(
            text = task.title,
            fontSize = 12.sp,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            maxLines = 1
        )
    }

    // Subtask Title & Badges
    Text(
        text = subtask.title,
        fontSize = 18.sp,
        fontWeight = FontWeight.Bold,
        textDecoration = if (subtask.isCompleted || subtask.isCancelled) TextDecoration.LineThrough else TextDecoration.None,
        color = if (subtask.isCompleted || subtask.isCancelled) MaterialTheme.colorScheme.onSurfaceVariant else MaterialTheme.colorScheme.onSurface
    )

    val skipOrange = if (isSystemInDarkTheme()) Color(0xFFFB923C) else Color(0xFFEA580C)

    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
        if (!subtask.isSkippable) {
            Surface(color = MaterialTheme.colorScheme.error.copy(alpha = 0.14f), shape = RoundedCornerShape(6.dp)) {
                Text(
                    text = stringResource(R.string.subtask_mandatory),
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = MaterialTheme.colorScheme.error,
                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                )
            }
        }
        if (subtask.isCancelled) {
            Surface(color = Color(0xFFF97316).copy(alpha = 0.15f), shape = RoundedCornerShape(6.dp)) {
                Text(
                    text = stringResource(R.string.subtask_skipped),
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = skipOrange,
                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                )
            }
        }
        if (!task.isRecurring && !subtask.dueDate.isNullOrBlank()) {
            Surface(color = BrandPrimary.copy(alpha = 0.12f), shape = RoundedCornerShape(6.dp)) {
                Text(
                    text = subtask.dueDate.take(16).replace("T", " "),
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Medium,
                    color = BrandPrimary,
                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                )
            }
        }
    }

    // Status Action Row
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        FilledTonalButton(
            onClick = onToggleComplete,
            modifier = Modifier.weight(1f),
            shape = RoundedCornerShape(10.dp),
            colors = ButtonDefaults.filledTonalButtonColors(
                containerColor = if (subtask.isCompleted) StatusDone.copy(alpha = 0.16f) else BrandPrimary.copy(alpha = 0.14f),
                contentColor = if (subtask.isCompleted) StatusDone else BrandPrimary
            )
        ) {
            Icon(
                if (subtask.isCompleted) Icons.Default.CheckCircle else Icons.Default.RadioButtonUnchecked,
                contentDescription = null,
                modifier = Modifier.size(16.dp)
            )
            Spacer(modifier = Modifier.width(6.dp))
            Text(
                text = stringResource(if (subtask.isCompleted) R.string.filter_done else R.string.quick_action_done),
                fontSize = 13.sp,
                fontWeight = FontWeight.SemiBold
            )
        }

        if (subtask.isCancelled || subtask.isSkippable) {
            OutlinedButton(
                onClick = onToggleCancel,
                shape = RoundedCornerShape(10.dp),
                border = BorderStroke(1.dp, if (subtask.isCancelled) BrandPrimary.copy(alpha = 0.5f) else Color(0xFFF97316).copy(alpha = 0.5f))
            ) {
                Icon(
                    if (subtask.isCancelled) Icons.Default.Undo else Icons.Default.RemoveCircleOutline,
                    contentDescription = null,
                    tint = if (subtask.isCancelled) BrandPrimary else skipOrange,
                    modifier = Modifier.size(16.dp)
                )
                Spacer(modifier = Modifier.width(4.dp))
                Text(
                    text = stringResource(if (subtask.isCancelled) R.string.unskip_subtask else R.string.skip_subtask),
                    fontSize = 12.sp,
                    color = if (subtask.isCancelled) BrandPrimary else skipOrange
                )
            }
        }
    }

    // Subtask Description (Flex Markdown Full-Read)
    Text(
        text = stringResource(R.string.subtask_description_label).uppercase(),
        fontSize = 11.sp,
        fontWeight = FontWeight.Bold,
        color = MaterialTheme.colorScheme.onSurfaceVariant
    )

    if (subtask.description.isNotBlank()) {
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(12.dp),
            color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f),
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))
        ) {
            FlexMarkdownView(
                content = subtask.description,
                modifier = Modifier.padding(14.dp)
            )
        }
    } else {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .clickable(onClick = onEditClick),
            shape = RoundedCornerShape(12.dp),
            color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.25f),
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
        ) {
            Row(
                modifier = Modifier.padding(14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Icon(Icons.Default.AddCircleOutline, contentDescription = null, tint = BrandPrimary, modifier = Modifier.size(18.dp))
                Text(
                    text = stringResource(R.string.no_subtask_notes),
                    fontSize = 12.5.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
    }
}
