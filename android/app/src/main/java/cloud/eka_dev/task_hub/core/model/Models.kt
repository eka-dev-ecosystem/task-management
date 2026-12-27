package cloud.eka_dev.task_hub.core.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class User(
    val id: String,
    val name: String,
    val email: String,
    @SerialName("avatar_url") val avatarUrl: String? = null,
    val provider: String? = null,
    @SerialName("google_bound") val googleBound: Boolean = false,
    @SerialName("apple_bound") val appleBound: Boolean = false,
    @SerialName("has_password") val hasPassword: Boolean = false,
    val timezone: String? = null,
    @SerialName("due_date_warning_threshold") val dueDateWarningThreshold: Int = 24,
    @SerialName("email_notifications_enabled") val emailNotificationsEnabled: Boolean = true
)

@Serializable
data class TokenPair(
    @SerialName("access_token") val accessToken: String,
    @SerialName("refresh_token") val refreshToken: String,
    @SerialName("expires_at") val expiresAt: String? = null,
    @SerialName("token_type") val tokenType: String = "Bearer"
)

@Serializable
data class AuthResponse(
    val user: User,
    val tokens: TokenPair? = null
)

@Serializable
data class OAuthLoginRequest(
    val provider: String,
    @SerialName("id_token") val idToken: String? = null,
    val code: String? = null,
    val email: String? = null,
    val name: String? = null,
    @SerialName("avatar_url") val avatarUrl: String? = null
)

@Serializable
data class LoginRequest(
    val email: String,
    val password: String
)

@Serializable
data class RegisterRequest(
    val name: String,
    val email: String,
    val password: String,
    val pin: String
)

@Serializable
data class SendPinRequest(
    val email: String,
    val purpose: String
)

@Serializable
data class SendPinResponse(
    @SerialName("expires_in_seconds") val expiresInSeconds: Int = 600,
    @SerialName("cooldown_seconds") val cooldownSeconds: Int = 60
)

@Serializable
data class ResetPasswordRequest(
    val email: String,
    val pin: String,
    @SerialName("new_password") val newPassword: String
)

@Serializable
data class RefreshTokenRequest(
    @SerialName("refresh_token") val refreshToken: String
)

@Serializable
data class Subtask(
    val id: Long,
    @SerialName("task_id") val taskId: Long,
    val title: String,
    val description: String = "",
    @SerialName("is_completed") val isCompleted: Boolean,
    @SerialName("is_cancelled") val isCancelled: Boolean = false,
    @SerialName("is_skippable") val isSkippable: Boolean = true,
    @SerialName("order_index") val orderIndex: Int = 0,
    @SerialName("due_date") val dueDate: String? = null
)

@Serializable
data class Task(
    val id: Long,
    @SerialName("user_id") val userId: String,
    val title: String,
    val description: String = "",
    val status: String = "todo", // backlog, todo, in_progress, review, done
    val priority: String = "medium", // low, medium, high, urgent
    @SerialName("due_date") val dueDate: String? = null,
    @SerialName("is_focus") val isFocus: Boolean = false,
    val tags: List<String> = emptyList(),
    @SerialName("project_id") val projectId: Long? = null,
    @SerialName("project_name") val projectName: String? = null,
    @SerialName("project_color") val projectColor: String? = null,
    @SerialName("last_progress_note") val lastProgressNote: String? = null,
    val subtasks: List<Subtask> = emptyList(),
    @SerialName("subtasks_count") val subtasksCount: Int = 0,
    @SerialName("subtasks_completed") val subtasksCompleted: Int = 0,
    @SerialName("subtasks_cancelled") val subtasksCancelled: Int = 0,
    @SerialName("progress_percent") val progressPercent: Int = 0,
    @SerialName("is_recurring") val isRecurring: Boolean = false,
    @SerialName("recurrence_pattern") val recurrencePattern: String? = null,
    @SerialName("recurring_task_id") val recurringTaskId: Long? = null,
    @SerialName("open_comments_count") val openCommentsCount: Int = 0
)

@Serializable
data class TaskCursorResponse(
    val items: List<Task> = emptyList(),
    @SerialName("next_cursor") val nextCursor: Long? = null,
    @SerialName("has_more") val hasMore: Boolean = false
)

@Serializable
data class CreateTaskSubtaskItem(
    val title: String,
    val description: String? = null,
    @SerialName("due_date") val dueDate: String? = null,
    @SerialName("is_skippable") val isSkippable: Boolean? = true
)

@Serializable
data class CreateTaskRequest(
    val title: String,
    val description: String = "",
    val status: String = "todo",
    val priority: String = "medium",
    @SerialName("due_date") val dueDate: String? = null,
    @SerialName("is_focus") val isFocus: Boolean = false,
    val tags: List<String> = emptyList(),
    @SerialName("project_id") val projectId: Long? = null,
    val subtasks: List<CreateTaskSubtaskItem> = emptyList(),
    @SerialName("is_recurring") val isRecurring: Boolean = false,
    @SerialName("recurrence_pattern") val recurrencePattern: String? = null,
    @SerialName("recurrence_interval") val recurrenceInterval: Int? = null,
    @SerialName("recurrence_end_date") val recurrenceEndDate: String? = null
)

@Serializable
data class UpdateTaskRequest(
    val title: String? = null,
    val description: String? = null,
    val status: String? = null,
    val priority: String? = null,
    @SerialName("due_date") val dueDate: String? = null,
    @SerialName("clear_due_date") val clearDueDate: Boolean = false,
    @SerialName("is_focus") val isFocus: Boolean? = null,
    val tags: List<String>? = null,
    @SerialName("project_id") val projectId: Long? = null,
    @SerialName("clear_project_id") val clearProjectId: Boolean = false,
    @SerialName("last_progress_note") val lastProgressNote: String? = null
)

@Serializable
data class RecurringSubtaskItem(
    val id: Long? = null,
    @SerialName("recurring_task_id") val recurringTaskId: Long? = null,
    val title: String,
    val description: String = "",
    @SerialName("is_skippable") val isSkippable: Boolean = true,
    @SerialName("order_index") val orderIndex: Int = 0
)

@Serializable
data class RecurringTaskItem(
    val id: Long,
    @SerialName("user_id") val userId: String,
    val title: String,
    val description: String = "",
    val priority: String = "medium",
    @SerialName("project_id") val projectId: Long? = null,
    @SerialName("project_name") val projectName: String? = null,
    @SerialName("project_color") val projectColor: String? = null,
    val tags: List<String> = emptyList(),
    @SerialName("recurrence_pattern") val recurrencePattern: String = "daily",
    @SerialName("recurrence_interval") val recurrenceInterval: Int = 1,
    @SerialName("recurrence_end_date") val recurrenceEndDate: String? = null,
    @SerialName("due_time") val dueTime: String? = null,
    @SerialName("is_active") val isActive: Boolean = true,
    @SerialName("last_generated_at") val lastGeneratedAt: String? = null,
    val subtasks: List<RecurringSubtaskItem> = emptyList()
)

@Serializable
data class CreateRecurringSubtaskItem(
    val title: String,
    @SerialName("is_skippable") val isSkippable: Boolean? = true,
    @SerialName("order_index") val orderIndex: Int = 0
)

@Serializable
data class CreateRecurringTaskRequest(
    val title: String,
    val description: String? = null,
    val priority: String = "medium",
    @SerialName("project_id") val projectId: Long? = null,
    @SerialName("recurrence_pattern") val recurrencePattern: String = "daily",
    @SerialName("recurrence_interval") val recurrenceInterval: Int = 1,
    @SerialName("due_time") val dueTime: String? = null,
    @SerialName("is_active") val isActive: Boolean = true,
    val subtasks: List<CreateRecurringSubtaskItem>? = null
)

@Serializable
data class UpdateRecurringTaskRequest(
    val title: String? = null,
    val description: String? = null,
    val priority: String? = null,
    @SerialName("project_id") val projectId: Long? = null,
    @SerialName("clear_project_id") val clearProjectId: Boolean = false,
    @SerialName("recurrence_pattern") val recurrencePattern: String? = null,
    @SerialName("recurrence_interval") val recurrenceInterval: Int? = null,
    @SerialName("due_time") val dueTime: String? = null,
    @SerialName("clear_due_time") val clearDueTime: Boolean = false,
    @SerialName("is_active") val isActive: Boolean? = null,
    val subtasks: List<CreateRecurringSubtaskItem>? = null
)

@Serializable
data class LogProgressRequest(
    @SerialName("progress_note") val progressNote: String,
    val status: String? = null,
    @SerialName("completed_subtask_ids") val completedSubtaskIds: List<Long> = emptyList()
)

@Serializable
data class CreateSubtaskRequest(
    val title: String,
    val description: String? = null,
    @SerialName("due_date") val dueDate: String? = null,
    @SerialName("is_skippable") val isSkippable: Boolean? = null
)

@Serializable
data class ReorderSubtasksRequest(
    @SerialName("subtask_ids") val subtaskIds: List<Long>
)

@Serializable
data class UpdateSubtaskRequest(
    val title: String? = null,
    val description: String? = null,
    @SerialName("is_completed") val isCompleted: Boolean? = null,
    @SerialName("is_cancelled") val isCancelled: Boolean? = null,
    @SerialName("due_date") val dueDate: String? = null,
    @SerialName("is_skippable") val isSkippable: Boolean? = null
)

@Serializable
data class TaskActivity(
    val id: Long,
    @SerialName("task_id") val taskId: Long,
    @SerialName("user_id") val userId: String,
    @SerialName("activity_type") val activityType: String,
    val description: String,
    @SerialName("created_at") val createdAt: String
)

@Serializable
data class CreateTaskActivityRequest(
    val description: String,
    @SerialName("activity_type") val activityType: String? = null
)

@Serializable
data class TaskComment(
    val id: Long,
    @SerialName("task_id") val taskId: Long,
    @SerialName("subtask_id") val subtaskId: Long? = null,
    @SerialName("subtask_title") val subtaskTitle: String? = null,
    @SerialName("user_id") val userId: String,
    val content: String,
    @SerialName("is_resolved") val isResolved: Boolean = false,
    @SerialName("resolved_at") val resolvedAt: String? = null,
    @SerialName("created_at") val createdAt: String,
    @SerialName("updated_at") val updatedAt: String
)

@Serializable
data class CreateTaskCommentRequest(
    val content: String,
    @SerialName("subtask_id") val subtaskId: Long? = null
)

@Serializable
data class UpdateTaskCommentRequest(
    val content: String
)

@Serializable
data class ResolveTaskCommentRequest(
    @SerialName("is_resolved") val isResolved: Boolean
)

@Serializable
data class TaskStatusMetrics(
    val total: Int = 0,
    val todo: Int = 0,
    @SerialName("in_progress") val inProgress: Int = 0,
    val review: Int = 0,
    val backlog: Int = 0,
    val done: Int = 0
)

@Serializable
data class Project(
    val id: Long,
    val name: String,
    val color: String = "#3B82F6",
    val description: String = "",
    @SerialName("task_count") val taskCount: Int = 0,
    @SerialName("todo_task_count") val todoTaskCount: Int = 0,
    @SerialName("in_progress_task_count") val inProgressTaskCount: Int = 0,
    @SerialName("review_task_count") val reviewTaskCount: Int = 0,
    @SerialName("backlog_task_count") val backlogTaskCount: Int = 0,
    @SerialName("completed_task_count") val completedTaskCount: Int = 0
)

@Serializable
data class CreateProjectRequest(
    val name: String,
    val color: String = "#3B82F6",
    val description: String = ""
)

@Serializable
data class Note(
    val id: Long,
    val title: String,
    val content: String = "",
    val type: String = "actionable", // actionable, knowledge
    val tags: List<String> = emptyList(),
    val color: String = "#F3F4F6",
    @SerialName("is_pinned") val isPinned: Boolean = false
)

@Serializable
data class CreateNoteRequest(
    val title: String,
    val content: String = "",
    val type: String = "actionable",
    val tags: List<String> = emptyList(),
    val color: String = "#F3F4F6",
    @SerialName("is_pinned") val isPinned: Boolean = false
)

@Serializable
data class UpdateNoteRequest(
    val title: String? = null,
    val content: String? = null,
    val type: String? = null,
    val tags: List<String>? = null,
    val color: String? = null,
    @SerialName("is_pinned") val isPinned: Boolean? = null
)

@Serializable
data class ConvertToTaskRequest(
    val priority: String? = null,
    @SerialName("project_id") val projectId: Long? = null,
    @SerialName("due_date") val dueDate: String? = null
)

@Serializable
data class ConvertNoteResponse(
    val note: Note? = null,
    @SerialName("task_id") val taskId: Long? = null
)

@Serializable
data class Reminder(
    val id: Long,
    @SerialName("task_id") val taskId: Long? = null,
    @SerialName("task_title") val taskTitle: String? = null,
    val title: String,
    val description: String = "",
    @SerialName("remind_at") val remindAt: String,
    val status: String = "pending", // pending, sent, dismissed
    @SerialName("snooze_count") val snoozeCount: Int = 0
)

@Serializable
data class CreateReminderRequest(
    @SerialName("task_id") val taskId: Long? = null,
    val title: String,
    val description: String = "",
    @SerialName("remind_at") val remindAt: String
)

@Serializable
data class UpdateReminderRequest(
    @SerialName("task_id") val taskId: Long? = null,
    @SerialName("clear_task_id") val clearTaskId: Boolean = false,
    val title: String? = null,
    val description: String? = null,
    @SerialName("remind_at") val remindAt: String? = null,
    val status: String? = null
)

@Serializable
data class RegisterDeviceTokenRequest(
    val token: String,
    val platform: String = "android"
)

@Serializable
data class UpdateProjectRequest(
    val name: String? = null,
    val color: String? = null,
    val description: String? = null
)

@Serializable
data class UpdateProfileRequest(
    val name: String? = null,
    val timezone: String? = null,
    @SerialName("due_date_warning_threshold") val dueDateWarningThreshold: Int? = null,
    @SerialName("email_notifications_enabled") val emailNotificationsEnabled: Boolean? = null
)

@Serializable
data class DeleteAccountRequest(
    val confirmation: String = "DELETE"
)

@Serializable
data class BindOAuthRequest(
    val provider: String,
    @SerialName("id_token") val idToken: String
)

@Serializable
data class UnbindOAuthRequest(
    val provider: String
)

@Serializable
data class McpToken(
    val id: Long,
    @SerialName("user_id") val userId: String = "",
    val name: String,
    val token: String? = null,
    @SerialName("created_at") val createdAt: String = "",
    @SerialName("expires_at") val expiresAt: String? = null,
    @SerialName("last_used_at") val lastUsedAt: String? = null
)

@Serializable
data class GenerateMcpTokenRequest(
    val name: String
)

@Serializable
data class GenerateMcpTokenResponse(
    val token: String,
    @SerialName("token_record") val mcpToken: McpToken? = null
)

// GraphQL Data Models for Calendar
@Serializable
data class GraphQLRequest(
    val query: String,
    val variables: Map<String, String>? = null
)

@Serializable
data class GraphQLResponse<T>(
    val data: T? = null,
    val errors: List<GraphQLError>? = null
)

@Serializable
data class GraphQLError(
    val message: String
)

@Serializable
data class CalendarGraphQLData(
    val tasks: List<GraphQLTaskItem> = emptyList(),
    val reminders: List<GraphQLReminderItem> = emptyList(),
    val activities: List<GraphQLActivityItem> = emptyList()
)

@Serializable
data class GraphQLTaskItem(
    val id: Long,
    val title: String,
    val description: String? = null,
    val status: String = "todo",
    val priority: String = "medium",
    @SerialName("due_date") val dueDate: String? = null,
    @SerialName("is_focus") val isFocus: Boolean? = null,
    val progress: Int? = null,
    val tags: List<String>? = null,
    val project: GraphQLProjectItem? = null
)

@Serializable
data class GraphQLProjectItem(
    val id: Long,
    val name: String,
    val color: String? = null
)

@Serializable
data class GraphQLReminderItem(
    val id: Long,
    val title: String,
    val description: String? = null,
    @SerialName("remind_at") val remindAt: String,
    val status: String = "pending",
    @SerialName("task_id") val taskId: Long? = null,
    @SerialName("task_title") val taskTitle: String? = null,
    @SerialName("snooze_count") val snoozeCount: Int? = null,
    @SerialName("created_at") val createdAt: String? = null
)

@Serializable
data class GraphQLActivityItem(
    val id: Long,
    @SerialName("task_id") val taskId: Long? = null,
    @SerialName("task_title") val taskTitle: String? = null,
    @SerialName("activity_type") val activityType: String,
    val description: String,
    @SerialName("created_at") val createdAt: String
)

@Serializable
data class BaseResponse<T>(
    val success: Boolean = true,
    val data: T? = null,
    val message: String = ""
)
