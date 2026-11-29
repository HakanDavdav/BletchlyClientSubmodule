import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import { App as CapApp } from '@capacitor/app'
import useUIStore from '../store/uiStore'

/**
 * Android donanım/sistem geri tuşu yöneticisi (yalnızca Capacitor native ortamında aktif).
 * Öncelik sırası:
 *   1. Açık sol/sağ drawer'ı kapat
 *   2. Sayfa/bileşen özel geri dinleyicileri (app-back-navigation: 2. kat alt bar, ChatPage vb.)
 *   3. /chat?actorId=... güvenlik yedeği -> /chat listesi
 *   4. Rota geçmişinde geri git veya ana sayfaya dön
 *   5. Zaten ana sayfadaysa uygulamadan çık
 */
export default function useAndroidBackButton() {
  const location = useLocation()
  const navigate = useNavigate()
  const locationRef = useRef(location)
  const navigateRef = useRef(navigate)

  locationRef.current = location
  navigateRef.current = navigate

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined

    let cancelled = false
    let listenerHandle = null

    CapApp.addListener('backButton', ({ canGoBack }) => {
      const { isLeftDrawerOpen, isRightDrawerOpen, closeDrawers } = useUIStore.getState()
      if (isLeftDrawerOpen || isRightDrawerOpen) {
        closeDrawers()
        return
      }

      const event = new CustomEvent('app-back-navigation', { cancelable: true })
      const handled = !window.dispatchEvent(event)
      if (handled) return

      const currentLocation = locationRef.current
      const path = currentLocation.pathname

      const searchActorId = new URLSearchParams(currentLocation.search).get('actorId')
      if (path === '/chat' && searchActorId) {
        navigateRef.current('/chat', { replace: true })
        return
      }

      if (path !== '/') {
        if (canGoBack || currentLocation.key !== 'default') {
          navigateRef.current(-1)
        } else {
          navigateRef.current('/', { replace: true })
        }
        return
      }

      CapApp.exitApp()
    })
      .then((handle) => {
        if (cancelled) {
          handle.remove()
        } else {
          listenerHandle = handle
        }
      })
      .catch(() => {})

    return () => {
      cancelled = true
      listenerHandle?.remove()
    }
  }, [])
}
