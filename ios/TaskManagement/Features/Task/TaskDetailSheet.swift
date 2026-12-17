import SwiftUI

public struct TaskDetailSheet: View {
    let task: TaskItem
    @Bindable var viewModel: TaskViewModel
    @Environment(\.dismiss) private var dismiss

    @State private var selectedTab = 0
    @State private var newNoteText = ""
    @State private var isPostingNote = false
    @State private var showEditSheet = false
    @State private var showDeleteTaskConfirm = false
    @State private var selectedSubtaskId: Int64? = nil
    @State private var isDescriptionExpanded = false
    @State private var showReorderSheet = false
    @State private var newCommentText = ""
    @State private var isPostingComment = false
    @State private var selectedCommentSubtaskId: Int64? = nil
    @State private var commentFilter: String = "all"
    @State private var editingCommentId: Int64? = nil
    @State private var editingCommentText = ""
    @State private var commentToDelete: TaskComment? = nil

    private var openCommentsCount: Int {
        viewModel.taskComments.filter { !$0.isResolved }.count
    }

    private var currentTask: TaskItem {
        viewModel.tasks.first(where: { $0.id == task.id })
            ?? (viewModel.selectedTaskForDetail?.id == task.id ? viewModel.selectedTaskForDetail : nil)
            ?? task
    }

    public init(task: TaskItem, viewModel: TaskViewModel) {
        self.task = task
        self.viewModel = viewModel
    }

    public var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                // Task Header Banner
                VStack(alignment: .leading, spacing: 10) {
                    HStack(alignment: .top) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text(currentTask.title)
                                .font(.system(size: 18, weight: .bold))
                                .foregroundColor(.primary)

                            HStack(spacing: 8) {
                                if let projName = currentTask.projectName {
                                    ProjectPill(name: projName, hexColor: currentTask.projectColor)
                                }
                                PriorityBadge(priority: currentTask.priority)
                                StatusBadge(status: currentTask.status)
                                if currentTask.isRecurring == true {
                                    HStack(spacing: 4) {
                                        Image(systemName: "repeat")
                                            .font(.system(size: 10, weight: .semibold))
                                        Text(currentTask.recurrencePattern?.capitalized ?? L10n.Tasks.repeatBadge)
                                            .font(.system(size: 11, weight: .semibold))
                                    }
                                    .padding(.horizontal, 8)
                                    .padding(.vertical, 3)
                                    .background(Color.purple.opacity(0.12))
                                    .foregroundColor(.purple)
                                    .clipShape(Capsule())
                                }

                                if let due = currentTask.dueDate, !due.isEmpty {
                                    let isRec = (currentTask.isRecurring == true || currentTask.recurringTaskId != nil)
                                    HStack(spacing: 4) {
                                        Image(systemName: isRec ? "arrow.triangle.2.circlepath" : "calendar")
                                            .font(.system(size: 10, weight: .semibold))
                                        Text(due.prefix(10))
                                            .font(.system(size: 11, weight: .semibold))
                                    }
                                    .padding(.horizontal, 8)
                                    .padding(.vertical, 3)
                                    .background((isRec ? AppColors.primary : AppColors.priorityHigh).opacity(0.12))
                                    .foregroundColor(isRec ? AppColors.primary : AppColors.priorityHigh)
                                    .clipShape(Capsule())
                                }
                            }
                        }

                        Spacer()

                        Button(action: { dismiss() }) {
                            Image(systemName: "xmark.circle.fill")
                                .font(.system(size: 24))
                                .foregroundColor(Color.secondary.opacity(0.6))
                        }
                    }

                    if (currentTask.isRecurring == true || currentTask.recurringTaskId != nil), let due = currentTask.dueDate, !due.isEmpty {
                        HStack(spacing: 6) {
                            Image(systemName: "arrow.triangle.2.circlepath")
                                .font(.system(size: 11, weight: .semibold))
                            Text("\(L10n.Tasks.repeatBadge) (\(currentTask.recurrencePattern?.capitalized ?? "")) • \(L10n.Tasks.instanceDate): \(String(due.prefix(10)))")
                                .font(.system(size: 12, weight: .medium))
                        }
                        .padding(.horizontal, 10)
                        .padding(.vertical, 6)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(AppColors.primary.opacity(0.08))
                        .foregroundColor(AppColors.primary)
                        .clipShape(RoundedRectangle(cornerRadius: 8))
                    }
                }
                .padding(16)
                .background(Color(.secondarySystemGroupedBackground))

                // Custom Segmented Bar
                HStack(spacing: 8) {
                    TabSegmentButton(
                        title: L10n.Tasks.tabDetails,
                        icon: "checklist",
                        isSelected: selectedTab == 0
                    ) {
                        selectedTab = 0
                    }

                    TabSegmentButton(
                        title: L10n.Tasks.tabComments,
                        icon: "bubble.left.and.bubble.right",
                        badgeCount: openCommentsCount,
                        isSelected: selectedTab == 1
                    ) {
                        selectedTab = 1
                    }

                    TabSegmentButton(
                        title: L10n.Tasks.tabActivities,
                        icon: "clock.arrow.circlepath",
                        badgeCount: viewModel.taskActivities.count,
                        isSelected: selectedTab == 2
                    ) {
                        selectedTab = 2
                    }
                }
                .padding(.horizontal, 16)
                .padding(.vertical, 10)
                .background(Color(.systemGroupedBackground))

                // Content
                if selectedTab == 0 {
                    detailContentView
                } else if selectedTab == 1 {
                    commentsTabView
                } else {
                    activityTimelineView
                }
            }
            .navigationTitle(L10n.Tasks.detailTitle)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .navigationBarLeading) {
                    Button(action: { showEditSheet = true }) {
                        HStack(spacing: 4) {
                            Image(systemName: "pencil")
                            Text(L10n.Tasks.edit)
                        }
                        .font(.system(size: 14, weight: .semibold))
                        .foregroundColor(AppColors.primary)
                    }
                }
                ToolbarItem(placement: .navigationBarTrailing) {
                    HStack(spacing: 14) {
                        Button(role: .destructive, action: { showDeleteTaskConfirm = true }) {
                            Image(systemName: "trash")
                                .font(.system(size: 15, weight: .semibold))
                                .foregroundColor(AppColors.priorityUrgent)
                        }
                        Button(L10n.General.close) { dismiss() }
                            .font(.system(size: 14, weight: .semibold))
                    }
                }
            }
            .alert(
                L10n.Tasks.deleteTaskConfirmTitle,
                isPresented: $showDeleteTaskConfirm
            ) {
                Button(L10n.General.cancel, role: .cancel) {}
                Button(L10n.Tasks.deleteTask, role: .destructive) {
                    Task {
                        let success = await viewModel.deleteTask(id: currentTask.id)
                        if success {
                            dismiss()
                        }
                    }
                }
            } message: {
                Text(L10n.Tasks.deleteTaskConfirmMessage)
            }
            .onChange(of: viewModel.tasks) { _, newTasks in
                if !newTasks.contains(where: { $0.id == task.id }) {
                    dismiss()
                }
            }
            .sheet(isPresented: $showEditSheet) {
                EditTaskSheet(task: currentTask, viewModel: viewModel)
            }
            .sheet(isPresented: $showReorderSheet) {
                SubtaskReorderSheet(
                    taskId: currentTask.id,
                    subtasks: currentTask.subtasks ?? [],
                    viewModel: viewModel
                )
            }
            .navigationDestination(item: $selectedSubtaskId) { subtaskId in
                SubtaskDetailView(taskId: currentTask.id, subtaskId: subtaskId, viewModel: viewModel)
            }
            .task {
                viewModel.taskComments = []
                async let acts: Void = viewModel.loadActivities(for: task.id)
                async let cmts: Void = viewModel.loadComments(for: task.id)
                _ = await (acts, cmts)
            }
            .alert(
                L10n.Tasks.deleteCommentConfirmTitle,
                isPresented: Binding(
                    get: { commentToDelete != nil },
                    set: { if !$0 { commentToDelete = nil } }
                )
            ) {
                Button(L10n.General.cancel, role: .cancel) { commentToDelete = nil }
                Button(L10n.General.delete, role: .destructive) {
                    if let c = commentToDelete {
                        commentToDelete = nil
                        Task {
                            await viewModel.deleteComment(taskId: currentTask.id, commentId: c.id)
                        }
                    }
                }
            } message: {
                Text(L10n.Tasks.deleteCommentConfirmMessage)
            }
        }
    }

    // MARK: - Tab 1: Detail & Subtasks
    private var detailContentView: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                // Status Selector Row
                VStack(alignment: .leading, spacing: 8) {
                    Text(L10n.Tasks.statusHeader)
                        .font(.system(size: 11, weight: .bold))
                        .foregroundColor(.secondary)

                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 8) {
                            ForEach([
                                ("todo", L10n.Tasks.statusTodo, "circle", AppColors.statusTodo),
                                ("in_progress", L10n.Tasks.statusInProgress, "arrow.triangle.2.circlepath", AppColors.statusInProgress),
                                ("review", L10n.Tasks.statusReview, "eye.fill", AppColors.statusReview),
                                ("done", L10n.Tasks.statusDone, "checkmark.circle.fill", AppColors.statusDone)
                            ], id: \.0) { item in
                                let isSelected = currentTask.status == item.0
                                Button(action: {
                                    viewModel.updateTaskStatus(task: currentTask, newStatus: item.0)
                                }) {
                                    HStack(spacing: 6) {
                                        Image(systemName: item.2)
                                            .font(.system(size: 12, weight: .semibold))
                                        Text(item.1)
                                            .font(.system(size: 13, weight: isSelected ? .bold : .medium))
                                    }
                                    .padding(.horizontal, 12)
                                    .padding(.vertical, 8)
                                    .background(isSelected ? item.3.opacity(0.18) : Color(.secondarySystemGroupedBackground))
                                    .foregroundColor(isSelected ? item.3 : .secondary)
                                    .clipShape(Capsule())
                                    .overlay(
                                        Capsule()
                                            .stroke(isSelected ? item.3.opacity(0.4) : Color.secondary.opacity(0.15), lineWidth: 1)
                                    )
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                }

                // Task Description Card (Flex Markdown Full-Read)
                if !currentTask.description.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                    let isLongDesc = currentTask.description.count > 280 || currentTask.description.components(separatedBy: "\n").count > 5
                    VStack(alignment: .leading, spacing: 8) {
                        HStack {
                            Text(L10n.Tasks.descriptionHeader)
                                .font(.system(size: 11, weight: .bold))
                                .foregroundColor(.secondary)
                            Spacer()
                            if isLongDesc {
                                Button(action: {
                                    withAnimation(.easeInOut(duration: 0.2)) {
                                        isDescriptionExpanded.toggle()
                                    }
                                }) {
                                    Text(isDescriptionExpanded ? L10n.Tasks.showLess : L10n.Tasks.showMore)
                                        .font(.system(size: 11, weight: .semibold))
                                        .foregroundColor(AppColors.primary)
                                }
                                .buttonStyle(.plain)
                            }
                        }

                        FlexMarkdownView(
                            content: currentTask.description,
                            compact: false,
                            maxBlocks: (isLongDesc && !isDescriptionExpanded) ? 4 : nil
                        )
                        .padding(14)
                        .background(Color(.secondarySystemGroupedBackground))
                        .clipShape(RoundedRectangle(cornerRadius: 12))
                    }
                }

                // Recurrence Details (if recurring)
                if currentTask.isRecurring == true {
                    VStack(alignment: .leading, spacing: 6) {
                        Text(L10n.Tasks.sectionRecurrence.uppercased())
                            .font(.system(size: 11, weight: .bold))
                            .foregroundColor(.secondary)

                        HStack(spacing: 8) {
                            Image(systemName: "repeat")
                                .foregroundColor(.purple)
                                .font(.system(size: 14, weight: .semibold))
                            Text(currentTask.recurrencePattern?.capitalized ?? L10n.Tasks.repeatBadge)
                                .font(.system(size: 13, weight: .medium))

                            if let interval = currentTask.recurrenceInterval, interval > 1 {
                                let unit = currentTask.recurrencePattern == "monthly" ? L10n.Tasks.unitMonths : currentTask.recurrencePattern == "weekly" ? L10n.Tasks.unitWeeks : L10n.Tasks.unitDays
                                Text("(\(L10n.Tasks.repeatInterval(interval: interval, unit: unit)))")
                                    .font(.system(size: 12))
                                    .foregroundColor(.secondary)
                            }
                        }
                        .padding(12)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(Color.purple.opacity(0.08))
                        .clipShape(RoundedRectangle(cornerRadius: 10))
                    }
                }

                // Subtasks Section
                VStack(alignment: .leading, spacing: 10) {
                    HStack {
                        let cancelledInfo: String = {
                            if let c = currentTask.subtasksCancelled, c > 0 {
                                return " • \(c) \(L10n.Tasks.subtaskSkipped.lowercased())"
                            }
                            return ""
                        }()
                        Text("SUBTASKS (\(currentTask.subtasksCompleted ?? 0)/\(currentTask.subtasksCount ?? 0)\(cancelledInfo))")
                            .font(.system(size: 11, weight: .bold))
                            .foregroundColor(.secondary)
                        Spacer()
                        if (currentTask.subtasks?.count ?? 0) > 1 {
                            Button(action: { showReorderSheet = true }) {
                                HStack(spacing: 4) {
                                    Image(systemName: "arrow.up.arrow.down")
                                        .font(.system(size: 10, weight: .semibold))
                                    Text(L10n.Tasks.reorderSubtasks)
                                        .font(.system(size: 11, weight: .semibold))
                                }
                                .foregroundColor(AppColors.primary)
                                .padding(.horizontal, 8)
                                .padding(.vertical, 3)
                                .background(AppColors.primary.opacity(0.1))
                                .clipShape(Capsule())
                            }
                            .buttonStyle(.plain)
                        }
                        Text("\(currentTask.progressPercent ?? 0)%")
                            .font(.system(size: 12, weight: .bold))
                            .foregroundColor(AppColors.primary)
                    }

                    // Progress bar
                    GeometryReader { geo in
                        ZStack(alignment: .leading) {
                            Capsule().fill(Color.secondary.opacity(0.15))
                            Capsule()
                                .fill(AppColors.brandGradient)
                                .frame(width: geo.size.width * CGFloat(Double(currentTask.progressPercent ?? 0) / 100.0))
                        }
                    }
                    .frame(height: 6)

                    if let subtasks = currentTask.subtasks, !subtasks.isEmpty {
                        VStack(spacing: 8) {
                            ForEach(Array(subtasks.enumerated()), id: \.element.id) { idx, subtask in
                                SubtaskItemRowView(
                                    subtask: subtask,
                                    isRecurring: currentTask.isRecurring == true,
                                    canMoveUp: idx > 0,
                                    canMoveDown: idx < subtasks.count - 1,
                                    onMoveUp: {
                                        var ids = subtasks.map { $0.id }
                                        ids.swapAt(idx, idx - 1)
                                        Task { _ = await viewModel.reorderSubtasks(taskId: currentTask.id, subtaskIds: ids) }
                                    },
                                    onMoveDown: {
                                        var ids = subtasks.map { $0.id }
                                        ids.swapAt(idx, idx + 1)
                                        Task { _ = await viewModel.reorderSubtasks(taskId: currentTask.id, subtaskIds: ids) }
                                    },
                                    onOpenDetail: {
                                        selectedSubtaskId = subtask.id
                                    },
                                    onToggle: { isCompleted in
                                        viewModel.toggleSubtask(taskId: currentTask.id, subtaskId: subtask.id, currentCompleted: !isCompleted)
                                    },
                                    onToggleCancel: {
                                        viewModel.toggleSubtaskCancelled(taskId: currentTask.id, subtaskId: subtask.id, currentCancelled: subtask.isCancelled)
                                    },
                                    onDelete: {
                                        _ = await viewModel.deleteSubtask(taskId: currentTask.id, subtaskId: subtask.id)
                                    }
                                )
                            }
                        }
                    } else {
                        Text(L10n.Tasks.noSubtasks)
                            .font(.system(size: 13))
                            .foregroundColor(.secondary)
                            .padding(.vertical, 4)
                    }

                    // Add Subtask Section
                    AddSubtaskSectionView(
                        taskId: currentTask.id,
                        parentDueDate: currentTask.dueDate,
                        isRecurring: currentTask.isRecurring == true,
                        viewModel: viewModel
                    )
                }

                // Last Progress Note Preview
                if let lastNote = task.lastProgressNote, !lastNote.isEmpty {
                    VStack(alignment: .leading, spacing: 6) {
                        Text(L10n.Tasks.lastProgressNote)
                            .font(.system(size: 11, weight: .bold))
                            .foregroundColor(.secondary)

                        HStack(spacing: 8) {
                            Image(systemName: "quote.opening")
                                .font(.system(size: 12))
                                .foregroundColor(AppColors.primary)
                            Text(lastNote)
                                .font(.system(size: 13, weight: .medium))
                                .italic()
                        }
                        .padding(12)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(AppColors.primary.opacity(0.08))
                        .clipShape(RoundedRectangle(cornerRadius: 10))
                    }
                }

                // Delete Task Button
                Button(action: { showDeleteTaskConfirm = true }) {
                    HStack(spacing: 8) {
                        Image(systemName: "trash.fill")
                        Text(L10n.Tasks.deleteTask)
                    }
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundColor(AppColors.priorityUrgent)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 12)
                    .background(AppColors.priorityUrgent.opacity(0.1))
                    .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                }
                .buttonStyle(.plain)
                .padding(.top, 12)
                .padding(.bottom, 24)
            }
            .padding(16)
        }
        .background(Color(.systemGroupedBackground))
    }

    // MARK: - Tab 2: Activity Timeline (Task Logs)
    private var activityTimelineView: some View {
        VStack(spacing: 0) {
            // Post Note Input Card
            VStack(spacing: 8) {
                HStack(spacing: 8) {
                    TextField(L10n.Tasks.postNotePlaceholder, text: $newNoteText)
                        .font(.system(size: 13))
                        .padding(10)
                        .background(Color(.secondarySystemGroupedBackground))
                        .clipShape(RoundedRectangle(cornerRadius: 10))

                    Button(action: {
                        postNewNote()
                    }) {
                        HStack(spacing: 4) {
                            if isPostingNote {
                                ProgressView()
                                    .scaleEffect(0.8)
                            } else {
                                Image(systemName: "paperplane.fill")
                                    .font(.system(size: 12))
                            }
                            Text(L10n.Tasks.send)
                                .font(.system(size: 13, weight: .semibold))
                        }
                        .padding(.horizontal, 14)
                        .padding(.vertical, 10)
                        .background(newNoteText.trimmingCharacters(in: .whitespaces).isEmpty ? Color.secondary.opacity(0.3) : AppColors.primary)
                        .foregroundColor(.white)
                        .clipShape(RoundedRectangle(cornerRadius: 10))
                    }
                    .disabled(newNoteText.trimmingCharacters(in: .whitespaces).isEmpty || isPostingNote)
                }
            }
            .padding(12)
            .background(Color(.tertiarySystemGroupedBackground))

            // Timeline Scroll
            if viewModel.isLoadingActivities && viewModel.taskActivities.isEmpty {
                TaskListSkeleton(count: 3)
                    .padding(.horizontal, 16)
                    .padding(.top, 12)
            } else if viewModel.taskActivities.isEmpty {
                Spacer()
                VStack(spacing: 12) {
                    Image(systemName: "clock.arrow.circlepath")
                        .font(.system(size: 40))
                        .foregroundColor(Color.secondary.opacity(0.5))
                    Text(L10n.Tasks.noLogsTitle)
                        .font(.system(size: 16, weight: .semibold))
                    Text(L10n.Tasks.noLogsDesc)
                        .font(.system(size: 12))
                        .foregroundColor(.secondary)
                        .multilineTextAlignment(.center)
                        .padding(.horizontal, 32)
                }
                Spacer()
            } else {
                ScrollView {
                    LazyVStack(spacing: 0) {
                        ForEach(Array(viewModel.taskActivities.enumerated()), id: \.element.id) { index, activity in
                            ActivityTimelineItemView(
                                activity: activity,
                                isLast: index == viewModel.taskActivities.count - 1
                            )
                        }
                    }
                    .padding(.horizontal, 16)
                    .padding(.vertical, 12)
                }
            }
        }
        .background(Color(.systemGroupedBackground))
    }

    private func postNewNote() {
        let note = newNoteText
        isPostingNote = true
        Task {
            await viewModel.addActivityNote(taskId: task.id, note: note)
            newNoteText = ""
            isPostingNote = false
        }
    }

    // MARK: - Tab 2: Generic Comments
    private var filteredComments: [TaskComment] {
        switch commentFilter {
        case "open":
            return viewModel.taskComments.filter { !$0.isResolved }
        case "resolved":
            return viewModel.taskComments.filter { $0.isResolved }
        default:
            return viewModel.taskComments
        }
    }

    private var commentsTabView: some View {
        let subtasks = currentTask.subtasks ?? []
        let allCount = viewModel.taskComments.count
        let openCount = viewModel.taskComments.filter { !$0.isResolved }.count
        let resolvedCount = allCount - openCount

        return VStack(spacing: 0) {
            // Comment Composer
            VStack(alignment: .leading, spacing: 8) {
                if !subtasks.isEmpty {
                    Menu {
                        Button(L10n.Tasks.noSubtaskLink) {
                            selectedCommentSubtaskId = nil
                        }
                        ForEach(subtasks) { st in
                            Button(st.title) {
                                selectedCommentSubtaskId = st.id
                            }
                        }
                    } label: {
                        HStack(spacing: 6) {
                            Image(systemName: "checklist")
                                .font(.system(size: 11, weight: .semibold))
                            let selectedTitle = selectedCommentSubtaskId.flatMap { sid in
                                subtasks.first(where: { $0.id == sid })?.title
                            }
                            Text(selectedTitle ?? L10n.Tasks.linkSubtaskOptional)
                                .font(.system(size: 12, weight: .medium))
                                .lineLimit(1)
                            Spacer()
                            Image(systemName: "chevron.down")
                                .font(.system(size: 10, weight: .semibold))
                        }
                        .foregroundColor(selectedCommentSubtaskId == nil ? .secondary : AppColors.primary)
                        .padding(.horizontal, 10)
                        .padding(.vertical, 7)
                        .background(Color(.secondarySystemGroupedBackground))
                        .clipShape(RoundedRectangle(cornerRadius: 8))
                    }
                }

                HStack(alignment: .bottom, spacing: 8) {
                    TextField(L10n.Tasks.commentPlaceholder, text: $newCommentText, axis: .vertical)
                        .font(.system(size: 13))
                        .lineLimit(2...5)
                        .padding(10)
                        .background(Color(.secondarySystemGroupedBackground))
                        .clipShape(RoundedRectangle(cornerRadius: 10))

                    Button(action: {
                        postNewComment()
                    }) {
                        HStack(spacing: 4) {
                            if isPostingComment {
                                ProgressView()
                                    .scaleEffect(0.8)
                            } else {
                                Image(systemName: "paperplane.fill")
                                    .font(.system(size: 12))
                            }
                            Text(L10n.Tasks.postComment)
                                .font(.system(size: 13, weight: .semibold))
                        }
                        .padding(.horizontal, 12)
                        .padding(.vertical, 10)
                        .background(newCommentText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? Color.secondary.opacity(0.3) : AppColors.primary)
                        .foregroundColor(.white)
                        .clipShape(RoundedRectangle(cornerRadius: 10))
                    }
                    .disabled(newCommentText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || isPostingComment)
                }
            }
            .padding(12)
            .background(Color(.tertiarySystemGroupedBackground))

            // Filter Pills
            HStack(spacing: 8) {
                commentFilterChip(id: "all", label: "\(L10n.Tasks.filterAllComments) (\(allCount))")
                commentFilterChip(id: "open", label: "\(L10n.Tasks.filterOpenComments) (\(openCount))")
                commentFilterChip(id: "resolved", label: "\(L10n.Tasks.filterResolvedComments) (\(resolvedCount))")
                Spacer()
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 8)
            .background(Color(.systemGroupedBackground))

            // Comments List
            if viewModel.isLoadingComments && viewModel.taskComments.isEmpty {
                TaskListSkeleton(count: 3)
                    .padding(.horizontal, 16)
                    .padding(.top, 8)
                Spacer()
            } else if filteredComments.isEmpty {
                Spacer()
                VStack(spacing: 10) {
                    Image(systemName: "bubble.left.and.bubble.right")
                        .font(.system(size: 36))
                        .foregroundColor(Color.secondary.opacity(0.5))
                    Text(allCount == 0 ? L10n.Tasks.commentsEmpty : L10n.Tasks.commentsEmptyFiltered)
                        .font(.system(size: 14, weight: .semibold))
                        .foregroundColor(.secondary)
                }
                Spacer()
            } else {
                ScrollView {
                    LazyVStack(spacing: 10) {
                        ForEach(filteredComments) { comment in
                            TaskCommentCardView(
                                comment: comment,
                                fallbackSubtaskTitle: comment.subtaskId.flatMap { sid in
                                    subtasks.first(where: { $0.id == sid })?.title
                                },
                                isEditing: editingCommentId == comment.id,
                                editingText: $editingCommentText,
                                onToggleResolve: {
                                    Task {
                                        await viewModel.resolveComment(
                                            taskId: currentTask.id,
                                            commentId: comment.id,
                                            isResolved: !comment.isResolved
                                        )
                                    }
                                },
                                onStartEdit: {
                                    editingCommentId = comment.id
                                    editingCommentText = comment.content
                                },
                                onCancelEdit: {
                                    editingCommentId = nil
                                    editingCommentText = ""
                                },
                                onSaveEdit: {
                                    let nextText = editingCommentText
                                    Task {
                                        await viewModel.updateComment(
                                            taskId: currentTask.id,
                                            commentId: comment.id,
                                            content: nextText
                                        )
                                        editingCommentId = nil
                                        editingCommentText = ""
                                    }
                                },
                                onRequestDelete: {
                                    commentToDelete = comment
                                }
                            )
                        }
                    }
                    .padding(.horizontal, 16)
                    .padding(.vertical, 10)
                }
            }
        }
        .background(Color(.systemGroupedBackground))
    }

    @ViewBuilder
    private func commentFilterChip(id: String, label: String) -> some View {
        let isSelected = commentFilter == id
        Button(action: { commentFilter = id }) {
            Text(label)
                .font(.system(size: 11, weight: isSelected ? .bold : .medium))
                .padding(.horizontal, 10)
                .padding(.vertical, 5)
                .background(isSelected ? AppColors.primary.opacity(0.16) : Color(.secondarySystemGroupedBackground))
                .foregroundColor(isSelected ? AppColors.primary : .secondary)
                .clipShape(Capsule())
        }
        .buttonStyle(.plain)
    }

    private func postNewComment() {
        let text = newCommentText
        let sid = selectedCommentSubtaskId
        isPostingComment = true
        Task {
            await viewModel.addComment(taskId: currentTask.id, content: text, subtaskId: sid)
            newCommentText = ""
            selectedCommentSubtaskId = nil
            isPostingComment = false
        }
    }
}

// MARK: - Comment Card Row
struct TaskCommentCardView: View {
    let comment: TaskComment
    let fallbackSubtaskTitle: String?
    let isEditing: Bool
    @Binding var editingText: String
    let onToggleResolve: () -> Void
    let onStartEdit: () -> Void
    let onCancelEdit: () -> Void
    let onSaveEdit: () -> Void
    let onRequestDelete: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 6) {
                if let stTitle = comment.subtaskTitle ?? fallbackSubtaskTitle {
                    HStack(spacing: 4) {
                        Image(systemName: "checklist")
                            .font(.system(size: 9, weight: .bold))
                        Text(stTitle)
                            .font(.system(size: 10, weight: .semibold))
                            .lineLimit(1)
                    }
                    .foregroundColor(AppColors.primary)
                    .padding(.horizontal, 6)
                    .padding(.vertical, 2)
                    .background(AppColors.primary.opacity(0.12))
                    .clipShape(RoundedRectangle(cornerRadius: 5))
                }

                if comment.isResolved {
                    HStack(spacing: 3) {
                        Image(systemName: "checkmark.circle.fill")
                            .font(.system(size: 9, weight: .bold))
                        Text(L10n.Tasks.commentResolvedBadge)
                            .font(.system(size: 10, weight: .bold))
                    }
                    .foregroundColor(AppColors.statusDone)
                    .padding(.horizontal, 6)
                    .padding(.vertical, 2)
                    .background(AppColors.statusDone.opacity(0.14))
                    .clipShape(RoundedRectangle(cornerRadius: 5))
                }

                Spacer()

                Text(formatCommentDate(comment.createdAt))
                    .font(.system(size: 10))
                    .foregroundColor(.secondary)
            }

            if isEditing {
                VStack(alignment: .trailing, spacing: 8) {
                    TextField(L10n.Tasks.commentPlaceholder, text: $editingText, axis: .vertical)
                        .font(.system(size: 13))
                        .lineLimit(2...6)
                        .padding(8)
                        .background(Color(.tertiarySystemGroupedBackground))
                        .clipShape(RoundedRectangle(cornerRadius: 8))

                    HStack(spacing: 8) {
                        Button(L10n.General.cancel, action: onCancelEdit)
                            .font(.system(size: 12, weight: .medium))
                            .foregroundColor(.secondary)
                        Button(L10n.General.save, action: onSaveEdit)
                            .font(.system(size: 12, weight: .semibold))
                            .disabled(editingText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                    }
                }
            } else {
                FlexMarkdownView(content: comment.content, compact: true)
                    .opacity(comment.isResolved ? 0.7 : 1.0)

                HStack(spacing: 12) {
                    Button(action: onToggleResolve) {
                        Label(
                            comment.isResolved ? L10n.Tasks.reopenComment : L10n.Tasks.resolveComment,
                            systemImage: comment.isResolved ? "arrow.uturn.backward.circle" : "checkmark.circle"
                        )
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundColor(comment.isResolved ? .secondary : AppColors.statusDone)
                    }
                    .buttonStyle(.plain)

                    Spacer()

                    Button(action: onStartEdit) {
                        Image(systemName: "pencil")
                            .font(.system(size: 12))
                            .foregroundColor(.secondary)
                    }
                    .buttonStyle(.plain)

                    Button(action: onRequestDelete) {
                        Image(systemName: "trash")
                            .font(.system(size: 12))
                            .foregroundColor(AppColors.priorityUrgent)
                    }
                    .buttonStyle(.plain)
                }
                .padding(.top, 2)
            }
        }
        .padding(12)
        .background(Color(.secondarySystemGroupedBackground))
        .clipShape(RoundedRectangle(cornerRadius: 12))
        .overlay(
            RoundedRectangle(cornerRadius: 12)
                .stroke(
                    comment.isResolved ? AppColors.statusDone.opacity(0.25) : Color.secondary.opacity(0.12),
                    lineWidth: 1
                )
        )
    }

    private func formatCommentDate(_ isoString: String) -> String {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        var date = formatter.date(from: isoString)
        if date == nil {
            formatter.formatOptions = [.withInternetDateTime]
            date = formatter.date(from: isoString)
        }
        guard let d = date else { return isoString }
        let diff = Int(Date().timeIntervalSince(d))
        if diff < 60 { return L10n.Tasks.relativeJustNow }
        if diff < 3600 { return L10n.Tasks.relativeMinutesAgo(count: diff / 60) }
        if diff < 86400 { return L10n.Tasks.relativeHoursAgo(count: diff / 3600) }
        let dayFormat = DateFormatter()
        dayFormat.dateFormat = "dd MMM HH:mm"
        return dayFormat.string(from: d)
    }
}

// MARK: - Timeline Item Row
struct ActivityTimelineItemView: View {
    let activity: TaskActivity
    let isLast: Bool

    private var badgeInfo: (icon: String, color: Color, label: String) {
        switch activity.activityType {
        case "task_created":
            return ("sparkles", Color.green, L10n.Tasks.activityCreated)
        case "task_updated":
            return ("pencil", Color.blue, L10n.Tasks.activityUpdated)
        case "progress_logged":
            return ("clock.arrow.circlepath", AppColors.indigo, L10n.Tasks.activityProgress)
        case "subtask_created":
            return ("plus.circle", Color.cyan, L10n.Tasks.activitySubtaskCreated)
        case "subtask_toggled":
            return ("checkmark.circle", Color.teal, L10n.Tasks.activitySubtaskUpdated)
        case "subtask_deleted":
            return ("trash", Color.red, L10n.Tasks.activitySubtaskDeleted)
        case "focus_toggled":
            return ("star.fill", Color.yellow, L10n.Tasks.activityFocusChanged)
        default:
            return ("bubble.left.fill", Color.secondary, L10n.Tasks.activityDefault)
        }
    }

    var body: some View {
        HStack(alignment: .top, spacing: 14) {
            // Node circle & line
            VStack(spacing: 0) {
                ZStack {
                    Circle()
                        .fill(badgeInfo.color.opacity(0.18))
                        .frame(width: 28, height: 28)
                    Image(systemName: badgeInfo.icon)
                        .font(.system(size: 12, weight: .bold))
                        .foregroundColor(badgeInfo.color)
                }

                if !isLast {
                    Rectangle()
                        .fill(Color.secondary.opacity(0.2))
                        .frame(width: 2)
                        .frame(minHeight: 36)
                }
            }

            // Content card
            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Text(badgeInfo.label)
                        .font(.system(size: 11, weight: .bold))
                        .foregroundColor(badgeInfo.color)
                        .padding(.horizontal, 6)
                        .padding(.vertical, 2)
                        .background(badgeInfo.color.opacity(0.1))
                        .clipShape(RoundedRectangle(cornerRadius: 4))

                    Spacer()

                    Text(formatRelativeDate(activity.createdAt))
                        .font(.system(size: 11))
                        .foregroundColor(.secondary)
                }

                Text(activity.description)
                    .font(.system(size: 13))
                    .foregroundColor(.primary)
                    .padding(.top, 1)
            }
            .padding(10)
            .background(Color(.secondarySystemGroupedBackground))
            .clipShape(RoundedRectangle(cornerRadius: 10))
            .padding(.bottom, isLast ? 8 : 12)
        }
    }

    private func formatRelativeDate(_ isoString: String) -> String {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        var date = formatter.date(from: isoString)
        if date == nil {
            formatter.formatOptions = [.withInternetDateTime]
            date = formatter.date(from: isoString)
        }

        guard let d = date else { return isoString }
        let diff = Int(Date().timeIntervalSince(d))
        if diff < 60 { return L10n.Tasks.relativeJustNow }
        if diff < 3600 { return L10n.Tasks.relativeMinutesAgo(count: diff / 60) }
        if diff < 86400 { return L10n.Tasks.relativeHoursAgo(count: diff / 3600) }
        let dayFormat = DateFormatter()
        dayFormat.dateFormat = "dd MMM HH:mm"
        return dayFormat.string(from: d)
    }
}

// MARK: - Tab Segment Button
struct TabSegmentButton: View {
    let title: String
    let icon: String
    var badgeCount: Int? = nil
    let isSelected: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 6) {
                Image(systemName: icon)
                    .font(.system(size: 12, weight: .semibold))
                Text(title)
                    .font(.system(size: 12, weight: .semibold))
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)

                if let count = badgeCount, count > 0 {
                    Text("\(count)")
                        .font(.system(size: 10, weight: .bold, design: .monospaced))
                        .padding(.horizontal, 5)
                        .padding(.vertical, 1)
                        .background(isSelected ? Color.white.opacity(0.25) : Color.secondary.opacity(0.15))
                        .clipShape(Capsule())
                }
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 8)
            .background(
                isSelected ?
                    AnyShapeStyle(AppColors.brandGradient) :
                    AnyShapeStyle(Color(.secondarySystemGroupedBackground))
            )
            .foregroundColor(isSelected ? .white : .primary)
            .clipShape(RoundedRectangle(cornerRadius: 10))
            .shadow(color: isSelected ? AppColors.indigo.opacity(0.2) : Color.clear, radius: 4, y: 2)
        }
        .buttonStyle(.plain)
    }
}

// MARK: - Edit Task Sheet
public struct EditTaskSheet: View {
    @Environment(\.dismiss) private var dismiss
    @Bindable var viewModel: TaskViewModel
    let task: TaskItem
    public var onUpdated: (() -> Void)? = nil

    @State private var title: String
    @State private var description: String
    @State private var status: String
    @State private var priority: String
    @State private var selectedProjectId: Int64?
    @State private var hasDueDate: Bool
    @State private var dueDate: Date
    @State private var isFocus: Bool
    @State private var tagsText: String
    @State private var isRecurring: Bool
    @State private var recurrencePattern: String
    @State private var recurrenceInterval: Int
    @State private var isSubmitting: Bool = false
    @State private var errorMessage: String? = nil
    @State private var showDeleteConfirm: Bool = false
    @State private var selectedSubtaskId: Int64? = nil

    private var currentTask: TaskItem {
        viewModel.tasks.first(where: { $0.id == task.id })
            ?? (viewModel.selectedTaskForDetail?.id == task.id ? viewModel.selectedTaskForDetail : nil)
            ?? task
    }

    public init(
        task: TaskItem,
        viewModel: TaskViewModel,
        onUpdated: (() -> Void)? = nil
    ) {
        self.task = task
        self.viewModel = viewModel
        self.onUpdated = onUpdated

        _title = State(initialValue: task.title)
        _description = State(initialValue: task.description)
        _status = State(initialValue: task.status)
        _priority = State(initialValue: task.priority)
        _selectedProjectId = State(initialValue: task.projectId)
        _isFocus = State(initialValue: task.isFocus)
        _tagsText = State(initialValue: (task.tags ?? []).joined(separator: ", "))
        _isRecurring = State(initialValue: task.isRecurring ?? false)
        _recurrencePattern = State(initialValue: task.recurrencePattern ?? "daily")
        _recurrenceInterval = State(initialValue: task.recurrenceInterval ?? 1)

        if let dueStr = task.dueDate, !dueStr.isEmpty {
            let formatter = ISO8601DateFormatter()
            formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
            if let parsed = formatter.date(from: dueStr) {
                _hasDueDate = State(initialValue: true)
                _dueDate = State(initialValue: parsed)
            } else {
                let simpleFormatter = ISO8601DateFormatter()
                simpleFormatter.formatOptions = [.withInternetDateTime]
                if let simpleParsed = simpleFormatter.date(from: dueStr) {
                    _hasDueDate = State(initialValue: true)
                    _dueDate = State(initialValue: simpleParsed)
                } else {
                    _hasDueDate = State(initialValue: false)
                    _dueDate = State(initialValue: Date().addingTimeInterval(3600 * 24))
                }
            }
        } else {
            _hasDueDate = State(initialValue: false)
            _dueDate = State(initialValue: Date().addingTimeInterval(3600 * 24))
        }
    }

    public var body: some View {
        NavigationStack {
            Form {
                if let error = errorMessage {
                    Section {
                        HStack(spacing: 8) {
                            Image(systemName: "exclamationmark.triangle.fill")
                                .foregroundColor(AppColors.priorityUrgent)
                            Text(error)
                                .font(.system(size: 13))
                                .foregroundColor(AppColors.priorityUrgent)
                        }
                    }
                }

                Section(header: Text(L10n.Tasks.sectionInfo)) {
                    TextField(L10n.Tasks.fieldTitle, text: $title)
                        .font(.system(size: 15))
                    FlexMarkdownEditor(
                        text: $description,
                        placeholder: L10n.Tasks.fieldDescription,
                        minHeight: 150
                    )
                    .padding(.vertical, 4)
                }

                Section(header: Text(L10n.Tasks.sectionStatusPriority)) {
                    Picker(L10n.Tasks.statusLabel, selection: $status) {
                        Text(L10n.Tasks.statusBacklog).tag("backlog")
                        Text(L10n.Tasks.statusTodo).tag("todo")
                        Text(L10n.Tasks.statusInProgress).tag("in_progress")
                        Text(L10n.Tasks.statusReview).tag("review")
                        Text(L10n.Tasks.statusDone).tag("done")
                    }

                    Picker(L10n.Tasks.priorityLabel, selection: $priority) {
                        Text(L10n.Tasks.priorityLow).tag("low")
                        Text(L10n.Tasks.priorityMedium).tag("medium")
                        Text(L10n.Tasks.priorityHigh).tag("high")
                        Text(L10n.Tasks.priorityUrgent).tag("urgent")
                    }
                    .pickerStyle(.segmented)
                }

                Section(header: Text(L10n.Tasks.sectionProject)) {
                    Picker(L10n.Tasks.selectProject, selection: $selectedProjectId) {
                        Text(L10n.Tasks.noProject).tag(nil as Int64?)
                        ForEach(viewModel.projects) { proj in
                            HStack(spacing: 6) {
                                Circle()
                                    .fill(Color(hex: proj.color) ?? AppColors.primary)
                                    .frame(width: 8, height: 8)
                                Text(proj.name)
                            }
                            .tag(proj.id as Int64?)
                        }
                    }
                }

                if !isRecurring {
                    Section(header: Text(L10n.Tasks.sectionDueDate)) {
                        Toggle(L10n.Tasks.setDueDate, isOn: $hasDueDate)
                        if hasDueDate {
                            DatePicker(
                                L10n.Tasks.dateTime,
                                selection: $dueDate,
                                displayedComponents: [.date, .hourAndMinute]
                            )
                            .datePickerStyle(.compact)
                        }
                    }
                }

                Section(header: Text(L10n.Tasks.sectionFocus)) {
                    Toggle(isOn: $isFocus) {
                        HStack(spacing: 8) {
                            Image(systemName: "star.fill")
                                .foregroundColor(isFocus ? .yellow : .secondary)
                            Text(L10n.Tasks.focusToday)
                                .font(.system(size: 15))
                        }
                    }
                }

                Section(header: Text(L10n.Tasks.sectionRecurrence)) {
                    Toggle(L10n.Tasks.repeatAuto, isOn: $isRecurring)
                    if isRecurring {
                        Picker(L10n.Tasks.repeatPattern, selection: $recurrencePattern) {
                            Text(L10n.Tasks.patternDaily).tag("daily")
                            Text(L10n.Tasks.patternWeekdays).tag("weekdays")
                            Text(L10n.Tasks.patternWeekly).tag("weekly")
                            Text(L10n.Tasks.patternMonthly).tag("monthly")
                        }
                        let unit = recurrencePattern == "monthly" ? L10n.Tasks.unitMonths : recurrencePattern == "weekly" ? L10n.Tasks.unitWeeks : L10n.Tasks.unitDays
                        Stepper(L10n.Tasks.repeatInterval(interval: recurrenceInterval, unit: unit), value: $recurrenceInterval, in: 1...365)
                    }
                }

                Section(header: Text(L10n.Tasks.sectionSubtasks)) {
                    if let subtasks = currentTask.subtasks, !subtasks.isEmpty {
                        ForEach(subtasks) { subtask in
                            SubtaskItemRowView(
                                subtask: subtask,
                                isRecurring: isRecurring,
                                onOpenDetail: {
                                    selectedSubtaskId = subtask.id
                                },
                                onToggle: { isCompleted in
                                    viewModel.toggleSubtask(taskId: task.id, subtaskId: subtask.id, currentCompleted: !isCompleted)
                                },
                                onToggleCancel: {
                                    viewModel.toggleSubtaskCancelled(taskId: task.id, subtaskId: subtask.id, currentCancelled: subtask.isCancelled)
                                },
                                onDelete: {
                                    _ = await viewModel.deleteSubtask(taskId: task.id, subtaskId: subtask.id)
                                }
                            )
                        }
                    } else {
                        Text(L10n.Tasks.noSubtasks)
                            .font(.system(size: 13))
                            .foregroundColor(.secondary)
                    }

                    AddSubtaskSectionView(
                        taskId: task.id,
                        parentDueDate: task.dueDate,
                        isRecurring: isRecurring,
                        viewModel: viewModel
                    )
                }

                Section(header: Text(L10n.Tasks.sectionTags)) {
                    TextField(L10n.Tasks.tagsPlaceholder, text: $tagsText)
                        .font(.system(size: 14))

                    let parsedTags = parseTags(tagsText)
                    if !parsedTags.isEmpty {
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: 6) {
                                ForEach(parsedTags, id: \.self) { tag in
                                    Text("#\(tag)")
                                        .font(.system(size: 11, weight: .semibold))
                                        .padding(.horizontal, 8)
                                        .padding(.vertical, 4)
                                        .background(AppColors.primary.opacity(0.12))
                                        .foregroundColor(AppColors.primary)
                                        .clipShape(Capsule())
                                }
                            }
                            .padding(.vertical, 2)
                        }
                    }
                }

                Section {
                    Button(role: .destructive, action: { showDeleteConfirm = true }) {
                        HStack {
                            Spacer()
                            Image(systemName: "trash")
                            Text(L10n.Tasks.deleteTask)
                                .fontWeight(.medium)
                            Spacer()
                        }
                        .foregroundColor(AppColors.priorityUrgent)
                    }
                }
            }
            .confirmationDialog(
                L10n.Tasks.deleteTaskConfirmTitle,
                isPresented: $showDeleteConfirm,
                titleVisibility: .visible
            ) {
                Button(L10n.Tasks.deleteTask, role: .destructive) {
                    Task {
                        let success = await viewModel.deleteTask(id: task.id)
                        if success {
                            dismiss()
                            onUpdated?()
                        }
                    }
                }
                Button(L10n.General.cancel, role: .cancel) {}
            } message: {
                Text(L10n.Tasks.deleteTaskConfirmMessage)
            }
            .navigationTitle(L10n.Tasks.editTitle)
            .navigationBarTitleDisplayMode(.inline)
            .navigationDestination(item: $selectedSubtaskId) { subtaskId in
                SubtaskDetailView(taskId: task.id, subtaskId: subtaskId, viewModel: viewModel)
            }
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(L10n.General.cancel) { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button(action: handleSave) {
                        HStack(spacing: 6) {
                            if isSubmitting {
                                ProgressView()
                                    .scaleEffect(0.8)
                            }
                            Text(isSubmitting ? L10n.General.saving : L10n.General.save)
                                .fontWeight(.semibold)
                        }
                    }
                    .disabled(title.trimmingCharacters(in: .whitespaces).isEmpty || isSubmitting)
                }
            }
        }
    }

    private func parseTags(_ input: String) -> [String] {
        input.components(separatedBy: ",")
            .map { $0.trimmingCharacters(in: .whitespaces).lowercased() }
            .filter { !$0.isEmpty }
    }

    private func handleSave() {
        guard !title.trimmingCharacters(in: .whitespaces).isEmpty else { return }
        isSubmitting = true
        errorMessage = nil

        let parsedTags = parseTags(tagsText)
        let isoDate: String?
        let clearDueDate: Bool
        if isRecurring {
            isoDate = nil
            clearDueDate = true
        } else if hasDueDate {
            let formatter = ISO8601DateFormatter()
            formatter.formatOptions = [.withInternetDateTime]
            isoDate = formatter.string(from: dueDate)
            clearDueDate = false
        } else {
            isoDate = nil
            clearDueDate = true
        }

        Task {
            let success = await viewModel.updateTask(
                id: task.id,
                title: title.trimmingCharacters(in: .whitespaces),
                description: description.trimmingCharacters(in: .whitespaces),
                status: status,
                priority: priority,
                dueDate: isoDate,
                clearDueDate: clearDueDate,
                isFocus: isFocus,
                tags: parsedTags,
                projectId: selectedProjectId,
                clearProjectId: selectedProjectId == nil,
                isRecurring: isRecurring,
                recurrencePattern: isRecurring ? recurrencePattern : nil,
                recurrenceInterval: isRecurring ? recurrenceInterval : nil,
                clearRecurrenceEndDate: !isRecurring
            )
            await MainActor.run {
                isSubmitting = false
                if success {
                    onUpdated?()
                    dismiss()
                } else {
                    errorMessage = viewModel.errorMessage ?? L10n.Tasks.saveFailed
                }
            }
        }
    }
}

// MARK: - Subtask Item Row View (Compact Scannable Row -> Opens Dedicated SubtaskDetailView)
public struct SubtaskItemRowView: View {
    let subtask: Subtask
    var isRecurring: Bool = false
    var canMoveUp: Bool = false
    var canMoveDown: Bool = false
    var onMoveUp: (() -> Void)? = nil
    var onMoveDown: (() -> Void)? = nil
    let onOpenDetail: () -> Void
    let onToggle: (Bool) -> Void
    let onToggleCancel: () -> Void
    let onDelete: () async -> Void

    @State private var showDeleteConfirm: Bool = false

    public init(
        subtask: Subtask,
        isRecurring: Bool = false,
        canMoveUp: Bool = false,
        canMoveDown: Bool = false,
        onMoveUp: (() -> Void)? = nil,
        onMoveDown: (() -> Void)? = nil,
        onOpenDetail: @escaping () -> Void,
        onToggle: @escaping (Bool) -> Void,
        onToggleCancel: @escaping () -> Void,
        onDelete: @escaping () async -> Void
    ) {
        self.subtask = subtask
        self.isRecurring = isRecurring
        self.canMoveUp = canMoveUp
        self.canMoveDown = canMoveDown
        self.onMoveUp = onMoveUp
        self.onMoveDown = onMoveDown
        self.onOpenDetail = onOpenDetail
        self.onToggle = onToggle
        self.onToggleCancel = onToggleCancel
        self.onDelete = onDelete
    }

    public var body: some View {
        HStack(spacing: 10) {
            Button(action: {
                #if canImport(UIKit)
                UIImpactFeedbackGenerator(style: .light).impactOccurred()
                #endif
                if subtask.isCancelled {
                    onToggle(true)
                } else {
                    onToggle(!subtask.isCompleted)
                }
            }) {
                Image(systemName: subtask.isCompleted ? "checkmark.square.fill" : (subtask.isCancelled ? "slash.circle.fill" : "square"))
                    .font(.system(size: 16))
                    .foregroundColor(subtask.isCompleted ? AppColors.statusDone : (subtask.isCancelled ? .orange : .secondary))
            }
            .buttonStyle(.plain)

            Button(action: onOpenDetail) {
                HStack(spacing: 8) {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(subtask.title)
                            .font(.system(size: 13.5, weight: .medium))
                            .strikethrough(subtask.isCompleted || subtask.isCancelled)
                            .foregroundColor((subtask.isCompleted || subtask.isCancelled) ? .secondary : .primary)
                            .multilineTextAlignment(.leading)
                            .lineLimit(2)

                        badgesRow
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)

                    Image(systemName: "chevron.right")
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundColor(Color.secondary.opacity(0.55))
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)

            Menu {
                Button(action: onOpenDetail) {
                    Label(L10n.Tasks.subtaskDetailTitle, systemImage: "doc.text.magnifyingglass")
                }

                if canMoveUp, let moveUp = onMoveUp {
                    Button(action: moveUp) {
                        Label(L10n.Tasks.moveUp, systemImage: "arrow.up")
                    }
                }

                if canMoveDown, let moveDown = onMoveDown {
                    Button(action: moveDown) {
                        Label(L10n.Tasks.moveDown, systemImage: "arrow.down")
                    }
                }

                if subtask.isCancelled || subtask.isSkippable {
                    Button {
                        onToggleCancel()
                    } label: {
                        Label(
                            subtask.isCancelled ? L10n.Tasks.unskipSubtask : L10n.Tasks.skipSubtask,
                            systemImage: subtask.isCancelled ? "arrow.uturn.backward" : "slash.circle"
                        )
                    }
                }

                Divider()

                Button(role: .destructive) {
                    showDeleteConfirm = true
                } label: {
                    Label(L10n.General.delete, systemImage: "trash")
                }
            } label: {
                Image(systemName: "ellipsis")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundColor(Color.secondary.opacity(0.7))
                    .frame(width: 24, height: 24)
            }
            .buttonStyle(.plain)
        }
        .padding(11)
        .background(Color(.secondarySystemGroupedBackground))
        .clipShape(RoundedRectangle(cornerRadius: 10))
        .overlay(
            RoundedRectangle(cornerRadius: 10)
                .stroke(Color.secondary.opacity(0.12), lineWidth: 1)
        )
        .confirmationDialog(L10n.Tasks.deleteSubtaskConfirm, isPresented: $showDeleteConfirm, titleVisibility: .visible) {
            Button(L10n.General.delete, role: .destructive) {
                Task {
                    await onDelete()
                }
            }
            Button(L10n.General.cancel, role: .cancel) {}
        }
    }

    @ViewBuilder
    private var badgesRow: some View {
        let hasDesc = (subtask.description != nil && !subtask.description!.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
        let hasDue = !isRecurring && (subtask.dueDate != nil && !subtask.dueDate!.isEmpty)
        if !subtask.isSkippable || subtask.isCancelled || hasDesc || hasDue {
            HStack(spacing: 6) {
                if !subtask.isSkippable {
                    HStack(spacing: 3) {
                        Image(systemName: "lock.fill")
                            .font(.system(size: 8))
                        Text(L10n.Tasks.subtaskMandatory)
                            .font(.system(size: 10, weight: .semibold))
                    }
                    .padding(.horizontal, 5)
                    .padding(.vertical, 2)
                    .background(AppColors.priorityUrgent.opacity(0.12))
                    .foregroundColor(AppColors.priorityUrgent)
                    .clipShape(RoundedRectangle(cornerRadius: 4))
                }

                if subtask.isCancelled {
                    HStack(spacing: 3) {
                        Image(systemName: "slash.circle")
                            .font(.system(size: 8))
                        Text(L10n.Tasks.subtaskSkipped)
                            .font(.system(size: 10, weight: .semibold))
                    }
                    .padding(.horizontal, 5)
                    .padding(.vertical, 2)
                    .background(AppColors.priorityHigh.opacity(0.12))
                    .foregroundColor(AppColors.priorityHigh)
                    .clipShape(RoundedRectangle(cornerRadius: 4))
                }

                if hasDesc {
                    HStack(spacing: 3) {
                        Image(systemName: "doc.text")
                            .font(.system(size: 8))
                        Text(L10n.Tasks.subtaskAddDetails)
                            .font(.system(size: 10, weight: .medium))
                    }
                    .padding(.horizontal, 5)
                    .padding(.vertical, 2)
                    .background(AppColors.primary.opacity(0.1))
                    .foregroundColor(AppColors.primary)
                    .clipShape(RoundedRectangle(cornerRadius: 4))
                }

                if !isRecurring, let due = subtask.dueDate, !due.isEmpty {
                    HStack(spacing: 3) {
                        Image(systemName: "calendar")
                            .font(.system(size: 8))
                        Text(DateTimeHelper.formatFullDateTime(due))
                            .font(.system(size: 10, weight: .medium))
                    }
                    .padding(.horizontal, 6)
                    .padding(.vertical, 2)
                    .background(AppColors.indigo.opacity(0.12))
                    .foregroundColor(AppColors.indigo)
                    .clipShape(Capsule())
                }
            }
        }
    }
}

// MARK: - Add Subtask Section View (With expandable Details & Due Date)
public struct AddSubtaskSectionView: View {
    let taskId: Int64
    let parentDueDate: String?
    var isRecurring: Bool = false
    let viewModel: TaskViewModel

    public init(
        taskId: Int64,
        parentDueDate: String? = nil,
        isRecurring: Bool = false,
        viewModel: TaskViewModel
    ) {
        self.taskId = taskId
        self.parentDueDate = parentDueDate
        self.isRecurring = isRecurring
        self.viewModel = viewModel
    }

    @State private var newSubtaskTitle: String = ""
    @State private var newSubtaskDescription: String = ""
    @State private var hasDueDate: Bool = false
    @State private var newSubtaskDueDate: Date = Date().addingTimeInterval(3600 * 4)
    @State private var newSubtaskSkippable: Bool = true
    @State private var isShowingDetails: Bool = false
    @State private var isAdding: Bool = false
    @State private var errorMessage: String? = nil

    private var parentParsedDueDate: Date? {
        guard let parent = parentDueDate, !parent.isEmpty else { return nil }
        return DateTimeHelper.parseISO8601(parent)
    }

    private var isExceedingParentDueDate: Bool {
        guard !isRecurring, hasDueDate, let parent = parentParsedDueDate else { return false }
        return newSubtaskDueDate > parent
    }

    private var canSubmit: Bool {
        let trimmed = newSubtaskTitle.trimmingCharacters(in: .whitespacesAndNewlines)
        return !trimmed.isEmpty && !isExceedingParentDueDate && !isAdding
    }

    private func handleSubmit() {
        let trimmedTitle = newSubtaskTitle.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedTitle.isEmpty else { return }
        if isExceedingParentDueDate {
            errorMessage = L10n.Tasks.subtaskDueDateExceeds
            return
        }

        let trimmedDesc = newSubtaskDescription.trimmingCharacters(in: .whitespacesAndNewlines)
        let descParam = trimmedDesc.isEmpty ? nil : trimmedDesc
        let dueParam = (!isRecurring && hasDueDate) ? DateTimeHelper.toISOString(newSubtaskDueDate) : nil

        isAdding = true
        errorMessage = nil

        Task {
            let success = await viewModel.addSubtask(
                taskId: taskId,
                title: trimmedTitle,
                description: descParam,
                dueDate: dueParam,
                isSkippable: newSubtaskSkippable
            )
            await MainActor.run {
                isAdding = false
                if success {
                    newSubtaskTitle = ""
                    newSubtaskDescription = ""
                    hasDueDate = false
                    newSubtaskSkippable = true
                    isShowingDetails = false
                } else {
                    errorMessage = viewModel.errorMessage ?? L10n.Tasks.addSubtaskFailed
                }
            }
        }
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            mainInputRow
            if isShowingDetails {
                detailsSection
            }
            if let err = errorMessage {
                Text(err)
                    .font(.system(size: 11))
                    .foregroundColor(AppColors.priorityUrgent)
            }
        }
    }

    @ViewBuilder
    private var mainInputRow: some View {
        HStack(spacing: 8) {
            TextField(L10n.Tasks.addSubtaskPlaceholder, text: $newSubtaskTitle)
                .font(.system(size: 13))
                .textFieldStyle(.plain)
                .padding(9)
                .background(Color(.secondarySystemGroupedBackground))
                .clipShape(RoundedRectangle(cornerRadius: 8))
                .overlay(
                    RoundedRectangle(cornerRadius: 8)
                        .stroke(Color.secondary.opacity(0.15), lineWidth: 1)
                )
                .onSubmit {
                    if canSubmit {
                        handleSubmit()
                    }
                }

            Button(action: {
                withAnimation(.easeInOut(duration: 0.2)) {
                    isShowingDetails.toggle()
                }
            }) {
                Image(systemName: "slider.horizontal.3")
                    .font(.system(size: 14))
                    .foregroundColor(isShowingDetails ? AppColors.primary : .secondary)
                    .frame(width: 34, height: 34)
                    .background(isShowingDetails ? AppColors.primary.opacity(0.12) : Color(.secondarySystemGroupedBackground))
                    .clipShape(RoundedRectangle(cornerRadius: 8))
                    .overlay(
                        RoundedRectangle(cornerRadius: 8)
                            .stroke(isShowingDetails ? AppColors.primary.opacity(0.3) : Color.secondary.opacity(0.15), lineWidth: 1)
                    )
            }
            .buttonStyle(.plain)

            Button(action: handleSubmit) {
                if isAdding {
                    ProgressView()
                        .scaleEffect(0.8)
                        .frame(width: 34, height: 34)
                } else {
                    Image(systemName: "plus.circle.fill")
                        .font(.system(size: 26))
                        .foregroundColor(canSubmit ? AppColors.primary : Color.secondary.opacity(0.3))
                        .frame(width: 34, height: 34)
                }
            }
            .buttonStyle(.plain)
            .disabled(!canSubmit)
        }
    }

    @ViewBuilder
    private var detailsSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            TextField(L10n.Tasks.subtaskDescriptionPlaceholder, text: $newSubtaskDescription, axis: .vertical)
                .font(.system(size: 12))
                .lineLimit(2...3)
                .textFieldStyle(.plain)
                .padding(8)
                .background(Color(.secondarySystemGroupedBackground))
                .clipShape(RoundedRectangle(cornerRadius: 6))
                .overlay(
                    RoundedRectangle(cornerRadius: 6)
                        .stroke(Color.secondary.opacity(0.15), lineWidth: 1)
                )

            Toggle(isOn: $newSubtaskSkippable) {
                Label(L10n.Tasks.subtaskSkippable, systemImage: newSubtaskSkippable ? "checkmark.circle" : "lock.fill")
                    .font(.system(size: 12, weight: .medium))
            }
            .tint(AppColors.primary)

            if !isRecurring {
                Toggle(isOn: $hasDueDate.animation()) {
                    Label(L10n.Tasks.subtaskDueDate, systemImage: "calendar")
                        .font(.system(size: 12, weight: .medium))
                }
                .tint(AppColors.primary)

                if hasDueDate {
                    DatePicker(
                        "",
                        selection: $newSubtaskDueDate,
                        displayedComponents: [.date, .hourAndMinute]
                    )
                    .datePickerStyle(.compact)
                    .labelsHidden()

                    if isExceedingParentDueDate {
                        HStack(spacing: 4) {
                            Image(systemName: "exclamationmark.triangle.fill")
                                .font(.system(size: 10))
                            Text(L10n.Tasks.subtaskDueDateExceeds)
                                .font(.system(size: 10))
                        }
                        .foregroundColor(AppColors.priorityUrgent)
                    }
                }
            }
        }
        .padding(10)
        .background(Color(.secondarySystemGroupedBackground).opacity(0.6))
        .clipShape(RoundedRectangle(cornerRadius: 8))
        .overlay(
            RoundedRectangle(cornerRadius: 8)
                .stroke(Color.secondary.opacity(0.1), lineWidth: 1)
        )
    }
}

// MARK: - Native Drag-and-Drop Subtask Reorder Sheet (.onMove)
struct SubtaskReorderSheet: View {
    @Environment(\.dismiss) private var dismiss
    let taskId: Int64
    @Bindable var viewModel: TaskViewModel

    @State private var items: [Subtask]
    @State private var isSaving: Bool = false

    init(taskId: Int64, subtasks: [Subtask], viewModel: TaskViewModel) {
        self.taskId = taskId
        self.viewModel = viewModel
        self._items = State(initialValue: subtasks)
    }

    var body: some View {
        NavigationStack {
            List {
                Section(footer: Text(L10n.Tasks.reorderHint)) {
                    ForEach(Array(items.enumerated()), id: \.element.id) { idx, st in
                        HStack(spacing: 10) {
                            Text("\(idx + 1)")
                                .font(.system(size: 11, weight: .bold, design: .monospaced))
                                .foregroundColor(AppColors.primary)
                                .frame(width: 22, height: 22)
                                .background(AppColors.primary.opacity(0.12))
                                .clipShape(Circle())

                            VStack(alignment: .leading, spacing: 2) {
                                Text(st.title)
                                    .font(.system(size: 14, weight: .medium))
                                    .strikethrough(st.isCompleted || st.isCancelled)
                                    .foregroundColor((st.isCompleted || st.isCancelled) ? .secondary : .primary)
                                    .lineLimit(2)

                                if !st.isSkippable {
                                    Text(L10n.Tasks.subtaskMandatory)
                                        .font(.system(size: 10, weight: .semibold))
                                        .foregroundColor(AppColors.priorityUrgent)
                                }
                            }
                            Spacer()
                        }
                        .padding(.vertical, 2)
                    }
                    .onMove { indices, newOffset in
                        items.move(fromOffsets: indices, toOffset: newOffset)
                    }
                }
            }
            .environment(\.editMode, .constant(.active))
            .navigationTitle(L10n.Tasks.reorderSubtasksTitle)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(L10n.General.cancel) { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button(action: handleSave) {
                        if isSaving {
                            ProgressView().scaleEffect(0.8)
                        } else {
                            Text(L10n.General.save)
                                .fontWeight(.semibold)
                        }
                    }
                    .disabled(isSaving)
                }
            }
        }
    }

    private func handleSave() {
        isSaving = true
        let orderedIds = items.map { $0.id }
        Task {
            let ok = await viewModel.reorderSubtasks(taskId: taskId, subtaskIds: orderedIds)
            await MainActor.run {
                isSaving = false
                if ok {
                    dismiss()
                }
            }
        }
    }
}


