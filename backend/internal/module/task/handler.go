package task

import (
	"strconv"
	"strings"

	"github.com/gofiber/fiber/v2"
	authMiddleware "golang/pkg/middleware/auth"
	"golang/pkg/response"
	"golang/pkg/validation"
)

type Handler struct {
	service Service
}

func NewHandler(service Service) *Handler {
	return &Handler{service: service}
}

func (h *Handler) Create(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}

	var req CreateTaskRequest
	if err := validation.Default.BindAndValidate(c, &req); err != nil {
		return err
	}

	result, err := h.service.Create(c.UserContext(), userID, req)
	if err != nil {
		return err
	}

	return response.CreatedResponse(c, result, "Task created successfully")
}

func (h *Handler) GetByID(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}

	id, err := strconv.ParseInt(c.Params("id"), 10, 64)
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid task ID")
	}

	result, err := h.service.GetByID(c.UserContext(), userID, id)
	if err != nil {
		return err
	}

	return response.SuccessResponse(c, result, "Task retrieved successfully")
}

func (h *Handler) List(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}

	var filter TaskFilter
	if err := validation.Default.BindQueryAndValidate(c, &filter); err != nil {
		return err
	}

	isCursorPaginated := filter.Paginate == "cursor" || filter.Cursor != nil
	pageSize := filter.Limit
	if isCursorPaginated {
		if pageSize <= 0 {
			pageSize = 15
		}
		// Request 1 extra item to check for next page
		filter.Limit = pageSize + 1
	}

	currentOffset := filter.Offset
	if filter.Cursor != nil && *filter.Cursor > 0 {
		currentOffset = int(*filter.Cursor)
		filter.Offset = currentOffset
	}

	results, err := h.service.FindAll(c.UserContext(), userID, filter)
	if err != nil {
		return err
	}

	if isCursorPaginated {
		hasMore := false
		var nextCursor *int64
		if len(results) > pageSize {
			hasMore = true
			results = results[:pageSize]
			nextOffset := int64(currentOffset + pageSize)
			nextCursor = &nextOffset
		}
		cursorResp := TaskCursorResponse{
			Items:      results,
			NextCursor: nextCursor,
			HasMore:    hasMore,
		}
		return response.SuccessResponse(c, cursorResp, "Tasks listed successfully")
	}

	return response.SuccessResponse(c, results, "Tasks listed successfully")
}

func (h *Handler) Update(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}

	id, err := strconv.ParseInt(c.Params("id"), 10, 64)
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid task ID")
	}

	var req UpdateTaskRequest
	if err := validation.Default.BindAndValidate(c, &req); err != nil {
		return err
	}

	result, err := h.service.Update(c.UserContext(), userID, id, req)
	if err != nil {
		return err
	}

	return response.SuccessResponse(c, result, "Task updated successfully")
}

func (h *Handler) Delete(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}

	id, err := strconv.ParseInt(c.Params("id"), 10, 64)
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid task ID")
	}

	if err := h.service.Delete(c.UserContext(), userID, id); err != nil {
		return err
	}

	return response.SuccessMessageResponse(c, "Task deleted successfully")
}

func (h *Handler) LogProgress(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}

	id, err := strconv.ParseInt(c.Params("id"), 10, 64)
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid task ID")
	}

	var req LogProgressRequest
	if err := validation.Default.BindAndValidate(c, &req); err != nil {
		return err
	}

	result, err := h.service.LogProgress(c.UserContext(), userID, id, req)
	if err != nil {
		return err
	}

	return response.SuccessResponse(c, result, "Task progress logged successfully")
}

func (h *Handler) ToggleFocus(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}

	id, err := strconv.ParseInt(c.Params("id"), 10, 64)
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid task ID")
	}

	result, err := h.service.ToggleFocus(c.UserContext(), userID, id)
	if err != nil {
		return err
	}

	return response.SuccessResponse(c, result, "Task focus toggled successfully")
}

func (h *Handler) CreateSubtask(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}

	taskID, err := strconv.ParseInt(c.Params("id"), 10, 64)
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid task ID")
	}

	var req CreateSubtaskRequest
	if err := validation.Default.BindAndValidate(c, &req); err != nil {
		return err
	}

	result, err := h.service.CreateSubtask(c.UserContext(), userID, taskID, req)
	if err != nil {
		return err
	}

	return response.CreatedResponse(c, result, "Subtask added successfully")
}

func (h *Handler) UpdateSubtask(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}

	taskID, err := strconv.ParseInt(c.Params("id"), 10, 64)
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid task ID")
	}

	subtaskID, err := strconv.ParseInt(c.Params("subtaskId"), 10, 64)
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid subtask ID")
	}

	var req UpdateSubtaskRequest
	if err := c.BodyParser(&req); err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid payload")
	}

	result, err := h.service.UpdateSubtask(c.UserContext(), userID, taskID, subtaskID, req)
	if err != nil {
		return err
	}

	return response.SuccessResponse(c, result, "Subtask updated successfully")
}

func (h *Handler) DeleteSubtask(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}

	taskID, err := strconv.ParseInt(c.Params("id"), 10, 64)
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid task ID")
	}

	subtaskID, err := strconv.ParseInt(c.Params("subtaskId"), 10, 64)
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid subtask ID")
	}

	if err := h.service.DeleteSubtask(c.UserContext(), userID, taskID, subtaskID); err != nil {
		return err
	}

	return response.SuccessMessageResponse(c, "Subtask deleted successfully")
}

func (h *Handler) ReorderSubtasks(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}

	taskID, err := strconv.ParseInt(c.Params("id"), 10, 64)
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid task ID")
	}

	var req ReorderSubtasksRequest
	if err := validation.Default.BindAndValidate(c, &req); err != nil {
		return err
	}

	result, err := h.service.ReorderSubtasks(c.UserContext(), userID, taskID, req)
	if err != nil {
		return err
	}

	return response.SuccessResponse(c, result, "Subtasks reordered successfully")
}

func (h *Handler) GetActivities(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}

	taskID, err := strconv.ParseInt(c.Params("id"), 10, 64)
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid task ID")
	}

	results, err := h.service.GetActivities(c.UserContext(), userID, taskID)
	if err != nil {
		return err
	}

	return response.SuccessResponse(c, results, "Task activities retrieved successfully")
}

func (h *Handler) CreateActivity(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}

	taskID, err := strconv.ParseInt(c.Params("id"), 10, 64)
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid task ID")
	}

	var req CreateTaskActivityRequest
	if err := validation.Default.BindAndValidate(c, &req); err != nil {
		return err
	}

	result, err := h.service.CreateActivity(c.UserContext(), userID, taskID, req)
	if err != nil {
		return err
	}

	return response.CreatedResponse(c, result, "Task activity recorded successfully")
}

func (h *Handler) GetComments(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}

	taskID, err := strconv.ParseInt(c.Params("id"), 10, 64)
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid task ID")
	}

	unresolvedOnly := strings.EqualFold(c.Query("unresolved_only"), "true") || c.Query("unresolved_only") == "1"
	results, err := h.service.GetComments(c.UserContext(), userID, taskID, unresolvedOnly)
	if err != nil {
		return err
	}

	return response.SuccessResponse(c, results, "Task comments retrieved successfully")
}

func (h *Handler) CreateComment(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}

	taskID, err := strconv.ParseInt(c.Params("id"), 10, 64)
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid task ID")
	}

	var req CreateTaskCommentRequest
	if err := validation.Default.BindAndValidate(c, &req); err != nil {
		return err
	}

	result, err := h.service.CreateComment(c.UserContext(), userID, taskID, req)
	if err != nil {
		return err
	}

	return response.CreatedResponse(c, result, "Task comment created successfully")
}

func (h *Handler) UpdateComment(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}

	taskID, err := strconv.ParseInt(c.Params("id"), 10, 64)
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid task ID")
	}

	commentID, err := strconv.ParseInt(c.Params("commentId"), 10, 64)
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid comment ID")
	}

	var req UpdateTaskCommentRequest
	if err := validation.Default.BindAndValidate(c, &req); err != nil {
		return err
	}

	result, err := h.service.UpdateComment(c.UserContext(), userID, taskID, commentID, req)
	if err != nil {
		return err
	}

	return response.SuccessResponse(c, result, "Task comment updated successfully")
}

func (h *Handler) ResolveComment(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}

	taskID, err := strconv.ParseInt(c.Params("id"), 10, 64)
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid task ID")
	}

	commentID, err := strconv.ParseInt(c.Params("commentId"), 10, 64)
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid comment ID")
	}

	var req ResolveTaskCommentRequest
	if err := validation.Default.BindAndValidate(c, &req); err != nil {
		return err
	}

	result, err := h.service.ResolveComment(c.UserContext(), userID, taskID, commentID, req.IsResolved)
	if err != nil {
		return err
	}

	return response.SuccessResponse(c, result, "Task comment resolve state updated successfully")
}

func (h *Handler) DeleteComment(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}

	taskID, err := strconv.ParseInt(c.Params("id"), 10, 64)
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid task ID")
	}

	commentID, err := strconv.ParseInt(c.Params("commentId"), 10, 64)
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid comment ID")
	}

	if err := h.service.DeleteComment(c.UserContext(), userID, taskID, commentID); err != nil {
		return err
	}

	return response.SuccessMessageResponse(c, "Task comment deleted successfully")
}

// TriggerDueWarning is the webhook endpoint invoked by the external Asynq worker via HTTP POST.
func (h *Handler) TriggerDueWarning(webhookSecret string) fiber.Handler {
	return func(c *fiber.Ctx) error {
		incomingSecret := c.Get("X-Internal-Token")
		if incomingSecret == "" {
			incomingSecret = c.Get("X-Webhook-Secret")
		}
		if incomingSecret == "" {
			incomingSecret = c.Get("X-Reminder-Secret")
		}
		if incomingSecret == "" {
			authHeader := c.Get("Authorization")
			if strings.HasPrefix(authHeader, "Bearer ") {
				incomingSecret = strings.TrimPrefix(authHeader, "Bearer ")
			} else {
				incomingSecret = authHeader
			}
		}

		if incomingSecret == "" || webhookSecret == "" || incomingSecret != webhookSecret {
			return fiber.NewError(fiber.StatusUnauthorized, "Unauthorized: missing or invalid webhook secret")
		}

		var req TriggerDueWarningRequest
		_ = c.QueryParser(&req)
		_ = c.BodyParser(&req)

		targetID := req.TargetID()
		if targetID <= 0 {
			return fiber.NewError(fiber.StatusBadRequest, "task_id is required")
		}

		if err := h.service.ProcessDueWarning(c.UserContext(), targetID); err != nil {
			return err
		}

		return response.SuccessMessageResponse(c, "Task due warning processed successfully")
	}
}

// TriggerRecurrence is the webhook endpoint invoked by the external Asynq worker via HTTP POST at 00:00 midnight.
func (h *Handler) TriggerRecurrence(webhookSecret string) fiber.Handler {
	return func(c *fiber.Ctx) error {
		incomingSecret := c.Get("X-Internal-Token")
		if incomingSecret == "" {
			incomingSecret = c.Get("X-Webhook-Secret")
		}
		if incomingSecret == "" {
			incomingSecret = c.Get("X-Reminder-Secret")
		}
		if incomingSecret == "" {
			authHeader := c.Get("Authorization")
			if strings.HasPrefix(authHeader, "Bearer ") {
				incomingSecret = strings.TrimPrefix(authHeader, "Bearer ")
			} else {
				incomingSecret = authHeader
			}
		}

		if incomingSecret == "" || webhookSecret == "" || incomingSecret != webhookSecret {
			return fiber.NewError(fiber.StatusUnauthorized, "Unauthorized: missing or invalid webhook secret")
		}

		var req TriggerRecurrenceRequest
		_ = c.QueryParser(&req)
		_ = c.BodyParser(&req)

		targetID := req.TargetID()
		if targetID <= 0 {
			return fiber.NewError(fiber.StatusBadRequest, "task_id is required")
		}

		if err := h.service.ProcessTaskRecurrence(c.UserContext(), targetID); err != nil {
			return err
		}

		return response.SuccessMessageResponse(c, "Task recurrence processed successfully")
	}
}

// ReconcileRecurrence allows external triggers or admins to reconcile all active recurring tasks.
func (h *Handler) ReconcileRecurrence(webhookSecret string) fiber.Handler {
	return func(c *fiber.Ctx) error {
		incomingSecret := c.Get("X-Internal-Token")
		if incomingSecret == "" {
			incomingSecret = c.Get("X-Webhook-Secret")
		}
		if incomingSecret == "" {
			incomingSecret = c.Get("X-Reminder-Secret")
		}
		if incomingSecret == "" {
			authHeader := c.Get("Authorization")
			if strings.HasPrefix(authHeader, "Bearer ") {
				incomingSecret = strings.TrimPrefix(authHeader, "Bearer ")
			} else {
				incomingSecret = authHeader
			}
		}

		if incomingSecret == "" || webhookSecret == "" || incomingSecret != webhookSecret {
			return fiber.NewError(fiber.StatusUnauthorized, "Unauthorized: missing or invalid webhook secret")
		}

		if err := h.service.ReconcileActiveRecurringTasks(c.UserContext()); err != nil {
			return err
		}

		return response.SuccessMessageResponse(c, "Recurring tasks reconciled successfully")
	}
}

func (h *Handler) GetWidgetBundle(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}

	result, err := h.service.GetWidgetBundle(c.UserContext(), userID)
	if err != nil {
		return err
	}

	return response.SuccessResponse(c, result, "Widget bundle retrieved successfully")
}

func (h *Handler) GetWorkspaceStats(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}

	result, err := h.service.GetWorkspaceStats(c.UserContext(), userID)
	if err != nil {
		return err
	}

	return response.SuccessResponse(c, result, "Workspace stats retrieved successfully")
}

func (h *Handler) GetMetrics(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}

	var projectIDPtr *int64
	projectIDStr := c.Query("project_id")
	if projectIDStr != "" {
		pid, err := strconv.ParseInt(projectIDStr, 10, 64)
		if err == nil && pid > 0 {
			projectIDPtr = &pid
		}
	}

	result, err := h.service.GetTaskMetrics(c.UserContext(), userID, projectIDPtr)
	if err != nil {
		return err
	}

	return response.SuccessResponse(c, result, "Task metrics retrieved successfully")
}

// --- Recurring Tasks HTTP Handlers ---

func (h *Handler) ListRecurringTasks(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}
	res, err := h.service.FindAllRecurringTasks(c.UserContext(), userID)
	if err != nil {
		return err
	}
	return response.SuccessResponse(c, res, "Recurring tasks retrieved successfully")
}

func (h *Handler) CreateRecurringTask(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}
	var req CreateRecurringTaskRequest
	if err := validation.Default.BindAndValidate(c, &req); err != nil {
		return err
	}
	res, err := h.service.CreateRecurringTask(c.UserContext(), userID, req)
	if err != nil {
		return err
	}
	return response.CreatedResponse(c, res, "Recurring task created successfully")
}

func (h *Handler) GetRecurringTask(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}
	id, err := strconv.ParseInt(c.Params("id"), 10, 64)
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid recurring task ID")
	}
	res, err := h.service.GetRecurringTaskByID(c.UserContext(), userID, id)
	if err != nil {
		return err
	}
	return response.SuccessResponse(c, res, "Recurring task retrieved successfully")
}

func (h *Handler) UpdateRecurringTask(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}
	id, err := strconv.ParseInt(c.Params("id"), 10, 64)
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid recurring task ID")
	}
	var req UpdateRecurringTaskRequest
	if err := validation.Default.BindAndValidate(c, &req); err != nil {
		return err
	}
	res, err := h.service.UpdateRecurringTask(c.UserContext(), userID, id, req)
	if err != nil {
		return err
	}
	return response.SuccessResponse(c, res, "Recurring task updated successfully")
}

func (h *Handler) DeleteRecurringTask(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}
	id, err := strconv.ParseInt(c.Params("id"), 10, 64)
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid recurring task ID")
	}
	if err := h.service.DeleteRecurringTask(c.UserContext(), userID, id); err != nil {
		return err
	}
	return response.SuccessMessageResponse(c, "Recurring task deleted successfully")
}

func (h *Handler) ToggleActiveRecurringTask(c *fiber.Ctx) error {
	userID, err := authMiddleware.GetUserID(c)
	if err != nil {
		return err
	}
	id, err := strconv.ParseInt(c.Params("id"), 10, 64)
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid recurring task ID")
	}
	res, err := h.service.ToggleActiveRecurringTask(c.UserContext(), userID, id)
	if err != nil {
		return err
	}
	return response.SuccessResponse(c, res, "Recurring task status toggled successfully")
}

