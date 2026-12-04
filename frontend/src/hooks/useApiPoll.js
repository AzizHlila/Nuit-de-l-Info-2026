// One poller for every "ask the backend on a timer" need.
//
// Chained setTimeouts rather than setInterval so a slow backend can never stack
// requests on top of each other, and an AbortController so unmounting (or a
// feed-mode switch) cancels whatever is in flight instead of dispatching into
// an unmounted reducer.
import { useEffect, useRef } from 'react'

export function useApiPoll(fetcher, { enabled = true, intervalMs = 5000, onError } = {}) {
  const fetcherRef = useRef(fetcher)
  const onErrorRef = useRef(onError)
  fetcherRef.current = fetcher
  onErrorRef.current = onError

  useEffect(() => {
    if (!enabled) return undefined

    const controller = new AbortController()
    let timerId = null
    let stopped = false

    async function run() {
      try {
        await fetcherRef.current(controller.signal)
      } catch (error) {
        if (error?.name === 'AbortError') return
        onErrorRef.current?.(error)
      }
    }

    function loop() {
      if (stopped) return
      run().finally(() => {
        if (!stopped) timerId = setTimeout(loop, intervalMs)
      })
    }

    loop()

    return () => {
      stopped = true
      controller.abort()
      if (timerId !== null) clearTimeout(timerId)
    }
  }, [enabled, intervalMs])
}
