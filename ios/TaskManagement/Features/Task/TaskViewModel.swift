import SwiftUI

@Observable
public final class TaskViewModel {
    public var tasks: [TaskItem] = []
    public var isLoading = false
    public var hasMore = false
    public var isLoadingMore = false
    public var errorMessage: String?
    public var selectedStatus: String? = nil
    public var selectedProjectId: Int64? = nil
    public var selectedPriority: String? = nil
    public var filterFocusOnly: Bool = false
    public var searchQuery: String = ""
    public var projects: [Project] = []
    public var statusMetrics: TaskStatusMetrics? = nil
    public var taskActivities: [TaskActivity] = []
    public var isLoadingActivities = false
    public var taskComments: [TaskComment] = []
    public var isLoadingComments = false
    public var selectedTaskForDetail: TaskItem? = nil
    @ObservationIgnored private var pendingRealtimeRefresh: [Int64: Task<Void, Never>] = [:]
    @ObservationIgnored private var pendingListRefreshTask: Task<Void, Never>? = nil

    // MARK: - Recurring Task Templates State
    public var recurringTasks: [RecurringTaskItem] = []
    public var isLoadingRecurring = false
    public var recurringSearchQuery: String = ""
    public var recurringStatusFilter: String = "all" // "all", "active", "paused"
    public var selectedRecurringTaskForEdit: RecurringTaskItem? = nil

    public var filteredRecurringTasks: [RecurringTaskItem] {
        recurringTasks.filter { item in
            let matchesSearch: Bool
            let q = recurringSearchQuery.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
            if q.isEmpty {
                matchesSearch = true
            } else {
                let titleMatch = item.title.lowercased().contains(q)
                let descMatch = item.description.lowercased().contains(q)
                let projectMatch = item.projectName?.lowercased().contains(q) ?? false
                matchesSearch = titleMatch || descMatch || projectMatch
            }

            let matchesStatus: Bool
            switch recurringStatusFilter {
            case "active":
                matchesStatus = item.isActive
            case "paused":
                matchesStatus = !item.isActive
            default:
                matchesStatus = true
            }

            return matchesSearch && matchesStatus
        }
    }

    private var nextCursor: Int64? = nil
    private let apiClient = APIClient.shared

    public init() {
        Task {
            await loadTasks()
            await loadTaskMetrics()
            await loadProjects()
            await loadRecurringTasks()
        }
    }

    @MainActor
    public func loadTaskMetrics() async {
        do {
            self.statusMetrics = try await apiClient.getTaskMetrics(projectId: selectedProjectId)
        } catch {
            if !error.isTaskOrURLCancelled {
                AppLogger.warn("Failed to load task metrics", error: error, category: .task)
            }
        }
    }

    @MainActor
    public func loadTasks(reset: Bool = true) async {
        if reset {
            isLoading = true
            nextCursor = nil
            hasMore = false
        }
        errorMessage = nil
        do {
            let res = try await apiClient.getTasksPaginated(
                status: selectedStatus,
                search: searchQuery.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? nil : searchQuery,
                projectId: selectedProjectId,
                priority: selectedPriority,
                limit: 15,
                cursor: reset ? nil : nextCursor
            )
            var seen = Set<Int64>()
            let combined = reset ? res.items : (self.tasks + res.items)
            self.tasks = combined.filter { seen.insert($0.id).inserted }
            self.nextCursor = res.nextCursor
            self.hasMore = res.hasMore

            AppLogger.info(
                "Tasks loaded successfully", category: .task,
                metadata: ["count": tasks.count, "hasMore": hasMore, "nextCursor": nextCursor ?? -1]
            )
            SharedWidgetDataManager.shared.syncWithTaskList(self.tasks)
            Task {
                await SharedWidgetDataManager.shared.syncWithBackend()
            }

        } catch {
            if error.isTaskOrURLCancelled {
                AppLogger.debug("Tasks load cancelled", category: .task)
            } else {
                AppLogger.error("Failed to load tasks", error: error, category: .task)
                self.errorMessage = L10n.Errors.message(for: error)
            }
        }
        if reset {
            self.isLoading = false
            Task {
                await loadTaskMetrics()
            }
        }
    }

    @MainActor
    public func loadMoreTasksIfNeeded(currentTask: TaskItem? = nil) async {
        guard !isLoading, !isLoadingMore, hasMore, nextCursor != nil else { return }
        if let current = currentTask {
            guard let index = tasks.firstIndex(where: { $0.id == current.id }),
                  index >= tasks.count - 3 else {
                return
            }
        }
        isLoadingMore = true
        do {
            let res = try await apiClient.getTasksPaginated(
                status: selectedStatus,
                search: searchQuery.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? nil : searchQuery,
                projectId: selectedProjectId,
                priority: selectedPriority,
                limit: 15,
                cursor: nextCursor
            )
            var seen = Set<Int64>()
            let combined = self.tasks + res.items
            self.tasks = combined.filter { seen.insert($0.id).inserted }
            self.nextCursor = res.nextCursor
            self.hasMore = res.hasMore

            AppLogger.info(
                "More tasks loaded successfully", category: .task,
                metadata: ["count": tasks.count, "hasMore": hasMore, "nextCursor": nextCursor ?? -1]
            )
            SharedWidgetDataManager.shared.syncWithTaskList(self.tasks)
        } catch {
            if error.isTaskOrURLCancelled {
                AppLogger.debug("Load more tasks cancelled", category: .task)
            } else {
                AppLogger.warn("Failed to load more tasks", error: error, category: .task)
            }
        }
        isLoadingMore = false
    }

    @MainActor
    public func selectTask(byId id: Int64) async {
        if selectedTaskForDetail != nil {
            selectedTaskForDetail = nil
            try? await Task.sleep(nanoseconds: 120_000_000)
        }

        if let existing = tasks.first(where: { $0.id == id }) {
            self.selectedTaskForDetail = existing
            return
        }

        if tasks.isEmpty {
            await loadTasks()
            if let existing = tasks.first(where: { $0.id == id }) {
                self.selectedTaskForDetail = existing
                return
            }
        }

        do {
            let task = try await apiClient.getTask(id: id)
            self.selectedTaskForDetail = task
        } catch {
            if error.isTaskOrURLCancelled { return }
            AppLogger.warn(
                "Failed to fetch task by id for deep link",
                error: error,
                category: .task,
                metadata: ["taskId": id]
            )
        }
    }

    @MainActor
    public func loadProjects() async {
        do {
            self.projects = try await apiClient.getProjects()
            AppLogger.debug(
                "Projects loaded for tasks filter", category: .task,
                metadata: ["count": projects.count])
        } catch {
            if error.isTaskOrURLCancelled { return }
            AppLogger.warn(
                "Failed to load projects for task association",
                error: error,
                category: .task
            )
        }
    }

    public var filteredTasks: [TaskItem] {
        var result = tasks

        // Search Query filter (checks title, description, tags, project name)
        let q = searchQuery.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        if !q.isEmpty {
            result = result.filter { task in
                task.title.lowercased().contains(q) || task.description.lowercased().contains(q)
                    || (task.tags?.contains(where: { $0.lowercased().contains(q) }) ?? false)
                    || (task.projectName?.lowercased().contains(q) ?? false)
            }
        }

        // Status filter
        if let status = selectedStatus, !status.isEmpty {
            result = result.filter { $0.status == status }
        }

        // Project filter
        if let projectId = selectedProjectId {
            result = result.filter { $0.projectId == projectId }
        }

        // Priority filter
        if let priority = selectedPriority, !priority.isEmpty {
            result = result.filter { $0.priority.lowercased() == priority.lowercased() }
        }

        // Focus filter
        if filterFocusOnly {
            result = result.filter { $0.isFocus }
        }

        let statusOrder: [String: Int] = [
            "in_progress": 1,
            "todo": 2,
            "review": 3,
            "backlog": 4,
            "done": 5,
        ]
        let priorityOrder: [String: Int] = [
            "urgent": 1,
            "high": 2,
            "medium": 3,
            "low": 4,
        ]

        return result.sorted { a, b in
            let aFocus = a.isFocus && a.status != "done" ? 1 : 0
            let bFocus = b.isFocus && b.status != "done" ? 1 : 0
            if aFocus != bFocus { return aFocus > bFocus }

            let aStatus = statusOrder[a.status] ?? 99
            let bStatus = statusOrder[b.status] ?? 99
            if aStatus != bStatus { return aStatus < bStatus }

            let aPriority = priorityOrder[a.priority.lowercased()] ?? 99
            let bPriority = priorityOrder[b.priority.lowercased()] ?? 99
            if aPriority != bPriority { return aPriority < bPriority }

            return a.id > b.id
        }
    }

    public var focusTasks: [TaskItem] {
        tasks.filter { $0.isFocus && $0.status != "done" }
    }

    public var hasActiveFilters: Bool {
        selectedStatus != nil || selectedProjectId != nil || selectedPriority != nil
            || filterFocusOnly
            || !searchQuery.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    public var activeFiltersCount: Int {
        var count = 0
        if selectedStatus != nil { count += 1 }
        if selectedProjectId != nil { count += 1 }
        if selectedPriority != nil { count += 1 }
        if filterFocusOnly { count += 1 }
        if !searchQuery.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { count += 1 }
        return count
    }

    @MainActor
    public func resetFilters() {
        selectedStatus = nil
        selectedProjectId = nil
        selectedPriority = nil
        filterFocusOnly = false
        searchQuery = ""
        Task {
            await loadTasks(reset: true)
        }
    }

    @MainActor
    public func setStatusFilter(_ status: String?) {
        self.selectedStatus = status
        Task {
            await loadTasks(reset: true)
        }
    }

    @MainActor
    public func toggleFocus(task: TaskItem) {
        Task {
            do {
                let updated = try await apiClient.toggleTaskFocus(id: task.id)
                if let idx = tasks.firstIndex(where: { $0.id == task.id }) {
                    tasks[idx] = updated
                }
            } catch {
                if error.isTaskOrURLCancelled { return }
                AppLogger.error("Failed to toggle task focus", error: error, category: .task)
                self.errorMessage = L10n.Errors.message(for: error)
            }
        }
    }

    @MainActor
    public func toggleTaskStatus(task: TaskItem) {
        let newStatus = task.status == "done" ? "todo" : "done"
        if let idx = tasks.firstIndex(where: { $0.id == task.id }) {
            var copy = tasks[idx]
            copy.status = newStatus
            tasks[idx] = copy
            SharedWidgetDataManager.shared.syncWithTaskList(self.tasks)
        }
        Task {
            do {
                _ = try await apiClient.updateTask(
                    id: task.id,
                    req: UpdateTaskRequest(status: newStatus)
                )
                await loadTasks()
            } catch {
                if error.isTaskOrURLCancelled { return }
                AppLogger.error("Failed to toggle task status", error: error, category: .task)
                self.errorMessage = L10n.Errors.message(for: error)
            }
        }
    }

    @MainActor
    public func updateTaskStatus(task: TaskItem, newStatus: String) {
        if let idx = tasks.firstIndex(where: { $0.id == task.id }) {
            var copy = tasks[idx]
            copy.status = newStatus
            tasks[idx] = copy
            SharedWidgetDataManager.shared.syncWithTaskList(self.tasks)
        }
        Task {
            do {
                _ = try await apiClient.updateTask(
                    id: task.id,
                    req: UpdateTaskRequest(status: newStatus)
                )
                await loadTasks()
            } catch {
                if error.isTaskOrURLCancelled { return }
                AppLogger.error("Failed to update task status", error: error, category: .task)
                self.errorMessage = L10n.Errors.message(for: error)
            }
        }
    }

    @MainActor
    public func updateTask(
        id: Int64,
        title: String? = nil,
        description: String? = nil,
        status: String? = nil,
        priority: String? = nil,
        dueDate: String? = nil,
        clearDueDate: Bool = false,
        isFocus: Bool? = nil,
        tags: [String]? = nil,
        projectId: Int64? = nil,
        clearProjectId: Bool = false,
        isRecurring: Bool? = nil,
        recurrencePattern: String? = nil,
        recurrenceInterval: Int? = nil,
        recurrenceEndDate: String? = nil,
        clearRecurrenceEndDate: Bool = false
    ) async -> Bool {
        do {
            let updated = try await apiClient.updateTask(
                id: id,
                req: UpdateTaskRequest(
                    title: title,
                    description: description,
                    status: status,
                    priority: priority,
                    dueDate: dueDate,
                    clearDueDate: clearDueDate,
                    isFocus: isFocus,
                    tags: tags,
                    projectId: projectId,
                    clearProjectId: clearProjectId,
                    isRecurring: isRecurring,
                    recurrencePattern: recurrencePattern,
                    recurrenceInterval: recurrenceInterval,
                    recurrenceEndDate: recurrenceEndDate,
                    clearRecurrenceEndDate: clearRecurrenceEndDate
                )
            )
            if let idx = tasks.firstIndex(where: { $0.id == id }) {
                tasks[idx] = updated
                SharedWidgetDataManager.shared.syncWithTaskList(self.tasks)
            }
            AppLogger.success("Task updated successfully", category: .task, metadata: ["id": id])
            await loadTasks()
            return true
        } catch {
            if error.isTaskOrURLCancelled { return false }
            AppLogger.error("Failed to update task", error: error, category: .task)
            self.errorMessage = L10n.Errors.message(for: error)
            return false
        }
    }

    @MainActor
    public func createTask(
        title: String,
        description: String = "",
        status: String = "todo",
        priority: String = "medium",
        dueDate: String? = nil,
        isFocus: Bool = false,
        tags: [String] = [],
        projectId: Int64? = nil,
        subtasks: [CreateTaskSubtaskItem] = [],
        isRecurring: Bool = false,
        recurrencePattern: String? = nil,
        recurrenceInterval: Int? = nil,
        recurrenceEndDate: String? = nil
    ) async -> Bool {
        do {
            _ = try await apiClient.createTask(
                req: CreateTaskRequest(
                    title: title,
                    description: description,
                    status: status,
                    priority: priority,
                    dueDate: dueDate,
                    isFocus: isFocus,
                    tags: tags,
                    projectId: projectId,
                    subtasks: subtasks,
                    isRecurring: isRecurring,
                    recurrencePattern: recurrencePattern,
                    recurrenceInterval: recurrenceInterval,
                    recurrenceEndDate: recurrenceEndDate
                )
            )
            AppLogger.success(
                "Task created successfully", category: .task, metadata: ["title": title])
            await loadTasks()
            return true
        } catch {
            if error.isTaskOrURLCancelled { return false }
            AppLogger.error("Failed to create task", error: error, category: .task)
            self.errorMessage = L10n.Errors.message(for: error)
            return false
        }
    }

    @MainActor
    public func createTask(
        title: String,
        description: String = "",
        status: String = "todo",
        priority: String = "medium",
        dueDate: String? = nil,
        isFocus: Bool = false,
        tags: [String] = [],
        projectId: Int64? = nil,
        subtaskTitles: [String],
        isRecurring: Bool = false,
        recurrencePattern: String? = nil,
        recurrenceInterval: Int? = nil,
        recurrenceEndDate: String? = nil
    ) async -> Bool {
        await createTask(
            title: title,
            description: description,
            status: status,
            priority: priority,
            dueDate: dueDate,
            isFocus: isFocus,
            tags: tags,
            projectId: projectId,
            subtasks: subtaskTitles.map { CreateTaskSubtaskItem(title: $0) },
            isRecurring: isRecurring,
            recurrencePattern: recurrencePattern,
            recurrenceInterval: recurrenceInterval,
            recurrenceEndDate: recurrenceEndDate
        )
    }

    @MainActor
    public func createTask(
        title: String, description: String, priority: String, projectId: Int64? = nil
    ) {
        Task {
            _ = await createTask(
                title: title,
                description: description,
                status: "todo",
                priority: priority,
                projectId: projectId
            )
        }
    }

    @discardableResult
    @MainActor
    public func deleteTask(id: Int64) async -> Bool {
        do {
            try await apiClient.deleteTask(id: id)
            tasks.removeAll { $0.id == id }
            SharedWidgetDataManager.shared.syncWithTaskList(self.tasks)
            AppLogger.success("Task deleted successfully", category: .task, metadata: ["id": id])
            await loadTasks()
            return true
        } catch {
            if error.isTaskOrURLCancelled {
                AppLogger.debug("Delete task cancelled", category: .task)
            } else {
                AppLogger.error(
                    "Failed to delete task", error: error, category: .task, metadata: ["id": id])
                self.errorMessage = L10n.Errors.message(for: error)
            }
            return false
        }
    }

    @MainActor
    public func toggleSubtask(taskId: Int64, subtaskId: Int64, currentCompleted: Bool) {
        let newCompleted = !currentCompleted

        // Optimistic local update on tasks array for 0ms lag
        if let idx = tasks.firstIndex(where: { $0.id == taskId }), var subtasks = tasks[idx].subtasks {
            if let stIdx = subtasks.firstIndex(where: { $0.id == subtaskId }) {
                subtasks[stIdx].isCompleted = newCompleted
                if newCompleted {
                    subtasks[stIdx].isCancelled = false
                }
                tasks[idx].subtasks = subtasks
                let completedCount = subtasks.filter { $0.isCompleted && !$0.isCancelled }.count
                let cancelledCount = subtasks.filter { $0.isCancelled }.count
                let effectiveTotal = subtasks.count - cancelledCount
                tasks[idx].subtasksCompleted = completedCount
                tasks[idx].subtasksCancelled = cancelledCount
                tasks[idx].progressPercent = effectiveTotal <= 0 ? (subtasks.isEmpty ? 0 : 100) : Int(Double(completedCount) / Double(effectiveTotal) * 100)
                if completedCount + cancelledCount == subtasks.count && subtasks.count > 0 {
                    tasks[idx].status = "done"
                    tasks[idx].isFocus = false
                } else if !newCompleted && tasks[idx].status == "done" {
                    tasks[idx].status = "in_progress"
                }
            }
        }

        // Immediate local mutation for offline widget and instant response
        SharedWidgetDataManager.shared.toggleSubtaskLocally(
            taskId: taskId,
            subtaskId: subtaskId,
            isCompleted: newCompleted
        )

        Task {
            do {
                _ = try await apiClient.updateSubtask(
                    taskId: taskId,
                    subtaskId: subtaskId,
                    isCompleted: newCompleted
                )
                AppLogger.success(
                    "Subtask completion toggled", category: .task,
                    metadata: ["taskId": taskId, "subtaskId": subtaskId])
                await loadTasks()
            } catch {
                if error.isTaskOrURLCancelled { return }
                AppLogger.error("Failed to toggle subtask", error: error, category: .task)
                self.errorMessage = L10n.Errors.message(for: error)
            }
        }
    }

    @MainActor
    public func toggleSubtaskCancelled(taskId: Int64, subtaskId: Int64, currentCancelled: Bool) {
        let newCancelled = !currentCancelled

        // Optimistic local update on tasks array for 0ms lag
        if let idx = tasks.firstIndex(where: { $0.id == taskId }), var subtasks = tasks[idx].subtasks {
            if let stIdx = subtasks.firstIndex(where: { $0.id == subtaskId }) {
                subtasks[stIdx].isCancelled = newCancelled
                if newCancelled {
                    subtasks[stIdx].isCompleted = false
                }
                tasks[idx].subtasks = subtasks
                let completedCount = subtasks.filter { $0.isCompleted && !$0.isCancelled }.count
                let cancelledCount = subtasks.filter { $0.isCancelled }.count
                let effectiveTotal = subtasks.count - cancelledCount
                tasks[idx].subtasksCompleted = completedCount
                tasks[idx].subtasksCancelled = cancelledCount
                tasks[idx].progressPercent = effectiveTotal <= 0 ? (subtasks.isEmpty ? 0 : 100) : Int(Double(completedCount) / Double(effectiveTotal) * 100)
                if completedCount + cancelledCount == subtasks.count && subtasks.count > 0 {
                    tasks[idx].status = "done"
                    tasks[idx].isFocus = false
                } else if tasks[idx].status == "done" {
                    tasks[idx].status = "in_progress"
                }
            }
        }

        // Immediate local mutation for offline widget and instant response
        SharedWidgetDataManager.shared.toggleSubtaskCancelledLocally(
            taskId: taskId,
            subtaskId: subtaskId,
            isCancelled: newCancelled
        )

        Task {
            do {
                _ = try await apiClient.updateSubtask(
                    taskId: taskId,
                    subtaskId: subtaskId,
                    req: UpdateSubtaskRequest(isCancelled: newCancelled)
                )
                AppLogger.success(
                    "Subtask cancelled state toggled", category: .task,
                    metadata: ["taskId": taskId, "subtaskId": subtaskId, "isCancelled": newCancelled])
                await loadTasks()
            } catch {
                if error.isTaskOrURLCancelled { return }
                AppLogger.error("Failed to toggle subtask cancelled state", error: error, category: .task)
                self.errorMessage = L10n.Errors.message(for: error)
            }
        }
    }

    @MainActor
    public func addSubtask(
        taskId: Int64,
        title: String,
        description: String? = nil,
        dueDate: String? = nil,
        isSkippable: Bool? = nil
    ) async -> Bool {
        let trimmed = title.trimmingCharacters(in: .whitespaces)
        guard !trimmed.isEmpty else { return false }
        do {
            _ = try await apiClient.createSubtask(
                taskId: taskId,
                req: CreateSubtaskRequest(
                    title: trimmed,
                    description: description,
                    dueDate: dueDate,
                    isSkippable: isSkippable
                )
            )
            AppLogger.success("Subtask created", category: .task, metadata: ["taskId": taskId, "title": trimmed])
            await loadTasks()
            return true
        } catch {
            if error.isTaskOrURLCancelled { return false }
            AppLogger.error("Failed to create subtask", error: error, category: .task)
            self.errorMessage = L10n.Errors.message(for: error)
            return false
        }
    }

    @MainActor
    public func updateSubtask(
        taskId: Int64,
        subtaskId: Int64,
        title: String? = nil,
        description: String? = nil,
        isCompleted: Bool? = nil,
        isCancelled: Bool? = nil,
        dueDate: String? = nil,
        clearDueDate: Bool = false,
        isSkippable: Bool? = nil
    ) async -> Bool {
        do {
            _ = try await apiClient.updateSubtask(
                taskId: taskId,
                subtaskId: subtaskId,
                req: UpdateSubtaskRequest(
                    title: title,
                    description: description,
                    isCompleted: isCompleted,
                    isCancelled: isCancelled,
                    dueDate: dueDate,
                    clearDueDate: clearDueDate,
                    isSkippable: isSkippable
                )
            )
            AppLogger.success("Subtask updated", category: .task, metadata: ["taskId": taskId, "subtaskId": subtaskId])
            await loadTasks()
            return true
        } catch {
            if error.isTaskOrURLCancelled { return false }
            AppLogger.error("Failed to update subtask", error: error, category: .task)
            self.errorMessage = L10n.Errors.message(for: error)
            return false
        }
    }

    @MainActor
    public func deleteSubtask(taskId: Int64, subtaskId: Int64) async -> Bool {
        do {
            try await apiClient.deleteSubtask(taskId: taskId, subtaskId: subtaskId)
            AppLogger.success("Subtask deleted", category: .task, metadata: ["taskId": taskId, "subtaskId": subtaskId])
            await loadTasks()
            return true
        } catch {
            if error.isTaskOrURLCancelled { return false }
            AppLogger.error("Failed to delete subtask", error: error, category: .task)
            self.errorMessage = L10n.Errors.message(for: error)
            return false
        }
    }

    @MainActor
    public func reorderSubtasks(taskId: Int64, subtaskIds: [Int64]) async -> Bool {
        guard !subtaskIds.isEmpty else { return false }

        // Save snapshot for rollback and apply optimistic reorder immediately
        var previousSubtasks: [Subtask]? = nil
        if let idx = tasks.firstIndex(where: { $0.id == taskId }), let existing = tasks[idx].subtasks {
            previousSubtasks = existing
            let byId = Dictionary(uniqueKeysWithValues: existing.map { ($0.id, $0) })
            var reordered: [Subtask] = []
            var seen = Set<Int64>()
            for id in subtaskIds {
                if var st = byId[id], !seen.contains(id) {
                    st.orderIndex = reordered.count
                    reordered.append(st)
                    seen.insert(id)
                }
            }
            for var st in existing where !seen.contains(st.id) {
                st.orderIndex = reordered.count
                reordered.append(st)
            }
            tasks[idx].subtasks = reordered
        }

        do {
            let serverSubtasks = try await apiClient.reorderSubtasks(taskId: taskId, subtaskIds: subtaskIds)
            if let idx = tasks.firstIndex(where: { $0.id == taskId }) {
                tasks[idx].subtasks = serverSubtasks
            }
            AppLogger.success("Subtasks reordered", category: .task, metadata: ["taskId": taskId, "count": serverSubtasks.count])
            return true
        } catch {
            if error.isTaskOrURLCancelled { return false }
            if let idx = tasks.firstIndex(where: { $0.id == taskId }), let prev = previousSubtasks {
                tasks[idx].subtasks = prev
            }
            AppLogger.error("Failed to reorder subtasks", error: error, category: .task)
            self.errorMessage = L10n.Errors.message(for: error)
            return false
        }
    }

    @MainActor
    public func loadActivities(for taskId: Int64) async {
        isLoadingActivities = true
        do {
            self.taskActivities = try await apiClient.getTaskActivities(taskId: taskId)
            AppLogger.debug(
                "Task activities loaded", category: .task,
                metadata: ["taskId": taskId, "count": taskActivities.count])
        } catch {
            if error.isTaskOrURLCancelled {
                AppLogger.debug("Task activities load cancelled", category: .task)
            } else {
                AppLogger.warn(
                    "Failed to load task activities",
                    error: error,
                    category: .task,
                    metadata: ["taskId": taskId])
                self.errorMessage = L10n.Errors.message(for: error)
            }
        }
        isLoadingActivities = false
    }

    @MainActor
    public func addActivityNote(taskId: Int64, note: String) async {
        guard !note.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return }
        do {
            let newActivity = try await apiClient.createTaskActivity(
                taskId: taskId,
                req: CreateTaskActivityRequest(
                    description: note.trimmingCharacters(in: .whitespacesAndNewlines))
            )
            AppLogger.success(
                "Task activity note appended", category: .task, metadata: ["taskId": taskId])
            self.taskActivities.insert(newActivity, at: 0)
        } catch {
            if error.isTaskOrURLCancelled { return }
            AppLogger.error(
                "Failed to add task activity note", error: error, category: .task,
                metadata: ["taskId": taskId])
            self.errorMessage = L10n.Errors.message(for: error)
        }
    }

    @MainActor
    public func loadComments(for taskId: Int64) async {
        isLoadingComments = true
        do {
            self.taskComments = try await apiClient.getTaskComments(taskId: taskId)
            AppLogger.debug(
                "Task comments loaded", category: .task,
                metadata: ["taskId": taskId, "count": taskComments.count])
        } catch {
            if error.isTaskOrURLCancelled {
                AppLogger.debug("Task comments load cancelled", category: .task)
            } else {
                AppLogger.warn(
                    "Failed to load task comments",
                    error: error,
                    category: .task,
                    metadata: ["taskId": taskId])
                self.errorMessage = L10n.Errors.message(for: error)
            }
        }
        isLoadingComments = false
    }

    @MainActor
    public func addComment(taskId: Int64, content: String, subtaskId: Int64? = nil) async {
        let trimmed = content.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }
        do {
            let created = try await apiClient.createTaskComment(
                taskId: taskId,
                req: CreateTaskCommentRequest(content: trimmed, subtaskId: subtaskId)
            )
            AppLogger.success("Task comment created", category: .task, metadata: ["taskId": taskId])
            self.taskComments.append(created)
        } catch {
            if error.isTaskOrURLCancelled { return }
            AppLogger.error(
                "Failed to add task comment", error: error, category: .task,
                metadata: ["taskId": taskId])
            self.errorMessage = L10n.Errors.message(for: error)
        }
    }

    @MainActor
    public func updateComment(taskId: Int64, commentId: Int64, content: String) async {
        let trimmed = content.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }
        do {
            let updated = try await apiClient.updateTaskComment(
                taskId: taskId,
                commentId: commentId,
                req: UpdateTaskCommentRequest(content: trimmed)
            )
            if let idx = self.taskComments.firstIndex(where: { $0.id == commentId }) {
                self.taskComments[idx] = updated
            }
        } catch {
            if error.isTaskOrURLCancelled { return }
            AppLogger.error(
                "Failed to update task comment", error: error, category: .task,
                metadata: ["taskId": taskId, "commentId": commentId])
            self.errorMessage = L10n.Errors.message(for: error)
        }
    }

    @MainActor
    public func resolveComment(taskId: Int64, commentId: Int64, isResolved: Bool) async {
        do {
            let updated = try await apiClient.resolveTaskComment(
                taskId: taskId,
                commentId: commentId,
                isResolved: isResolved
            )
            if let idx = self.taskComments.firstIndex(where: { $0.id == commentId }) {
                self.taskComments[idx] = updated
            }
        } catch {
            if error.isTaskOrURLCancelled { return }
            AppLogger.error(
                "Failed to resolve task comment", error: error, category: .task,
                metadata: ["taskId": taskId, "commentId": commentId])
            self.errorMessage = L10n.Errors.message(for: error)
        }
    }

    @MainActor
    public func deleteComment(taskId: Int64, commentId: Int64) async {
        do {
            try await apiClient.deleteTaskComment(taskId: taskId, commentId: commentId)
            self.taskComments.removeAll { $0.id == commentId }
        } catch {
            if error.isTaskOrURLCancelled { return }
            AppLogger.error(
                "Failed to delete task comment", error: error, category: .task,
                metadata: ["taskId": taskId, "commentId": commentId])
            self.errorMessage = L10n.Errors.message(for: error)
        }
    }

    // MARK: - Recurring Task Templates CRUD
    @MainActor
    public func loadRecurringTasks() async {
        isLoadingRecurring = true
        do {
            self.recurringTasks = try await apiClient.getRecurringTasks()
            AppLogger.info(
                "Recurring tasks loaded", category: .task,
                metadata: ["count": recurringTasks.count]
            )
        } catch {
            if error.isTaskOrURLCancelled {
                AppLogger.debug("Load recurring tasks cancelled", category: .task)
            } else {
                AppLogger.warn("Failed to load recurring tasks", error: error, category: .task)
                self.errorMessage = L10n.Errors.message(for: error)
            }
        }
        isLoadingRecurring = false
    }

    @MainActor
    public func toggleActiveRecurringTask(id: Int64) async {
        do {
            let updated = try await apiClient.toggleActiveRecurringTask(id: id)
            if let index = recurringTasks.firstIndex(where: { $0.id == id }) {
                recurringTasks[index] = updated
            }
            AppLogger.success("Toggled recurring task active state", category: .task, metadata: ["id": id, "isActive": updated.isActive])
        } catch {
            if error.isTaskOrURLCancelled { return }
            AppLogger.error("Failed to toggle recurring task", error: error, category: .task)
            self.errorMessage = L10n.Errors.message(for: error)
        }
    }

    @MainActor
    public func deleteRecurringTask(id: Int64) async -> Bool {
        do {
            try await apiClient.deleteRecurringTask(id: id)
            recurringTasks.removeAll { $0.id == id }
            AppLogger.success("Deleted recurring task template", category: .task, metadata: ["id": id])
            return true
        } catch {
            if error.isTaskOrURLCancelled { return false }
            AppLogger.error("Failed to delete recurring task", error: error, category: .task)
            self.errorMessage = L10n.Errors.message(for: error)
            return false
        }
    }

    @MainActor
    public func createRecurringTask(req: CreateRecurringTaskRequest) async -> Bool {
        do {
            let item = try await apiClient.createRecurringTask(req: req)
            recurringTasks.insert(item, at: 0)
            AppLogger.success("Created recurring task template", category: .task, metadata: ["id": item.id])
            await loadTasks()
            return true
        } catch {
            if error.isTaskOrURLCancelled { return false }
            AppLogger.error("Failed to create recurring task", error: error, category: .task)
            self.errorMessage = L10n.Errors.message(for: error)
            return false
        }
    }

    @MainActor
    public func updateRecurringTask(id: Int64, req: UpdateRecurringTaskRequest) async -> Bool {
        do {
            let item = try await apiClient.updateRecurringTask(id: id, req: req)
            if let index = recurringTasks.firstIndex(where: { $0.id == id }) {
                recurringTasks[index] = item
            }
            AppLogger.success("Updated recurring task template", category: .task, metadata: ["id": id])
            return true
        } catch {
            if error.isTaskOrURLCancelled { return false }
            AppLogger.error("Failed to update recurring task", error: error, category: .task)
            self.errorMessage = L10n.Errors.message(for: error)
            return false
        }
    }

    // MARK: - Realtime SSE Handling

    @MainActor
    public func handleRealtimeEvent(_ event: RealtimeEvent) {
        var parsedTaskId: Int64?
        if let data = event.data.data(using: .utf8),
           let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
           let num = json["task_id"] as? NSNumber {
            parsedTaskId = num.int64Value
        }

        switch event.type {
        case "task:updated", "task:activity_created":
            if let taskId = parsedTaskId {
                pendingRealtimeRefresh[taskId]?.cancel()
                let eventType = event.type
                pendingRealtimeRefresh[taskId] = Task { @MainActor [weak self] in
                    try? await Task.sleep(nanoseconds: 200_000_000)
                    guard let self = self, !Task.isCancelled else { return }
                    do {
                        let updated = try await self.apiClient.getTask(id: taskId)
                        if let idx = self.tasks.firstIndex(where: { $0.id == taskId }) {
                            self.tasks[idx] = updated
                        }
                        if self.selectedTaskForDetail?.id == taskId {
                            self.selectedTaskForDetail = updated
                            if eventType == "task:activity_created" {
                                await self.loadActivities(for: taskId)
                            }
                            if eventType == "task:updated" {
                                await self.loadComments(for: taskId)
                            }
                        }
                        SharedWidgetDataManager.shared.syncWithTaskList(self.tasks)
                    } catch {
                        if !error.isTaskOrURLCancelled {
                            AppLogger.warn("Failed realtime refresh for task #\(taskId)", error: error, category: .sse)
                        }
                    }
                    self.pendingRealtimeRefresh.removeValue(forKey: taskId)
                }
            } else {
                scheduleDebouncedListRefresh()
            }

        case "task:deleted":
            if let taskId = parsedTaskId {
                self.tasks.removeAll { $0.id == taskId }
                if self.selectedTaskForDetail?.id == taskId {
                    self.selectedTaskForDetail = nil
                }
                SharedWidgetDataManager.shared.syncWithTaskList(self.tasks)
                Task { @MainActor [weak self] in
                    await self?.loadTaskMetrics()
                }
            } else {
                scheduleDebouncedListRefresh()
            }

        case "task:created", "task:recurrence_created":
            scheduleDebouncedListRefresh(includeRecurring: event.type == "task:recurrence_created")

        default:
            break
        }
    }

    @MainActor
    private func scheduleDebouncedListRefresh(includeRecurring: Bool = false) {
        pendingListRefreshTask?.cancel()
        pendingListRefreshTask = Task { @MainActor [weak self] in
            try? await Task.sleep(nanoseconds: 300_000_000)
            guard let self = self, !Task.isCancelled else { return }
            await self.loadTasks(reset: true)
            if includeRecurring {
                await self.loadRecurringTasks()
            }
        }
    }
}
