import Foundation

public struct RealtimeEvent: Sendable {
    public let type: String
    public let data: String
}

public final class SSEClient: Sendable {
    public static let shared = SSEClient()

    private let baseURL = AppConfig.sseURL

    private let session: URLSession = {
        let config = URLSessionConfiguration.default
        config.timeoutIntervalForRequest = .infinity
        config.timeoutIntervalForResource = .infinity
        config.requestCachePolicy = .reloadIgnoringLocalCacheData
        return URLSession(configuration: config)
    }()

    private init() {}

    public func events() -> AsyncStream<RealtimeEvent> {
        AsyncStream { continuation in
            let task = Task {
                var retryDelayNs: UInt64 = 2_000_000_000
                let maxRetryDelayNs: UInt64 = 30_000_000_000

                while !Task.isCancelled {
                    guard let rawToken = KeychainManager.shared.get(key: "access_token") ?? SharedWidgetDataManager.shared.getAuthToken(),
                          !rawToken.isEmpty else {
                        break
                    }

                    let encodedToken = rawToken.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? rawToken
                    guard let url = URL(string: "\(baseURL)?token=\(encodedToken)") else {
                        break
                    }

                    var request = URLRequest(url: url)
                    request.setValue("text/event-stream", forHTTPHeaderField: "Accept")
                    request.timeoutInterval = .infinity

                    do {
                        AppLogger.info("Connecting to SSE stream...", category: .sse, metadata: ["url": baseURL])
                        let (asyncBytes, response) = try await self.session.bytes(for: request)
                        if let http = response as? HTTPURLResponse, !(200...299).contains(http.statusCode) {
                            AppLogger.warn("SSE stream rejected with HTTP \(http.statusCode)", category: .sse)
                            throw URLError(.badServerResponse)
                        }

                        retryDelayNs = 2_000_000_000
                        AppLogger.success("SSE stream established successfully", category: .sse)
                        var currentEvent = "message"

                        for try await line in asyncBytes.lines {
                            if Task.isCancelled { break }
                            if line.hasPrefix(":") { continue }
                            if line.hasPrefix("event:") {
                                currentEvent = line.replacingOccurrences(of: "event:", with: "").trimmingCharacters(in: .whitespaces)
                            } else if line.hasPrefix("data:") {
                                let dataContent = line.replacingOccurrences(of: "data:", with: "").trimmingCharacters(in: .whitespaces)
                                NetworkLogger.logSSE(event: currentEvent, data: dataContent)
                                continuation.yield(RealtimeEvent(type: currentEvent, data: dataContent))
                                currentEvent = "message"
                            }
                        }
                    } catch {
                        if Task.isCancelled || (error as? URLError)?.code == .cancelled {
                            break
                        }
                        AppLogger.warn("SSE stream disconnected or encountered error", category: .sse, metadata: ["error": error.localizedDescription])
                    }

                    if Task.isCancelled { break }
                    try? await Task.sleep(nanoseconds: retryDelayNs)
                    retryDelayNs = min(retryDelayNs * 2, maxRetryDelayNs)
                }

                continuation.finish()
            }

            continuation.onTermination = { _ in
                task.cancel()
            }
        }
    }
}
