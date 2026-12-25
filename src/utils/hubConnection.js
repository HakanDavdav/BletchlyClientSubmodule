const FIRST_RETRY_MS = 5000
const MAX_RETRY_MS = 30000

/**
 * Starts a SignalR connection and keeps it up until the returned function is called. Covers what
 * withAutomaticReconnect does not: a first start that fails, a server that closes the connection while
 * accepting it, and an outage longer than its last attempt.
 * onConnected(recovered) runs after every connect; recovered is true when signals may have been missed.
 */
export function keepHubConnected(connection, onConnected) {
  let stopped = false
  let timer = null
  let retryMs = FIRST_RETRY_MS
  let connectedAt = 0
  let recovered = false

  const retry = () => {
    if (stopped) return
    recovered = true
    // A connection that held for a while starts over with the short delay; one closed at once keeps backing off
    if (connectedAt && Date.now() - connectedAt > MAX_RETRY_MS) retryMs = FIRST_RETRY_MS
    connectedAt = 0
    clearTimeout(timer)
    timer = setTimeout(start, retryMs * (1 + Math.random() * 0.3))
    retryMs = Math.min(retryMs * 2, MAX_RETRY_MS)
  }

  const start = async () => {
    try {
      await connection.start()
    } catch (err) {
      if (!stopped) console.warn('Could not connect to hub:', err.message)
      retry()
      return
    }
    if (stopped) return
    connectedAt = Date.now()
    onConnected?.(recovered)
  }

  connection.onclose(retry)
  connection.onreconnected(() => onConnected?.(true))
  start()

  return () => {
    stopped = true
    clearTimeout(timer)
    connection.stop().catch(() => {})
  }
}

/**
 * Listens for a hub's signals so that the bundle it sends on every connect is always handled first. The bundle is
 * read on the server while live signals already flow, so it can be older than a signal that arrived before it:
 * those wait and are handled after it, in order.
 */
export function onHubSignal(connection, methodName, handle) {
  let bundleReceived = false
  let waiting = []

  const reset = () => {
    bundleReceived = false
    waiting = []
  }
  connection.onreconnecting(reset)
  connection.onclose(reset)

  connection.on(methodName, (rawMessage) => {
    const signal = typeof rawMessage === 'string' ? JSON.parse(rawMessage) : rawMessage
    if (!bundleReceived && signal?.type !== 'signal_bundle') {
      waiting.push(signal)
      return
    }
    bundleReceived = true
    const signals = [signal, ...waiting]
    waiting = []
    signals.forEach(handle)
  })
}
