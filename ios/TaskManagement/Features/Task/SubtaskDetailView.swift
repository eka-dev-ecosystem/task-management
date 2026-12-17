import SwiftUI

#if canImport(UIKit)
import UIKit
#endif

// MARK: - Dedicated Subtask Detail View (Push Drill-Down + Prev/Next + Flex Markdown)

public struct SubtaskDetailView: View {
    let taskId: Int64
    @Bindable var viewModel: TaskViewModel
    @Environment(\.dismiss) private var dismiss

    @State private var currentSubtaskId: Int64
    @State private var isEditing: Bool = false
    @State private var editTitle: String = ""
    @State private var editDescription: String = ""
    @State private var hasDueDate: Bool = false
    @State private var editDueDate: Date = Date().addingTimeInterval(3600 * 4)
    @State private var editIsSkippable: Bool = true
    @State private var isSaving: Bool = false
    @State private var validationError: String? = nil
    @State private var showDeleteConfirm: Bool = false

    public init(taskId: Int64, subtaskId: Int64, viewModel: TaskViewModel) {
        self.taskId = taskId
        self._currentSubtaskId = State(initialValue: subtaskId)
        self.viewModel = viewModel
    }

    private var currentTask: TaskItem? {
        viewModel.tasks.first(where: { $0.id == taskId })
    }

    private var subtasks: [Subtask] {
        currentTask?.subtasks ?? []
    }

    private var currentIndex: Int? {
        subtasks.firstIndex(where: { $0.id == currentSubtaskId })
    }

    private var subtask: Subtask? {
        guard let idx = currentIndex else { return nil }
        return subtasks[idx]
    }

    private var isRecurring: Bool {
        currentTask?.isRecurring == true
    }

    private var parentParsedDueDate: Date? {
        guard let parent = currentTask?.dueDate, !parent.isEmpty else { return nil }
        return DateTimeHelper.parseISO8601(parent)
    }

    private var isExceedingParentDueDate: Bool {
        guard !isRecurring, hasDueDate, let parent = parentParsedDueDate else { return false }
        return editDueDate > parent
    }

    private var canSave: Bool {
        !editTitle.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && !isExceedingParentDueDate && !isSaving
    }

    public var body: some View {
        Group {
            if let st = subtask, let idx = currentIndex {
                VStack(spacing: 0) {
                    if isEditing {
                        editContentView(subtask: st)
                    } else {
                        readContentView(subtask: st)
                    }

                    // Bottom Prev / Next Stepper Bar
                    if !isEditing && subtasks.count > 1 {
                        stepperFooterBar(currentIndex: idx)
                    }
                }
                .background(Color(.systemGroupedBackground))
                .navigationTitle(L10n.Tasks.subtaskPosition(current: idx + 1, total: subtasks.count))
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .navigationBarTrailing) {
                        if isEditing {
                            HStack(spacing: 12) {
                                Button(L10n.General.cancel) {
                                    isEditing = false
                                    validationError = nil
                                }
                                .font(.system(size: 14, weight: .medium))

                                Button(action: { handleSave(subtask: st) }) {
                                    if isSaving {
                                        ProgressView().scaleEffect(0.8)
                                    } else {
                                        Text(L10n.General.save)
                                            .font(.system(size: 14, weight: .bold))
                                    }
                                }
                                .disabled(!canSave)
                            }
                        } else {
                            HStack(spacing: 14) {
                                Button(action: { enterEditMode(subtask: st) }) {
                                    HStack(spacing: 4) {
                                        Image(systemName: "pencil")
                                        Text(L10n.Tasks.edit)
                                    }
                                    .font(.system(size: 14, weight: .semibold))
                                    .foregroundColor(AppColors.primary)
                                }

                                Button(role: .destructive, action: { showDeleteConfirm = true }) {
                                    Image(systemName: "trash")
                                        .font(.system(size: 14, weight: .semibold))
                                        .foregroundColor(AppColors.priorityUrgent)
                                }
                            }
                        }
                    }
                }
                .confirmationDialog(L10n.Tasks.deleteSubtaskConfirm, isPresented: $showDeleteConfirm, titleVisibility: .visible) {
                    Button(L10n.General.delete, role: .destructive) {
                        Task {
                            let success = await viewModel.deleteSubtask(taskId: taskId, subtaskId: st.id)
                            if success {
                                dismiss()
                            }
                        }
                    }
                    Button(L10n.General.cancel, role: .cancel) {}
                }
            } else {
                ContentUnavailableView(
                    L10n.Tasks.subtaskDetailTitle,
                    systemImage: "checklist"
                )
            }
        }
    }

    // MARK: - Read Mode
    @ViewBuilder
    private func readContentView(subtask: Subtask) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                // Parent Task Breadcrumb Pill
                if let taskTitle = currentTask?.title {
                    HStack(spacing: 6) {
                        Image(systemName: "checklist")
                            .font(.system(size: 11, weight: .semibold))
                        Text(taskTitle)
                            .font(.system(size: 12, weight: .medium))
                            .lineLimit(1)
                    }
                    .foregroundColor(.secondary)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                    .background(Color(.secondarySystemGroupedBackground))
                    .clipShape(Capsule())
                }

                // Title & Status Card
                VStack(alignment: .leading, spacing: 12) {
                    Text(subtask.title)
                        .font(.system(size: 18, weight: .bold))
                        .strikethrough(subtask.isCompleted || subtask.isCancelled)
                        .foregroundColor((subtask.isCompleted || subtask.isCancelled) ? .secondary : .primary)

                    // Badges Row
                    HStack(spacing: 8) {
                        if !subtask.isSkippable {
                            HStack(spacing: 4) {
                                Image(systemName: "lock.fill")
                                    .font(.system(size: 9))
                                Text(L10n.Tasks.subtaskMandatory)
                                    .font(.system(size: 11, weight: .semibold))
                            }
                            .padding(.horizontal, 8)
                            .padding(.vertical, 4)
                            .background(AppColors.priorityUrgent.opacity(0.12))
                            .foregroundColor(AppColors.priorityUrgent)
                            .clipShape(Capsule())
                        }

                        if subtask.isCancelled {
                            HStack(spacing: 4) {
                                Image(systemName: "slash.circle")
                                    .font(.system(size: 9))
                                Text(L10n.Tasks.subtaskSkipped)
                                    .font(.system(size: 11, weight: .semibold))
                            }
                            .padding(.horizontal, 8)
                            .padding(.vertical, 4)
                            .background(AppColors.priorityHigh.opacity(0.12))
                            .foregroundColor(AppColors.priorityHigh)
                            .clipShape(Capsule())
                        }

                        if !isRecurring, let due = subtask.dueDate, !due.isEmpty {
                            HStack(spacing: 4) {
                                Image(systemName: "calendar")
                                    .font(.system(size: 9))
                                Text(DateTimeHelper.formatFullDateTime(due))
                                    .font(.system(size: 11, weight: .semibold))
                            }
                            .padding(.horizontal, 8)
                            .padding(.vertical, 4)
                            .background(AppColors.indigo.opacity(0.12))
                            .foregroundColor(AppColors.indigo)
                            .clipShape(Capsule())
                        }
                    }

                    Divider()

                    // Quick Action Buttons (Complete / Skip)
                    HStack(spacing: 10) {
                        Button(action: {
                            #if canImport(UIKit)
                            UIImpactFeedbackGenerator(style: .light).impactOccurred()
                            #endif
                            let nextCompleted = subtask.isCancelled ? true : !subtask.isCompleted
                            viewModel.toggleSubtask(taskId: taskId, subtaskId: subtask.id, currentCompleted: !nextCompleted)
                        }) {
                            HStack(spacing: 6) {
                                Image(systemName: subtask.isCompleted ? "checkmark.circle.fill" : "circle")
                                    .font(.system(size: 14, weight: .semibold))
                                Text(subtask.isCompleted ? L10n.Tasks.statusDone : L10n.Tasks.markDone)
                                    .font(.system(size: 13, weight: .semibold))
                            }
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 10)
                            .background(subtask.isCompleted ? AppColors.statusDone.opacity(0.16) : AppColors.primary.opacity(0.12))
                            .foregroundColor(subtask.isCompleted ? AppColors.statusDone : AppColors.primary)
                            .clipShape(RoundedRectangle(cornerRadius: 10))
                        }
                        .buttonStyle(.plain)

                        if subtask.isCancelled || subtask.isSkippable {
                            Button(action: {
                                viewModel.toggleSubtaskCancelled(taskId: taskId, subtaskId: subtask.id, currentCancelled: subtask.isCancelled)
                            }) {
                                HStack(spacing: 6) {
                                    Image(systemName: subtask.isCancelled ? "arrow.uturn.backward" : "slash.circle")
                                        .font(.system(size: 13, weight: .semibold))
                                    Text(subtask.isCancelled ? L10n.Tasks.unskipSubtask : L10n.Tasks.skipSubtask)
                                        .font(.system(size: 13, weight: .semibold))
                                }
                                .padding(.horizontal, 14)
                                .padding(.vertical, 10)
                                .background((subtask.isCancelled ? AppColors.primary : AppColors.priorityHigh).opacity(0.12))
                                .foregroundColor(subtask.isCancelled ? AppColors.primary : AppColors.priorityHigh)
                                .clipShape(RoundedRectangle(cornerRadius: 10))
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
                .padding(16)
                .background(Color(.secondarySystemGroupedBackground))
                .clipShape(RoundedRectangle(cornerRadius: 14))

                // Description / Notes Section (Flex Markdown Reader)
                VStack(alignment: .leading, spacing: 10) {
                    HStack {
                        Text(L10n.Tasks.subtaskDetails.uppercased())
                            .font(.system(size: 11, weight: .bold))
                            .foregroundColor(.secondary)
                        Spacer()
                        Button(action: { enterEditMode(subtask: subtask) }) {
                            HStack(spacing: 4) {
                                Image(systemName: "pencil")
                                    .font(.system(size: 11))
                                Text(L10n.Tasks.edit)
                                    .font(.system(size: 12, weight: .semibold))
                            }
                            .foregroundColor(AppColors.primary)
                        }
                        .buttonStyle(.plain)
                    }

                    if let desc = subtask.description, !desc.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                        FlexMarkdownView(content: desc)
                            .padding(14)
                            .background(Color(.secondarySystemGroupedBackground))
                            .clipShape(RoundedRectangle(cornerRadius: 14))
                    } else {
                        Button(action: { enterEditMode(subtask: subtask) }) {
                            HStack(spacing: 8) {
                                Image(systemName: "plus.circle")
                                    .foregroundColor(AppColors.primary)
                                Text(L10n.Tasks.noSubtaskNotes)
                                    .font(.system(size: 13))
                                    .foregroundColor(.secondary)
                                    .multilineTextAlignment(.leading)
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(14)
                            .background(Color(.secondarySystemGroupedBackground))
                            .clipShape(RoundedRectangle(cornerRadius: 14))
                            .overlay(
                                RoundedRectangle(cornerRadius: 14)
                                    .strokeBorder(style: StrokeStyle(lineWidth: 1, dash: [5]))
                                    .foregroundColor(Color.secondary.opacity(0.3))
                            )
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
            .padding(16)
        }
    }

    // MARK: - Edit Mode
    @ViewBuilder
    private func editContentView(subtask: Subtask) -> some View {
        Form {
            if let err = validationError {
                Section {
                    HStack(spacing: 8) {
                        Image(systemName: "exclamationmark.triangle.fill")
                            .foregroundColor(AppColors.priorityUrgent)
                        Text(err)
                            .font(.system(size: 13))
                            .foregroundColor(AppColors.priorityUrgent)
                    }
                }
            }

            Section(header: Text(L10n.Tasks.subtaskTitlePlaceholder)) {
                TextField(L10n.Tasks.subtaskTitlePlaceholder, text: $editTitle, axis: .vertical)
                    .font(.system(size: 15, weight: .medium))
                    .lineLimit(1...3)
            }

            Section(header: Text(L10n.Tasks.subtaskDetails)) {
                FlexMarkdownEditor(
                    text: $editDescription,
                    placeholder: L10n.Tasks.subtaskDescriptionPlaceholder,
                    minHeight: 180
                )
                .padding(.vertical, 4)
            }

            Section {
                Toggle(isOn: $editIsSkippable) {
                    Label(L10n.Tasks.subtaskSkippable, systemImage: editIsSkippable ? "checkmark.circle" : "lock.fill")
                        .font(.system(size: 14, weight: .medium))
                }
                .tint(AppColors.primary)
                .disabled(subtask.isCancelled)
                .opacity(subtask.isCancelled ? 0.5 : 1.0)

                if !isRecurring {
                    Toggle(isOn: $hasDueDate.animation()) {
                        Label(L10n.Tasks.subtaskDueDate, systemImage: "calendar")
                            .font(.system(size: 14, weight: .medium))
                    }
                    .tint(AppColors.primary)

                    if hasDueDate {
                        DatePicker(
                            L10n.Tasks.dateTime,
                            selection: $editDueDate,
                            displayedComponents: [.date, .hourAndMinute]
                        )
                        .datePickerStyle(.compact)

                        if isExceedingParentDueDate {
                            HStack(spacing: 6) {
                                Image(systemName: "exclamationmark.triangle.fill")
                                    .font(.system(size: 11))
                                Text(L10n.Tasks.subtaskDueDateExceeds)
                                    .font(.system(size: 12))
                            }
                            .foregroundColor(AppColors.priorityUrgent)
                        }
                    }
                }
            }
        }
    }

    // MARK: - Stepper Footer Bar
    @ViewBuilder
    private func stepperFooterBar(currentIndex: Int) -> some View {
        let hasPrev = currentIndex > 0
        let hasNext = currentIndex < subtasks.count - 1

        HStack(spacing: 12) {
            Button(action: {
                if hasPrev {
                    withAnimation(.easeInOut(duration: 0.15)) {
                        currentSubtaskId = subtasks[currentIndex - 1].id
                    }
                }
            }) {
                HStack(spacing: 6) {
                    Image(systemName: "chevron.left")
                        .font(.system(size: 12, weight: .bold))
                    Text(L10n.Tasks.prevSubtask)
                        .font(.system(size: 13, weight: .semibold))
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, 10)
                .background(Color(.secondarySystemGroupedBackground))
                .foregroundColor(hasPrev ? .primary : .secondary.opacity(0.4))
                .clipShape(RoundedRectangle(cornerRadius: 10))
            }
            .buttonStyle(.plain)
            .disabled(!hasPrev)

            Button(action: {
                if hasNext {
                    withAnimation(.easeInOut(duration: 0.15)) {
                        currentSubtaskId = subtasks[currentIndex + 1].id
                    }
                }
            }) {
                HStack(spacing: 6) {
                    Text(L10n.Tasks.nextSubtask)
                        .font(.system(size: 13, weight: .semibold))
                    Image(systemName: "chevron.right")
                        .font(.system(size: 12, weight: .bold))
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, 10)
                .background(Color(.secondarySystemGroupedBackground))
                .foregroundColor(hasNext ? .primary : .secondary.opacity(0.4))
                .clipShape(RoundedRectangle(cornerRadius: 10))
            }
            .buttonStyle(.plain)
            .disabled(!hasNext)
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 10)
        .background(Color(.systemGroupedBackground))
        .overlay(Divider(), alignment: .top)
    }

    private func enterEditMode(subtask: Subtask) {
        editTitle = subtask.title
        editDescription = subtask.description ?? ""
        editIsSkippable = subtask.isSkippable
        if let dueStr = subtask.dueDate, let parsed = DateTimeHelper.parseISO8601(dueStr) {
            hasDueDate = true
            editDueDate = parsed
        } else {
            hasDueDate = false
            editDueDate = Date().addingTimeInterval(3600 * 4)
        }
        validationError = nil
        isEditing = true
    }

    private func handleSave(subtask: Subtask) {
        let trimmedTitle = editTitle.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedTitle.isEmpty else { return }
        if isExceedingParentDueDate {
            validationError = L10n.Tasks.subtaskDueDateExceeds
            return
        }

        let trimmedDesc = editDescription.trimmingCharacters(in: .whitespacesAndNewlines)
        let descParam: String? = trimmedDesc.isEmpty ? "" : trimmedDesc

        let dueParam: String?
        let clearDue: Bool
        if !isRecurring && hasDueDate {
            dueParam = DateTimeHelper.toISOString(editDueDate)
            clearDue = false
        } else {
            dueParam = nil
            clearDue = (subtask.dueDate != nil && !subtask.dueDate!.isEmpty)
        }

        isSaving = true
        validationError = nil

        Task {
            let success = await viewModel.updateSubtask(
                taskId: taskId,
                subtaskId: subtask.id,
                title: trimmedTitle,
                description: descParam,
                dueDate: dueParam,
                clearDueDate: clearDue,
                isSkippable: editIsSkippable
            )
            await MainActor.run {
                isSaving = false
                if success {
                    isEditing = false
                } else {
                    validationError = viewModel.errorMessage ?? L10n.Tasks.updateSubtaskFailed
                }
            }
        }
    }
}
