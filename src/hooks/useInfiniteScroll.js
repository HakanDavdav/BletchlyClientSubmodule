import { useEffect, useRef, useState } from 'react'

export default function useInfiniteScroll({
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
  onIntersect,
  rootRef = null,
  rootMargin = '200px',
  enabled = true,
  depsKey = '',
  delayMs = 1000,
  requireUserGesture = false,
}) {
  const sentinelRef = useRef(null)
  const callbackRef = useRef(onIntersect || fetchNextPage)
  const timerRef = useRef(null)
  const pendingRef = useRef(false)
  const [isWaiting, setIsWaiting] = useState(false)

  useEffect(() => {
    callbackRef.current = onIntersect || fetchNextPage
  }, [onIntersect, fetchNextPage])

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  useEffect(() => {
    if (hasNextPage) return
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = null
    pendingRef.current = false
    setIsWaiting(false)
  }, [hasNextPage])

  // requireUserGesture: gözcü görünür olsa bile sonraki sayfa yalnızca
  // kullanıcı kaydırma alanında kaydırma / tekerlek / parmak hareketi yaptığında
  // istenir (modallarda açılışta otomatik ikinci istek atılmaz).
  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel || !enabled || !hasNextPage) return undefined
    const root = rootRef?.current ?? null
    let isIntersecting = false

    const cancelPending = () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = null
      pendingRef.current = false
      setIsWaiting(false)
    }

    const request = () => {
      if (!hasNextPage || isFetchingNextPage || pendingRef.current) return
      pendingRef.current = true
      setIsWaiting(true)
      timerRef.current = setTimeout(() => {
        timerRef.current = null
        pendingRef.current = false
        setIsWaiting(false)
        callbackRef.current?.()
      }, delayMs)
    }

    const observer = new IntersectionObserver(
      (entries) => {
        isIntersecting = !!entries[0]?.isIntersecting
        if (!isIntersecting) {
          cancelPending()
          return
        }
        if (!requireUserGesture) request()
      },
      { root, rootMargin }
    )

    const gestureTarget = requireUserGesture ? root ?? window : null
    const onGesture = () => {
      if (isIntersecting) request()
    }
    const gestureEvents = ['scroll', 'wheel', 'touchmove']
    gestureEvents.forEach((name) => gestureTarget?.addEventListener(name, onGesture, { passive: true }))

    observer.observe(sentinel)
    return () => {
      observer.disconnect()
      gestureEvents.forEach((name) => gestureTarget?.removeEventListener(name, onGesture))
      cancelPending()
    }
  }, [enabled, hasNextPage, isFetchingNextPage, rootMargin, rootRef, depsKey, delayMs, requireUserGesture])

  return { sentinelRef, isWaiting }
}
