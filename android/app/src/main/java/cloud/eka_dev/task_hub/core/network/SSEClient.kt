package cloud.eka_dev.task_hub.core.network

import android.util.Log
import cloud.eka_dev.task_hub.BuildConfig
import cloud.eka_dev.task_hub.core.datastore.TokenManager
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.isActive
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.sse.EventSource
import okhttp3.sse.EventSourceListener
import okhttp3.sse.EventSources
import java.util.concurrent.TimeUnit

data class SSEEvent(
    val id: String?,
    val type: String?,
    val data: String
)

class SSEClient(
    private val tokenManager: TokenManager,
    private val baseUrl: String = BuildConfig.SSE_URL
) {
    private val sseHttpClient = OkHttpClient.Builder()
        .readTimeout(0, TimeUnit.MILLISECONDS) // infinite for SSE stream
        .callTimeout(0, TimeUnit.MILLISECONDS)
        .build()

    val events: Flow<SSEEvent>
        get() = observeEvents()

    fun observeEvents(): Flow<SSEEvent> = flow {
        var backoffMs = 2_000L
        val maxBackoffMs = 30_000L

        while (currentCoroutineContext().isActive) {
            val token = tokenManager.getAccessToken()
            if (token.isNullOrEmpty()) {
                return@flow
            }
            val url = "$baseUrl?token=$token"

            try {
                singleConnectionFlow(url, onConnected = { backoffMs = 2_000L }).collect { event ->
                    emit(event)
                }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.w("SSEClient", "SSE connection loop interrupted: ${e.message}")
            }

            if (!currentCoroutineContext().isActive) break
            delay(backoffMs)
            backoffMs = (backoffMs * 2).coerceAtMost(maxBackoffMs)
        }
    }

    private fun singleConnectionFlow(url: String, onConnected: () -> Unit): Flow<SSEEvent> = callbackFlow {
        val request = Request.Builder()
            .url(url)
            .addHeader("Accept", "text/event-stream")
            .build()

        val listener = object : EventSourceListener() {
            override fun onOpen(eventSource: EventSource, response: Response) {
                onConnected()
            }

            override fun onEvent(eventSource: EventSource, id: String?, type: String?, data: String) {
                trySend(SSEEvent(id = id, type = type, data = data))
            }

            override fun onFailure(eventSource: EventSource, t: Throwable?, response: Response?) {
                Log.w("SSEClient", "SSE stream failed: ${t?.message ?: response?.code}")
                close()
            }

            override fun onClosed(eventSource: EventSource) {
                close()
            }
        }

        val factory = EventSources.createFactory(sseHttpClient)
        val eventSource = factory.newEventSource(request, listener)

        awaitClose {
            eventSource.cancel()
        }
    }
}
