import Foundation

/// Type-safe compile-time localized string keys (mirrors web frontend schema)
public enum L10n {
    public enum Nav {
        public static var tasks: String { "nav.tasks".localized }
        public static var projects: String { "nav.projects".localized }
        public static var notes: String { "nav.notes".localized }
        public static var calendar: String { "nav.calendar".localized }
        public static var reminders: String { "nav.reminders".localized }
        public static var settings: String { "nav.settings".localized }
    }

    public enum Calendar {
        public static var title: String { "calendar.title".localized }
        public static var subtitle: String { "calendar.subtitle".localized }
        public static var today: String { "calendar.today".localized }
        public static var all: String { "calendar.all".localized }
        public static var tasks: String { "calendar.tasks".localized }
        public static var reminders: String { "calendar.reminders".localized }
        public static var activities: String { "calendar.activities".localized }
        public static var noItems: String { "calendar.noItems".localized }
        public static var noTasks: String { "calendar.noTasks".localized }
        public static var noReminders: String { "calendar.noReminders".localized }
        public static var noActivities: String { "calendar.noActivities".localized }
        public static var workLog: String { "calendar.workLog".localized }
        public static var tasksDue: String { "calendar.tasksDue".localized }
        public static var scheduledReminders: String { "calendar.scheduledReminders".localized }
        public static var graphqlPowered: String { "calendar.graphqlPowered".localized }
        public static var snooze: String { "calendar.snooze".localized }
        public static var snooze1h: String { "calendar.snooze1h".localized }
        public static var dismiss: String { "calendar.dismiss".localized }
    }

    public enum Auth {
        public static var title: String { "auth.title".localized }
        public static var subtitle: String { "auth.subtitle".localized }
        public static var syncTitle: String { "auth.sync.title".localized }
        public static var syncDesc: String { "auth.sync.desc".localized }
        public static var projectsTitle: String { "auth.projects.title".localized }
        public static var projectsDesc: String { "auth.projects.desc".localized }
        public static var remindersTitle: String { "auth.reminders.title".localized }
        public static var remindersDesc: String { "auth.reminders.desc".localized }
        public static var signInApple: String { "auth.signInApple".localized }
        public static var signInGoogle: String { "auth.signInGoogle".localized }
        public static var secure: String { "auth.secure".localized }
        public static var signOut: String { "auth.signOut".localized }
        public static var sessionExpired: String { "auth.error.sessionExpired".localized }
        public static var windowNotFound: String { "auth.error.windowNotFound".localized }
        public static var googleTokenFailed: String { "auth.error.googleTokenFailed".localized }
        public static var appleTokenFailed: String { "auth.error.appleTokenFailed".localized }
        public static var tabSignIn: String { "auth.tabSignIn".localized }
        public static var tabRegister: String { "auth.tabRegister".localized }
        public static var nameLabel: String { "auth.nameLabel".localized }
        public static var namePlaceholder: String { "auth.namePlaceholder".localized }
        public static var emailLabel: String { "auth.emailLabel".localized }
        public static var emailPlaceholder: String { "auth.emailPlaceholder".localized }
        public static var passwordLabel: String { "auth.passwordLabel".localized }
        public static var newPasswordLabel: String { "auth.newPasswordLabel".localized }
        public static var passwordPlaceholder: String { "auth.passwordPlaceholder".localized }
        public static var newPasswordPlaceholder: String { "auth.newPasswordPlaceholder".localized }
        public static var pinLabel: String { "auth.pinLabel".localized }
        public static var pinPlaceholder: String { "auth.pinPlaceholder".localized }
        public static var sendPin: String { "auth.sendPin".localized }
        public static func resendIn(seconds: Int) -> String { "auth.resendIn".localized(with: seconds) }
        public static func pinSentNotice(email: String) -> String { "auth.pinSentNotice".localized(with: email) }
        public static var forgotPassword: String { "auth.forgotPassword".localized }
        public static var backToSignIn: String { "auth.backToSignIn".localized }
        public static var submitSignIn: String { "auth.submitSignIn".localized }
        public static var submitRegister: String { "auth.submitRegister".localized }
        public static var submitReset: String { "auth.submitReset".localized }
        public static var resetSuccess: String { "auth.resetSuccess".localized }
        public static var orContinueWith: String { "auth.orContinueWith".localized }
        public static var validationEmail: String { "auth.validation.email".localized }
        public static var validationName: String { "auth.validation.name".localized }
        public static var validationPassword: String { "auth.validation.password".localized }
        public static var validationPin: String { "auth.validation.pin".localized }
        public static var passwordSecurityTitle: String { "auth.passwordSecurity.title".localized }
        public static var passwordSecurityDesc: String { "auth.passwordSecurity.desc".localized }
        public static var passwordStatusSet: String { "auth.passwordSecurity.statusSet".localized }
        public static var passwordStatusNotSet: String { "auth.passwordSecurity.statusNotSet".localized }
        public static var passwordManageBtn: String { "auth.passwordSecurity.manageBtn".localized }
        public static var passwordSetBtn: String { "auth.passwordSecurity.setBtn".localized }
    }

    public enum Tasks {
        public static var title: String { "tasks.title".localized }
        public static var newTask: String { "tasks.new".localized }
        public static var searchPlaceholder: String { "tasks.searchPlaceholder".localized }
        public static var allProjects: String { "tasks.allProjects".localized }
        public static var allStatuses: String { "tasks.allStatuses".localized }
        public static var allPriorities: String { "tasks.allPriorities".localized }
        public static var focusOnly: String { "tasks.focusOnly".localized }
        public static var resetFilters: String { "tasks.resetFilters".localized }
        public static var resetAllFilters: String { "tasks.resetAllFilters".localized }
        public static var emptyTitle: String { "tasks.emptyTitle".localized }
        public static var emptyDesc: String { "tasks.emptyDesc".localized }
        public static var noTasksFilterTitle: String { "tasks.noTasksFilterTitle".localized }
        public static var noTasksFilterDesc: String { "tasks.noTasksFilterDesc".localized }
        public static var createTask: String { "tasks.createTask".localized }
        public static var saveFailed: String { "tasks.saveFailed".localized }
        public static var noSubtasks: String { "tasks.noSubtasks".localized }
        public static var lastProgressNote: String { "tasks.lastProgressNote".localized }
        public static func subtasksCount(done: Int, total: Int) -> String {
            "tasks.subtasksCount".localized(with: done, total)
        }
        public static var detailTitle: String { "tasks.detailTitle".localized }
        public static var deleteTask: String { "tasks.deleteTask".localized }
        public static var deleteTaskConfirmTitle: String { "tasks.deleteTaskConfirmTitle".localized }
        public static var deleteTaskConfirmMessage: String { "tasks.deleteTaskConfirmMessage".localized }
        public static var edit: String { "tasks.edit".localized }
        public static var editTitle: String { "tasks.editTitle".localized }
        public static var createTitle: String { "tasks.createTitle".localized }
        public static var sectionInfo: String { "tasks.sectionInfo".localized }
        public static var fieldTitle: String { "tasks.fieldTitle".localized }
        public static var fieldDescription: String { "tasks.fieldDescription".localized }
        public static var sectionStatusPriority: String { "tasks.sectionStatusPriority".localized }
        public static var statusLabel: String { "tasks.statusLabel".localized }
        public static var priorityLabel: String { "tasks.priorityLabel".localized }
        public static var sectionProject: String { "tasks.sectionProject".localized }
        public static var selectProject: String { "tasks.selectProject".localized }
        public static var noProject: String { "tasks.noProject".localized }
        public static var sectionDueDate: String { "tasks.sectionDueDate".localized }
        public static var setDueDate: String { "tasks.setDueDate".localized }
        public static var dateTime: String { "tasks.dateTime".localized }
        public static var sectionFocus: String { "tasks.sectionFocus".localized }
        public static var focusToday: String { "tasks.focusToday".localized }
        public static func activeCount(count: Int) -> String { "tasks.activeCount".localized(with: count) }
        public static var sectionSubtasks: String { "tasks.sectionSubtasks".localized }
        public static var addSubtaskPlaceholder: String { "tasks.addSubtaskPlaceholder".localized }
        public static var subtaskDetails: String { "tasks.subtaskDetails".localized }
        public static var subtaskTitlePlaceholder: String { "tasks.subtaskTitlePlaceholder".localized }
        public static var subtaskDescriptionPlaceholder: String { "tasks.subtaskDescriptionPlaceholder".localized }
        public static var subtaskDueDate: String { "tasks.subtaskDueDate".localized }
        public static var subtaskDueDatePlaceholder: String { "tasks.subtaskDueDatePlaceholder".localized }
        public static var subtaskDueDateExceeds: String { "tasks.subtaskDueDateExceeds".localized }
        public static var subtaskAddDetails: String { "tasks.subtaskAddDetails".localized }
        public static var subtaskEditTitle: String { "tasks.subtaskEditTitle".localized }
        public static var deleteSubtaskConfirm: String { "tasks.deleteSubtaskConfirm".localized }
        public static var subtaskSkipped: String { "tasks.subtaskSkipped".localized }
        public static var skipSubtask: String { "tasks.skipSubtask".localized }
        public static var unskipSubtask: String { "tasks.unskipSubtask".localized }
        public static var subtaskSkippable: String { "tasks.subtaskSkippable".localized }
        public static var subtaskMandatory: String { "tasks.subtaskMandatory".localized }
        public static var subtaskDetailTitle: String { "tasks.subtaskDetailTitle".localized }
        public static func subtaskPosition(current: Int, total: Int) -> String {
            "tasks.subtaskPosition".localized(with: current, total)
        }
        public static var prevSubtask: String { "tasks.prevSubtask".localized }
        public static var nextSubtask: String { "tasks.nextSubtask".localized }
        public static var noSubtaskNotes: String { "tasks.noSubtaskNotes".localized }
        public static var addSubtaskNotes: String { "tasks.addSubtaskNotes".localized }
        public static var descriptionHeader: String { "tasks.descriptionHeader".localized }
        public static var showMore: String { "tasks.showMore".localized }
        public static var showLess: String { "tasks.showLess".localized }
        public static var reorderSubtasks: String { "tasks.reorderSubtasks".localized }
        public static var reorderSubtasksTitle: String { "tasks.reorderSubtasksTitle".localized }
        public static var reorderHint: String { "tasks.reorderHint".localized }
        public static var moveUp: String { "tasks.moveUp".localized }
        public static var moveDown: String { "tasks.moveDown".localized }
        public static var reorderDone: String { "tasks.reorderDone".localized }
        public static var sectionTags: String { "tasks.sectionTags".localized }
        public static var tagsPlaceholder: String { "tasks.tagsPlaceholder".localized }
        public static var statusHeader: String { "tasks.statusHeader".localized }
        public static var markDone: String { "tasks.markDone".localized }
        public static var markUndone: String { "tasks.markUndone".localized }
        public static var focusToggle: String { "tasks.focusToggle".localized }
        public static var unfocusToggle: String { "tasks.unfocusToggle".localized }
        public static var tabDetails: String { "tasks.tabDetails".localized }
        public static var tabComments: String { "tasks.tabComments".localized }
        public static var tabActivities: String { "tasks.tabActivities".localized }
        public static var commentsEmpty: String { "tasks.commentsEmpty".localized }
        public static var commentsEmptyFiltered: String { "tasks.commentsEmptyFiltered".localized }
        public static var commentPlaceholder: String { "tasks.commentPlaceholder".localized }
        public static var postComment: String { "tasks.postComment".localized }
        public static var linkSubtaskOptional: String { "tasks.linkSubtaskOptional".localized }
        public static var noSubtaskLink: String { "tasks.noSubtaskLink".localized }
        public static var filterAllComments: String { "tasks.filterAllComments".localized }
        public static var filterOpenComments: String { "tasks.filterOpenComments".localized }
        public static var filterResolvedComments: String { "tasks.filterResolvedComments".localized }
        public static var resolveComment: String { "tasks.resolveComment".localized }
        public static var reopenComment: String { "tasks.reopenComment".localized }
        public static var commentResolvedBadge: String { "tasks.commentResolvedBadge".localized }
        public static var deleteCommentConfirmTitle: String { "tasks.deleteCommentConfirmTitle".localized }
        public static var deleteCommentConfirmMessage: String { "tasks.deleteCommentConfirmMessage".localized }
        public static var postNotePlaceholder: String { "tasks.postNotePlaceholder".localized }
        public static var send: String { "tasks.send".localized }
        public static var loadingLogs: String { "tasks.loadingLogs".localized }
        public static var noLogsTitle: String { "tasks.noLogsTitle".localized }
        public static var noLogsDesc: String { "tasks.noLogsDesc".localized }
        public static var activityCreated: String { "tasks.activityCreated".localized }
        public static var activityUpdated: String { "tasks.activityUpdated".localized }
        public static var activityProgress: String { "tasks.activityProgress".localized }
        public static var activitySubtaskCreated: String { "tasks.activitySubtaskCreated".localized }
        public static var activitySubtaskUpdated: String { "tasks.activitySubtaskUpdated".localized }
        public static var activitySubtaskDeleted: String { "tasks.activitySubtaskDeleted".localized }
        public static var activityFocusChanged: String { "tasks.activityFocusChanged".localized }
        public static var activityDefault: String { "tasks.activityDefault".localized }
        public static var relativeJustNow: String { "tasks.relativeJustNow".localized }
        public static func relativeMinutesAgo(count: Int) -> String { "tasks.relativeMinutesAgo".localized(with: count) }
        public static func relativeHoursAgo(count: Int) -> String { "tasks.relativeHoursAgo".localized(with: count) }
        public static var sectionRecurrence: String { "tasks.sectionRecurrence".localized }
        public static var repeatAuto: String { "tasks.repeatAuto".localized }
        public static var repeatPattern: String { "tasks.repeatPattern".localized }
        public static var patternDaily: String { "tasks.patternDaily".localized }
        public static var patternWeekdays: String { "tasks.patternWeekdays".localized }
        public static var patternWeekly: String { "tasks.patternWeekly".localized }
        public static var patternMonthly: String { "tasks.patternMonthly".localized }
        public static func repeatInterval(interval: Int, unit: String) -> String {
            "tasks.repeatInterval".localized(with: interval, unit)
        }
        public static var unitDays: String { "tasks.unitDays".localized }
        public static var unitWeeks: String { "tasks.unitWeeks".localized }
        public static var unitMonths: String { "tasks.unitMonths".localized }
        public static var repeatBadge: String { "tasks.repeatBadge".localized }
        public static var instanceDate: String { "tasks.instanceDate".localized }
        public static var quickStatus: String { "tasks.quickStatus".localized }
        public static var advanceStatus: String { "tasks.advanceStatus".localized }
        public static var revertToInProgress: String { "tasks.revertToInProgress".localized }
        public static var startWorking: String { "tasks.startWorking".localized }
        public static var requestReview: String { "tasks.requestReview".localized }
        public static var markComplete: String { "tasks.markComplete".localized }
        public static var reopen: String { "tasks.reopen".localized }
        public static var statusBacklog: String { "tasks.statusBacklog".localized }
        public static var statusTodo: String { "tasks.statusTodo".localized }
        public static var statusInProgress: String { "tasks.statusInProgress".localized }
        public static var statusReview: String { "tasks.statusReview".localized }
        public static var statusDone: String { "tasks.statusDone".localized }
        public static var priorityLow: String { "tasks.priorityLow".localized }
        public static var priorityMedium: String { "tasks.priorityMedium".localized }
        public static var priorityHigh: String { "tasks.priorityHigh".localized }
        public static var priorityUrgent: String { "tasks.priorityUrgent".localized }
        public static var filterAll: String { "tasks.filterAll".localized }
        public static var focus: String { "tasks.focus".localized }
        public static func resetWithCount(count: Int) -> String { "tasks.resetWithCount".localized(with: count) }
        public static func checklistCount(done: Int, total: Int) -> String { "tasks.checklistCount".localized(with: done, total) }
        public static var logHistory: String { "tasks.logHistory".localized }
        public static func subtasksCountShort(count: Int) -> String { "tasks.subtasksCountShort".localized(with: count) }
        public static var updateSubtaskFailed: String { "tasks.updateSubtaskFailed".localized }
        public static var addSubtaskFailed: String { "tasks.addSubtaskFailed".localized }

        public static func localizedPriority(_ priority: String) -> String {
            switch priority.lowercased() {
            case "urgent": return priorityUrgent
            case "high": return priorityHigh
            case "medium": return priorityMedium
            case "low": return priorityLow
            default: return priority.capitalized
            }
        }

        public static func localizedStatus(_ status: String) -> String {
            switch status.lowercased() {
            case "backlog": return statusBacklog
            case "todo": return statusTodo
            case "in_progress": return statusInProgress
            case "review": return statusReview
            case "done": return statusDone
            default: return status.capitalized
            }
        }
        public static var tabAll: String { "tasks.tabAll".localized }
        public static var tabRecurring: String { "tasks.tabRecurring".localized }
        public static var recurringTitle: String { "tasks.recurringTitle".localized }
        public static var recurringSubtitle: String { "tasks.recurringSubtitle".localized }
        public static var recurringEmptyTitle: String { "tasks.recurringEmptyTitle".localized }
        public static var recurringEmptyDesc: String { "tasks.recurringEmptyDesc".localized }
        public static var recurringActive: String { "tasks.recurringActive".localized }
        public static var recurringPaused: String { "tasks.recurringPaused".localized }
        public static var recurringStatusAll: String { "tasks.recurringStatusAll".localized }
        public static func recurringDueTime(time: String) -> String { "tasks.recurringDueTime".localized(with: time) }
        public static var recurringDueTimeLabel: String { "tasks.recurringDueTimeLabel".localized }
        public static var setRecurringDueTime: String { "tasks.setRecurringDueTime".localized }
        public static var recurringDeleteConfirm: String { "tasks.recurringDeleteConfirm".localized }
        public static var recurringDeleteDesc: String { "tasks.recurringDeleteDesc".localized }
        public static var createRecurringTitle: String { "tasks.createRecurringTitle".localized }
        public static var editRecurringTitle: String { "tasks.editRecurringTitle".localized }
        public static var deleteRecurring: String { "tasks.deleteRecurring".localized }
    }

    public enum Markdown {
        public static var write: String { "markdown.write".localized }
        public static var preview: String { "markdown.preview".localized }
        public static var copy: String { "markdown.copy".localized }
        public static var copied: String { "markdown.copied".localized }
        public static var emptyPreview: String { "markdown.emptyPreview".localized }
        public static var formatHint: String { "markdown.formatHint".localized }
    }

    public enum Projects {
        public static var title: String { "projects.title".localized }
        public static var newProject: String { "projects.new".localized }
        public static var emptyTitle: String { "projects.emptyTitle".localized }
        public static var emptyDesc: String { "projects.emptyDesc".localized }
        public static var emptyGuidance: String { "projects.emptyGuidance".localized }
        public static var createFirst: String { "projects.createFirst".localized }
        public static var noMatchingProjects: String { "projects.noMatchingProjects".localized }
        public static func noProjectsMatchingDesc(query: String) -> String {
            "projects.noProjectsMatchingDesc".localized(with: query)
        }
        public static func deleteConfirmation(name: String) -> String {
            "projects.deleteConfirmation".localized(with: name)
        }
        public static var deleteWarningNotice: String { "projects.deleteWarningNotice".localized }
        public static var totalProjects: String { "projects.totalProjects".localized }
        public static var sectionInfo: String { "projects.sectionInfo".localized }
        public static var fieldName: String { "projects.fieldName".localized }
        public static var fieldDesc: String { "projects.fieldDesc".localized }
        public static var sectionColor: String { "projects.sectionColor".localized }
        public static var colorHint: String { "projects.colorHint".localized }
        public static var createTitle: String { "projects.createTitle".localized }
        public static var editTitle: String { "projects.editTitle".localized }
        public static var metricTotal: String { "projects.metricTotal".localized }
        public static var metricTotalSub: String { "projects.metricTotalSub".localized }
        public static var metricTasks: String { "projects.metricTasks".localized }
        public static func metricTasksActive(count: Int) -> String { "projects.metricTasksActive".localized(with: count) }
        public static var metricDone: String { "projects.metricDone".localized }
        public static var metricDoneSub: String { "projects.metricDoneSub".localized }
        public static var metricRate: String { "projects.metricRate".localized }
        public static var metricRateSub: String { "projects.metricRateSub".localized }
        public static var noTasksCategory: String { "projects.noTasksCategory".localized }
        public static var addTaskButton: String { "projects.addTaskButton".localized }
    }

    public enum Notes {
        public static var title: String { "notes.title".localized }
        public static var newNote: String { "notes.new".localized }
        public static var emptyTitle: String { "notes.emptyTitle".localized }
        public static var emptyDesc: String { "notes.emptyDesc".localized }
        public static var loading: String { "notes.loading".localized }
        public static var sectionInfo: String { "notes.sectionInfo".localized }
        public static var fieldTitle: String { "notes.fieldTitle".localized }
        public static var fieldType: String { "notes.fieldType".localized }
        public static var typeActionable: String { "notes.typeActionable".localized }
        public static var typeKnowledge: String { "notes.typeKnowledge".localized }
        public static var fieldContent: String { "notes.fieldContent".localized }
        public static var pinToTop: String { "notes.pinToTop".localized }
        public static var searchPlaceholder: String { "notes.searchPlaceholder".localized }
        public static var filterAll: String { "notes.filterAll".localized }
        public static var pin: String { "notes.pin".localized }
        public static var unpin: String { "notes.unpin".localized }
        public static var editNote: String { "notes.edit".localized }
        public static var deleteNote: String { "notes.delete".localized }
        public static var deleteConfirmTitle: String { "notes.deleteConfirmTitle".localized }
        public static var deleteConfirmMessage: String { "notes.deleteConfirmMessage".localized }
        public static var convertToTask: String { "notes.convertToTask".localized }
        public static var convertConfirmTitle: String { "notes.convertConfirmTitle".localized }
        public static var convertConfirmMessage: String { "notes.convertConfirmMessage".localized }
        public static var convertedSuccess: String { "notes.convertedSuccess".localized }
    }

    public enum Reminders {
        public static var title: String { "reminders.title".localized }
        public static var newReminder: String { "reminders.new".localized }
        public static var editReminder: String { "reminders.edit".localized }
        public static var editDesc: String { "reminders.editDesc".localized }
        public static var status: String { "reminders.status".localized }
        public static var statusPending: String { "reminders.statusPending".localized }
        public static var statusSent: String { "reminders.statusSent".localized }
        public static var statusDismissed: String { "reminders.statusDismissed".localized }
        public static var emptyTitle: String { "reminders.emptyTitle".localized }
        public static var emptyDesc: String { "reminders.emptyDesc".localized }
        public static var createFirst: String { "reminders.createFirst".localized }
        public static var add: String { "reminders.add".localized }
        public static var filterAll: String { "reminders.filter.all".localized }
        public static var filterPending: String { "reminders.filter.pending".localized }
        public static var filterSent: String { "reminders.filter.sent".localized }
        public static var filterDismissed: String { "reminders.filter.dismissed".localized }
        public static var fieldTitle: String { "reminders.field.title".localized }
        public static var fieldNotes: String { "reminders.field.notes".localized }
        public static var sectionInfo: String { "reminders.section.info".localized }
        public static var sectionSchedule: String { "reminders.section.schedule".localized }
        public static var sectionAssociation: String { "reminders.section.association".localized }
        public static var remindAt: String { "reminders.remindAt".localized }
        public static var presets: String { "reminders.presets".localized }
        public static var presetDeadlineSection: String { "reminders.presetDeadlineSection".localized }
        public static var presetAtDeadline: String { "reminders.presetAtDeadline".localized }
        public static var tomorrowMorning: String { "reminders.tomorrowMorning".localized }
        public static var taskNone: String { "reminders.taskNone".localized }
        public static var snooze: String { "reminders.snooze".localized }
        public static var done: String { "reminders.done".localized }
        public static func snoozed(count: Int) -> String {
            "reminders.snoozedCount".localized(with: count)
        }
        public static var selectTask: String { "reminders.selectTask".localized }
        public static var linkedTask: String { "reminders.linkedTask".localized }
        public static var searchTasksPlaceholder: String { "reminders.searchTasksPlaceholder".localized }
        public static var noTasksFound: String { "reminders.noTasksFound".localized }
        public static var unlinkTask: String { "reminders.unlinkTask".localized }
        public static var completedNotice: String { "reminders.completedNotice".localized }
        public static var liveAlert: String { "reminders.liveAlert".localized }
    }

    public enum Settings {
        public static var title: String { "settings.title".localized }
        public static var profileInfo: String { "settings.profileInfo".localized }
        public static var changeAvatar: String { "settings.changeAvatar".localized }
        public static var fullName: String { "settings.fullName".localized }
        public static var emailAddress: String { "settings.emailAddress".localized }
        public static var saveProfile: String { "settings.saveProfile".localized }
        public static var profileUpdated: String { "settings.profileUpdated".localized }
        public static var avatarUpdated: String { "settings.avatarUpdated".localized }
        public static var preferencesSaved: String { "settings.preferencesSaved".localized }
        public static func accountDisconnected(provider: String) -> String {
            "settings.accountDisconnected".localized(with: provider)
        }
        public static var appleConnected: String { "settings.appleConnected".localized }
        public static var deleteConfirmPrompt: String { "settings.deleteConfirmPrompt".localized }
        public static var deletePermanentNotice: String { "settings.deletePermanentNotice".localized }
        public static var linkedAccounts: String { "settings.linkedAccounts".localized }
        public static var connected: String { "settings.connected".localized }
        public static var disconnect: String { "settings.disconnect".localized }
        public static var connect: String { "settings.connect".localized }
        public static var notifications: String { "settings.notifications".localized }
        public static var timezone: String { "settings.timezone".localized }
        public static var threshold: String { "settings.threshold".localized }
        public static var thresholdHint: String { "settings.thresholdHint".localized }
        public static var emailNotifications: String { "settings.emailNotifications".localized }
        public static var emailNotificationsDesc: String { "settings.emailNotificationsDesc".localized }
        public static var savePreferences: String { "settings.savePreferences".localized }
        public static var appearance: String { "settings.appearance".localized }
        public static var themeMode: String { "settings.themeMode".localized }
        public static var themeSystem: String { "settings.theme.system".localized }
        public static var themeLight: String { "settings.theme.light".localized }
        public static var themeDark: String { "settings.theme.dark".localized }
        public static var language: String { "settings.language".localized }
        public static var appVersion: String { "settings.appVersion".localized }
        public static var dangerZone: String { "settings.dangerZone".localized }
        public static var deleteAccount: String { "settings.deleteAccount".localized }
        public static var deleteWarning: String { "settings.deleteWarning".localized }
        public static var mcpIntegration: String { "settings.mcpIntegration".localized }
        public static var mcpIntegrationDesc: String { "settings.mcpIntegrationDesc".localized }
        public static var signOut: String { "settings.signOut".localized }
        public static var signOutDialogTitle: String { "settings.signOutDialogTitle".localized }
        public static var signOutConfirmButton: String { "settings.signOutConfirmButton".localized }
        public static var signOutDialogMessage: String { "settings.signOutDialogMessage".localized }
        public static var disconnectDialogTitle: String { "settings.disconnectDialogTitle".localized }
        public static func disconnectConfirmButton(provider: String) -> String { "settings.disconnectConfirmButton".localized(with: provider) }
        public static func disconnectDialogMessage(provider: String) -> String { "settings.disconnectDialogMessage".localized(with: provider) }
        public static var linkedAccountsDesc: String { "settings.linkedAccountsDesc".localized }
        public static var notConnected: String { "settings.notConnected".localized }
        public static var notificationsDesc: String { "settings.notificationsDesc".localized }
        public static var threshold15m: String { "settings.threshold15m".localized }
        public static var threshold1h: String { "settings.threshold1h".localized }
        public static var threshold3h: String { "settings.threshold3h".localized }
        public static var threshold12h: String { "settings.threshold12h".localized }
        public static var threshold24h: String { "settings.threshold24h".localized }
        public static var threshold48h: String { "settings.threshold48h".localized }
        public static var deleteConfirmTitle: String { "settings.deleteConfirmTitle".localized }

        // Widget Settings
        public static var widgetSettings: String { "settings.widgetSettings".localized }
        public static var widgetSettingsDesc: String { "settings.widgetSettingsDesc".localized }
        public static var widgetRecurringSection: String { "settings.widgetRecurringSection".localized }
        public static var widgetRecurringSectionDesc: String { "settings.widgetRecurringSectionDesc".localized }
        public static var widgetCustomSection: String { "settings.widgetCustomSection".localized }
        public static var widgetCustomSectionDesc: String { "settings.widgetCustomSectionDesc".localized }
        public static func widgetSelectedCount(count: Int) -> String { "settings.widgetSelectedCount".localized(with: count) }
        public static var widgetSelectAll: String { "settings.widgetSelectAll".localized }
        public static var widgetDeselectAll: String { "settings.widgetDeselectAll".localized }
        public static var widgetSearchPlaceholder: String { "settings.widgetSearchPlaceholder".localized }
        public static var widgetEmptyTasks: String { "settings.widgetEmptyTasks".localized }
        public static var widgetEmptyDesc: String { "settings.widgetEmptyDesc".localized }
        public static var widgetTip: String { "settings.widgetTip".localized }
        public static var widgetAutoSelectAll: String { "settings.widgetAutoSelectAll".localized }
        public static var widgetAutoSelectAllDesc: String { "settings.widgetAutoSelectAllDesc".localized }
        public static var widgetAutoSelectBadge: String { "settings.widgetAutoSelectBadge".localized }
        public static var widgetManualBadge: String { "settings.widgetManualBadge".localized }
        public static var widgetAutoSelectHint: String { "settings.widgetAutoSelectHint".localized }

        // Alarm Ringtone Settings
        public static var alarmRingtone: String { "settings.alarmRingtone".localized }
        public static var alarmRingtoneDefaultSection: String { "settings.alarmRingtoneDefaultSection".localized }
        public static var alarmRingtoneDefaultDesc: String { "settings.alarmRingtoneDefaultDesc".localized }
        public static var alarmRingtoneCustomSection: String { "settings.alarmRingtoneCustomSection".localized }
        public static var alarmRingtoneImport: String { "settings.alarmRingtoneImport".localized }
        public static var alarmRingtoneImportDesc: String { "settings.alarmRingtoneImportDesc".localized }
        public static var alarmRingtoneCustomBadge: String { "settings.alarmRingtoneCustomBadge".localized }
        public static func alarmRingtoneImportError(message: String) -> String { "settings.alarmRingtoneImportError".localized(with: message) }
    }

    public enum Mcp {
        public static var title: String { "mcp.title".localized }
        public static var subtitle: String { "mcp.subtitle".localized }
        public static var endpoint: String { "mcp.endpoint".localized }
        public static var endpointCopied: String { "mcp.endpointCopied".localized }
        public static var tokensTitle: String { "mcp.tokensTitle".localized }
        public static var tokensSubtitle: String { "mcp.tokensSubtitle".localized }
        public static var generateToken: String { "mcp.generateToken".localized }
        public static var tokenNamePlaceholder: String { "mcp.tokenNamePlaceholder".localized }
        public static var tokenCreatedTitle: String { "mcp.tokenCreatedTitle".localized }
        public static var tokenCreatedWarning: String { "mcp.tokenCreatedWarning".localized }
        public static var copyToken: String { "mcp.copyToken".localized }
        public static var tokenCopied: String { "mcp.tokenCopied".localized }
        public static var revoke: String { "mcp.revoke".localized }
        public static var revokeConfirmTitle: String { "mcp.revokeConfirmTitle".localized }
        public static func revokeConfirmMessage(name: String) -> String {
            "mcp.revokeConfirmMessage".localized(with: name)
        }
        public static var noTokens: String { "mcp.noTokens".localized }
        public static func lastUsed(date: String) -> String {
            "mcp.lastUsed".localized(with: date)
        }
        public static var neverUsed: String { "mcp.neverUsed".localized }
        public static func createdOn(date: String) -> String {
            "mcp.createdOn".localized(with: date)
        }
        public static var configSnippets: String { "mcp.configSnippets".localized }
        public static var copyConfig: String { "mcp.copyConfig".localized }
        public static var configCopied: String { "mcp.configCopied".localized }
        public static var antigravityConfig: String { "mcp.antigravityConfig".localized }
        public static var cursorConfig: String { "mcp.cursorConfig".localized }
        public static var claudeConfig: String { "mcp.claudeConfig".localized }
    }

    public enum General {
        public static var create: String { "general.create".localized }
        public static var edit: String { "general.edit".localized }
        public static var save: String { "general.save".localized }
        public static var saving: String { "general.saving".localized }
        public static var cancel: String { "general.cancel".localized }
        public static var delete: String { "general.delete".localized }
        public static var close: String { "general.close".localized }
        public static var done: String { "general.done".localized }
        public static var back: String { "general.back".localized }
        public static var loading: String { "general.loading".localized }
        public static var retry: String { "general.retry".localized }
    }

    public enum Widgets {
        public static var allSubtasksDone: String { "widget.checklist.allSubtasksDone".localized }
        public static var focusToday: String { "widget.checklist.focusToday".localized }
        public static var noActiveSubtasks: String { "widget.checklist.noActiveSubtasks".localized }
        public static var interactiveTitle: String { "widget.checklist.interactiveTitle".localized }
        public static func completedCount(done: Int, total: Int) -> String {
            "widget.checklist.completedCount".localized(with: done, total)
        }
        public static var allDone: String { "widget.checklist.allDone".localized }
        public static func subtasksCount(count: Int) -> String {
            "widget.checklist.subtasksCount".localized(with: count)
        }
        public static func pageIndicator(page: Int, total: Int) -> String {
            "widget.checklist.page".localized(with: page, total)
        }
        public static func moreRemaining(count: Int) -> String {
            "widget.checklist.moreRemaining".localized(with: count)
        }

        public static var todaySummary: String { "widget.overview.todaySummary".localized }
        public static var doneBadge: String { "widget.overview.done".localized }
        public static var productivitySummary: String { "widget.overview.productivitySummary".localized }
        public static func tasksDone(completed: Int, total: Int) -> String {
            "widget.overview.tasksDone".localized(with: completed, total)
        }
        public static func tasksInFocus(count: Int) -> String {
            "widget.overview.tasksInFocus".localized(with: count)
        }
        public static var quoteAllDone: String { "widget.overview.quoteAllDone".localized }
        public static var quoteAlmost: String { "widget.overview.quoteAlmost".localized }
        public static var quoteSteady: String { "widget.overview.quoteSteady".localized }
        public static var quoteStart: String { "widget.overview.quoteStart".localized }
        public static var overviewConfigName: String { "widget.overview.configName".localized }
        public static var overviewConfigDesc: String { "widget.overview.configDesc".localized }

        public static var deadlineBadge: String { "widget.deadlines.badge".localized }
        public static var upcomingHeader: String { "widget.deadlines.approachingHeader".localized }
        public static func tasksCount(count: Int) -> String { "widget.deadlines.tasksCount".localized(with: count) }
        public static func activeTasksCount(count: Int) -> String { "widget.deadlines.activeTasksCount".localized(with: count) }
        public static var listTitle: String { "widget.deadlines.listTitle".localized }
        public static func todayAt(time: String) -> String { "widget.deadlines.todayAt".localized(with: time) }
        public static var tomorrow: String { "widget.deadlines.tomorrow".localized }
        public static var overdue: String { "widget.deadlines.overdue".localized }
        public static var noUrgent: String { "widget.deadlines.noUrgent".localized }
        public static var deadlinesTitleLarge: String { "widget.deadlines.titleLarge".localized }
        public static func upcomingTasksCount(count: Int) -> String { "widget.deadlines.upcomingTasksCount".localized(with: count) }
        public static var noUrgentTitle: String { "widget.deadlines.noUrgentTitle".localized }
        public static var noUrgentDesc: String { "widget.deadlines.noUrgentDesc".localized }
        public static var deadlinesConfigName: String { "widget.deadlines.configName".localized }
        public static var deadlinesConfigDesc: String { "widget.deadlines.configDesc".localized }

        // Recurring Widget Accessors
        public static var recurringBadge: String { "widget.recurring.badge".localized }
        public static var recurringTitle: String { "widget.recurring.title".localized }
        public static func recurringSubtasksDone(done: Int, total: Int) -> String {
            "widget.recurring.subtasksDone".localized(with: done, total)
        }
        public static var recurringNoSubtasks: String { "widget.recurring.noSubtasks".localized }
        public static var recurringAllSubtasksComplete: String { "widget.recurring.allSubtasksComplete".localized }
        public static var recurringActionDone: String { "widget.recurring.actionDone".localized }
        public static var recurringActionReview: String { "widget.recurring.actionReview".localized }
        public static var recurringActionDoneShort: String { "widget.recurring.actionDoneShort".localized }
        public static var recurringActionInProgress: String { "widget.recurring.actionInProgress".localized }
        public static var recurringActionRevert: String { "widget.recurring.actionRevert".localized }
        public static var recurringActionReopen: String { "widget.recurring.actionReopen".localized }
        public static var recurringActionStart: String { "widget.recurring.actionStart".localized }
        public static var recurringActionTodo: String { "widget.recurring.actionTodo".localized }
        public static var recurringDoneTitle: String { "widget.recurring.doneTitle".localized }
        public static var recurringDoneDesc: String { "widget.recurring.doneDesc".localized }
        public static var recurringEmptyTitle: String { "widget.recurring.emptyTitle".localized }
        public static var recurringEmptyDesc: String { "widget.recurring.emptyDesc".localized }
        public static var recurringConfigName: String { "widget.recurring.configName".localized }
        public static var recurringConfigDesc: String { "widget.recurring.configDesc".localized }
        public static var recurringSwitch: String { "widget.recurring.switch".localized }

        // Custom Task Widget Accessors
        public static var customBadge: String { "widget.custom.badge".localized }
        public static var customTitle: String { "widget.custom.title".localized }
        public static var customTitleLarge: String { "widget.custom.titleLarge".localized }
        public static var customSwitch: String { "widget.custom.switch".localized }
        public static var customOtherTask: String { "widget.custom.otherTask".localized }
        public static var customOtherTasks: String { "widget.custom.otherTasks".localized }
        public static var customCompleteTask: String { "widget.custom.completeTask".localized }
        public static var customCompleteNow: String { "widget.custom.completeNow".localized }
        public static var customAllTasksDone: String { "widget.custom.allTasksDone".localized }
        public static var customAddNewTask: String { "widget.custom.addNewTask".localized }
        public static var customNoSubtasks: String { "widget.custom.noSubtasks".localized }
        public static var customConfigName: String { "widget.custom.configName".localized }
        public static var customConfigDesc: String { "widget.custom.configDesc".localized }

        // BCA-Style Widget Configuration Accessors
        public static var recurringUnselectedTitle: String { "widget.recurring.unselectedTitle".localized }
        public static var recurringUnselectedDesc: String { "widget.recurring.unselectedDesc".localized }
        public static var customUnselectedTitle: String { "widget.custom.unselectedTitle".localized }
        public static var customUnselectedDesc: String { "widget.custom.unselectedDesc".localized }
        public static var setupAction: String { "widget.setupAction".localized }

        public static func lockscreenTasksDone(completed: Int, total: Int) -> String {
            "widget.lockscreen.tasksDone".localized(with: completed, total)
        }
        public static func duePrefix(time: String) -> String {
            "widget.lockscreen.duePrefix".localized(with: time)
        }
        public static var lockscreenAllDone: String { "widget.lockscreen.allDone".localized }
        public static var lockscreenConfigName: String { "widget.lockscreen.configName".localized }
        public static var lockscreenConfigDesc: String { "widget.lockscreen.configDesc".localized }
    }

    public enum Alarm {
        public static var liveAlert: String { "reminders.liveAlert".localized }
        public static var dismiss: String { "alarm.dismiss".localized }
        public static func snooze(minutes: Int) -> String { "alarm.snoozeMinutes".localized(with: minutes) }
        public static func scheduled(time: String) -> String { "alarm.scheduleAt".localized(with: time) }
        public static var nearest: String { "alarm.nearest".localized }
        public static var disabled: String { "alarm.disabled".localized }
        public static var ringtoneSection: String { "alarm.ringtoneSection".localized }
    }

    public enum Sound {
        public static var classicAlarm: String { "sound.classicAlarm".localized }
        public static var gentleBell: String { "sound.gentleBell".localized }
        public static var lofiChime: String { "sound.lofiChime".localized }
        public static var energeticSynth: String { "sound.energeticSynth".localized }
        public static var defaultBeep: String { "sound.defaultBeep".localized }
        public static func customMusic(name: String) -> String { "sound.customMusic".localized(with: name) }
        public static var folderNotFound: String { "sound.folderNotFound".localized }
    }

    public enum Errors {
        public static var defaultTitle: String { "errors.defaultTitle".localized }
        public static var operationFailed: String { "errors.operationFailed".localized }
        public static var unauthorized: String { "errors.UNAUTHORIZED".localized }
        public static var forbidden: String { "errors.FORBIDDEN".localized }
        public static var notFound: String { "errors.NOT_FOUND".localized }
        public static var validationError: String { "errors.VALIDATION_ERROR".localized }
        public static var networkError: String { "errors.NETWORK_ERROR".localized }
        public static var timeout: String { "errors.TIMEOUT".localized }
        public static var internalServerError: String { "errors.INTERNAL_SERVER_ERROR".localized }

        /// Resolves an error (APIError, URLError, Cancellation, or general Error) into a user-friendly, localized string.
        /// Returns an empty string if the error is a cancellation (e.g. pull-to-refresh cancelled).
        public static func message(for error: Error) -> String {
            if error.isTaskOrURLCancelled {
                return ""
            }

            if let apiError = error as? APIError {
                if apiError.isCancelled { return "" }
                return message(forCode: apiError.code, fallback: apiError.rawMessage)
            }

            let nsErr = error as NSError
            if nsErr.domain == NSURLErrorDomain {
                if nsErr.code == NSURLErrorCancelled {
                    return ""
                }
                if nsErr.code == NSURLErrorTimedOut {
                    return "errors.TIMEOUT".localized
                }
                if nsErr.code == NSURLErrorNotConnectedToInternet || nsErr.code == NSURLErrorNetworkConnectionLost {
                    return "errors.NETWORK_ERROR".localized
                }
            }

            return "errors.operationFailed".localized
        }

        /// Resolves a backend error code to a localized message, with pattern matching fallback
        public static func message(forCode code: String, fallback: String? = nil) -> String {
            if code == "CANCELLED" { return "" }
            let key = "errors.\(code)"
            let translated = key.localized
            if translated != key && !translated.isEmpty {
                return translated
            }

            // Pattern-based fallback
            if code.hasSuffix("_NOT_FOUND") {
                return "errors.NOT_FOUND".localized
            }
            if code.contains("DUPLICATE") || code.contains("ALREADY_EXISTS") {
                return "errors.DUPLICATE_ENTRY".localized
            }
            if code.contains("VALIDATION") {
                return "errors.VALIDATION_ERROR".localized
            }
            if code.contains("AUTH") || code.contains("TOKEN") {
                return "errors.UNAUTHORIZED".localized
            }

            if let fallback = fallback, !fallback.isEmpty {
                return fallback
            }

            return "errors.operationFailed".localized
        }
    }
}
