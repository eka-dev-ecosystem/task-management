package cloud.eka_dev.task_hub

import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.UiDevice
import cloud.eka_dev.task_hub.core.designsystem.LanguageManager
import kotlinx.coroutines.runBlocking
import org.junit.Before
import org.junit.FixMethodOrder
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.junit.runners.MethodSorters

@RunWith(AndroidJUnit4::class)
@FixMethodOrder(MethodSorters.NAME_ASCENDING)
class TaskHubE2ETest {

    @get:Rule
    val composeRule = createEmptyComposeRule()

    private val device: UiDevice
        get() = UiDevice.getInstance(InstrumentationRegistry.getInstrumentation())

    companion object {
        private const val QA_UI_EMAIL = "qa.master.ui@taskhub.test"
        private const val QA_AUTH_EMAIL = "qa.auth@taskhub.test"
        private const val QA_LIMIT_EMAIL = "qa.limit@taskhub.test"
        private const val QA_REGLIMIT_EMAIL = "qa.reglimit@taskhub.test"
        private const val QA_PASSWORD = "QaPassword123!"
        private const val MAIN_TASK_TITLE = "[QA-715] Task Uji Utama (Focus, Subtasks, Comments)"
        private const val SCREENSHOT_DIR = "/sdcard/Download/taskhub-e2e"
    }

    @Before
    fun resetSessionToEnglish() {
        val app = ApplicationProvider.getApplicationContext<TaskApp>()
        runBlocking {
            app.tokenManager.clearSession()
            app.tokenManager.saveAppLanguage("en")
        }
        LanguageManager.setLanguage("en")
        device.executeShellCommand("mkdir -p $SCREENSHOT_DIR")
    }

    private fun saveScreenshot(name: String) {
        composeRule.waitForIdle()
        Thread.sleep(500)
        device.executeShellCommand("screencap -p $SCREENSHOT_DIR/$name")
    }

    private fun waitForText(
        text: String,
        substring: Boolean = false,
        timeoutMs: Long = 25_000L
    ) {
        composeRule.waitUntil(timeoutMillis = timeoutMs) {
            composeRule
                .onAllNodesWithText(text, substring = substring, useUnmergedTree = true)
                .fetchSemanticsNodes()
                .isNotEmpty()
        }
    }

    private fun enterEmailAndPassword(email: String, password: String) {
        composeRule.onNodeWithText("Email Address").performTextClearance()
        composeRule.onNodeWithText("Email Address").performTextInput(email)
        val pwNode = composeRule.onAllNodesWithText("Password", useUnmergedTree = false)
        pwNode.onFirst().performTextClearance()
        pwNode.onFirst().performTextInput(password)
    }

    private fun tapSignInSubmit() {
        // Last "Sign In" node is the primary submit button (first is the tab FilterChip)
        val nodes = composeRule.onAllNodesWithText("Sign In", ignoreCase = false)
        nodes[nodes.fetchSemanticsNodes().size - 1].performClick()
    }

    private fun loginWithEmail(email: String, password: String = QA_PASSWORD) {
        waitForText("Sign in with Google")
        enterEmailAndPassword(email, password)
        tapSignInSubmit()
        waitForText("Task List", timeoutMs = 30_000L)
    }

    @Test
    fun test01_authValidationLoginAndDailyPinLimit() {
        ActivityScenario.launch(MainActivity::class.java).use {
            waitForText("Sign in with Google")
            composeRule.onNodeWithText("Register").assertExists()

            // Invalid credentials
            enterEmailAndPassword(QA_AUTH_EMAIL, "SalahBanget1")
            tapSignInSubmit()
            waitForText("Invalid email or password.")

            // Register daily PIN limit (qa.reglimit@taskhub.test)
            composeRule.onNodeWithText("Register").performClick()
            waitForText("Send PIN")
            composeRule.onNodeWithText("Email Address").performTextClearance()
            composeRule.onNodeWithText("Email Address").performTextInput(QA_REGLIMIT_EMAIL)
            composeRule.onNodeWithText("Send PIN").performClick()
            waitForText(
                "Daily verification PIN limit reached (max 3 per 24 hours). Please try again tomorrow."
            )
            saveScreenshot("01-android-auth-pin-limit.png")

            // Forgot password daily PIN limit (qa.limit@taskhub.test)
            composeRule.onNodeWithText("Sign In").performClick()
            waitForText("Forgot password?")
            composeRule.onNodeWithText("Forgot password?").performClick()
            waitForText("Send PIN")
            composeRule.onNodeWithText("Email Address").performTextClearance()
            composeRule.onNodeWithText("Email Address").performTextInput(QA_LIMIT_EMAIL)
            composeRule.onNodeWithText("Send PIN").performClick()
            waitForText(
                "Daily verification PIN limit reached (max 3 per 24 hours). Please try again tomorrow."
            )

            // Back to Sign In & valid login with qa.auth@taskhub.test
            composeRule.onNodeWithText("Back to Sign In").performClick()
            loginWithEmail(QA_AUTH_EMAIL, QA_PASSWORD)

            // Navigate to Profile -> Password & Security -> Password enabled badge
            composeRule.onNodeWithText("Profile").performClick()
            waitForText("Password & Security")
            composeRule.onNodeWithText("Password enabled").performScrollTo().assertIsDisplayed()
            saveScreenshot("02-android-profile-password-enabled.png")

            // Sign Out returns to AuthScreen
            composeRule.onNodeWithText("Sign Out").performScrollTo().performClick()
            waitForText("Sign in with Google")
        }
    }

    @Test
    fun test02_tasksFocusSubtasksCommentsNotesAndDarkMode() {
        try {
            ActivityScenario.launch(MainActivity::class.java).use {
                loginWithEmail(QA_UI_EMAIL, QA_PASSWORD)

                // Today's Focus banner & seeded main task
                waitForText("TODAY'S FOCUS")
                waitForText(MAIN_TASK_TITLE)
                saveScreenshot("03-android-tasks-focus-banner.png")

                // Open TaskDetailBottomSheet -> Comments tab
                composeRule.onAllNodesWithText(MAIN_TASK_TITLE).onFirst().performClick()
                waitForText("Details & Subtasks")
                waitForText("Comments")
                composeRule.onNode(hasText("Comments", substring = false) and hasClickAction()).performClick()
                waitForText("Write a comment…")

                // Send button disabled when empty
                composeRule.onNodeWithContentDescription("Send").assertIsNotEnabled()

                // Send new comment and verify it appears
                val tempComment = "E2E Android Comment"
                composeRule.onNodeWithText("Write a comment…").performTextInput(tempComment)
                composeRule.onNodeWithContentDescription("Send").assertIsEnabled().performClick()
                waitForText("All (4)")
                composeRule.onAllNodes(hasScrollToIndexAction()).onLast()
                    .performScrollToNode(hasText(tempComment, substring = true))
                waitForText(tempComment)
                saveScreenshot("04-android-task-comments.png")

                // Delete temp comment cleanly via UI
                composeRule.onAllNodesWithContentDescription("Delete").onLast().performClick()
                waitForText("Delete Comment")
                composeRule.onNodeWithText("Delete").performClick()
                waitForText("All (3)")
                composeRule.waitUntil(timeoutMillis = 15_000L) {
                    composeRule
                        .onAllNodesWithText(tempComment)
                        .fetchSemanticsNodes()
                        .isEmpty()
                }

                // Close bottom sheet
                device.pressBack()
                waitForText("TODAY'S FOCUS")

                // Switch to Recurring tab and verify template
                composeRule.onNodeWithText("Recurring", substring = true).performClick()
                waitForText("[QA-715] Template Rutin Harian")

                // Notes tab: search & clear
                composeRule.onNodeWithText("Notes").performClick()
                waitForText("[QA-715] Catatan Actionable")
                waitForText("[QA-715] Catatan Knowledge")
                composeRule.onNodeWithText("Search notes or ideas…").performTextInput("Actionable")
                composeRule.waitUntil(timeoutMillis = 15_000L) {
                    composeRule
                        .onAllNodesWithText("[QA-715] Catatan Knowledge")
                        .fetchSemanticsNodes()
                        .isEmpty()
                }
                composeRule.onNodeWithContentDescription("Clear search").performClick()
                waitForText("[QA-715] Catatan Knowledge")
                saveScreenshot("05-android-notes.png")

                // Dark Mode check on Tasks focus banner
                composeRule.onNodeWithText("Tasks").performClick()
                waitForText("Tasks (", substring = true)
                composeRule.onNodeWithText("Tasks (", substring = true).performClick()
                waitForText("TODAY'S FOCUS")
                device.executeShellCommand("cmd uimode night yes")
                Thread.sleep(1500)
                waitForText("TODAY'S FOCUS", timeoutMs = 30_000L)
                saveScreenshot("06-android-dark-mode-focus.png")
            }
        } finally {
            device.executeShellCommand("cmd uimode night no")
        }
    }
}
