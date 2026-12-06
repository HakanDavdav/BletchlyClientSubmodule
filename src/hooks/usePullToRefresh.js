import { useEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { useQueryClient } from '@tanstack/react-query'
import { hydrateInitialApiCacheFromServer } from '../api/axios'
import useAuthStore from '../store/authStore'
import useMyEntitiesStore from '../store/myEntitiesStore'

const PULL_THRESHOLD = 64
const MAX_PULL_DISTANCE = 92
const BLOCKED_PATH_PREFIXES = ['/chat', '/mind', '/hierarchy', '/card-hierarchy']

function isPathBlocked(pathname) {
  const path = String(pathname || '').toLowerCase()
  return BLOCKED_PATH_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
}

function hasScrolledAncestor(target) {
  let el = target instanceof Element ? target : null
  while (el && el !== document.body && el !== document.documentElement) {
    if (el.hasAttribute('data-no-pull-refresh')) return true
    const style = window.getComputedStyle(el)
    const overflowY = style.overflowY
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      el.scrollHeight > el.clientHeight + 2 &&
      el.scrollTop > 0
    ) {
      return true
    }
    el = el.parentElement
  }
  return false
}

function hasBlockingOverlay() {
  if (document.querySelector('.modal-overlay')) return true
  if (document.querySelector('.mobile-drawer.open, .mobile-drawer--open')) return true
  if (document.querySelector('.dropdown-menu-panel')) return true
  return false
}

/**
 * Capacitor native pull-to-refresh hook.
 * En üstteyken aşağı çekildiğinde /api-siz hydration + aktif React Query sorgularını yeniler.
 */
export default function usePullToRefresh() {
  const queryClient = useQueryClient()
  const [pullDistance, setPullDistance] = useState(0)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const stateRef = useRef({
    tracking: false,
    pulling: false,
    startX: 0,
    startY: 0,
    distance: 0,
    refreshing: false,
  })

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined

    const onTouchStart = (e) => {
      if (stateRef.current.refreshing) return
      if (e.touches.length !== 1) return
      if (window.scrollY > 0) return
      if (isPathBlocked(window.location.pathname)) return
      if (hasBlockingOverlay()) return
      if (hasScrolledAncestor(e.target)) return

      const touch = e.touches[0]
      stateRef.current.tracking = true
      stateRef.current.pulling = false
      stateRef.current.startX = touch.clientX
      stateRef.current.startY = touch.clientY
      stateRef.current.distance = 0
    }

    const onTouchMove = (e) => {
      const st = stateRef.current
      if (!st.tracking || st.refreshing || e.touches.length !== 1) return

      if (window.scrollY > 0) {
        st.tracking = false
        st.pulling = false
        st.distance = 0
        setPullDistance(0)
        return
      }

      const touch = e.touches[0]
      const dx = touch.clientX - st.startX
      const dy = touch.clientY - st.startY

      if (!st.pulling) {
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
          st.tracking = false
          return
        }
        if (dy < 10) return
        if (dy <= Math.abs(dx) * 1.4) return
        st.pulling = true
      }

      if (dy <= 0) {
        st.distance = 0
        setPullDistance(0)
        return
      }

      const damped = Math.min(MAX_PULL_DISTANCE, Math.round(dy * 0.45))
      st.distance = damped
      setPullDistance(damped)
    }

    const onTouchEnd = async () => {
      const st = stateRef.current
      if (!st.tracking) return
      const shouldRefresh = st.pulling && st.distance >= PULL_THRESHOLD
      st.tracking = false
      st.pulling = false

      if (!shouldRefresh) {
        st.distance = 0
        setPullDistance(0)
        return
      }

      st.refreshing = true
      setIsRefreshing(true)
      setPullDistance(PULL_THRESHOLD)

      try {
        await hydrateInitialApiCacheFromServer(
          window.location.pathname,
          window.location.search,
          2500
        )
        const tasks = [queryClient.refetchQueries({ type: 'active' })]
        if (useAuthStore.getState().isLoggedIn) {
          tasks.push(useMyEntitiesStore.getState().refreshAll())
        }
        await Promise.allSettled(tasks)
      } finally {
        st.refreshing = false
        st.distance = 0
        setIsRefreshing(false)
        setPullDistance(0)
      }
    }

    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: true })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    window.addEventListener('touchcancel', onTouchEnd, { passive: true })

    return () => {
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('touchcancel', onTouchEnd)
    }
  }, [queryClient])

  return {
    pullDistance,
    isRefreshing,
    isReady: pullDistance >= PULL_THRESHOLD,
  }
}
