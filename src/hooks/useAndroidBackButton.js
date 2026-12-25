import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import { App as CapApp } from '@capacitor/app'
import useUIStore from '../store/uiStore'
import { hasEarlierEntry, parentLocation } from '../utils/backNavigation'

/**
 * Android donanım/sistem geri tuşu yöneticisi (yalnızca Capacitor native ortamında aktif).
 * Öncelik sırası:
 *   1. Açık sol/sağ drawer'ı kapat
 *   2. Açık katman dinleyicileri (app-back-navigation: 2. kat alt bar, modal, önizleme vb.)
 *   3. Geçmişte bir adım geri git (sohbet ve Hut kurulumu da birer adım); geçmiş yoksa bir üst seviyeye çık
 *   4. Zaten ana sayfadaysa uygulamadan çık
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

      if (currentLocation.pathname !== '/') {
        if (canGoBack || hasEarlierEntry()) {
          navigateRef.current(-1)
        } else {
          navigateRef.current(parentLocation(currentLocation), { replace: true })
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
