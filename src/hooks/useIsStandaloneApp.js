import { useEffect, useState } from 'react'

const STANDALONE_QUERY = '(display-mode: standalone), (display-mode: fullscreen)'

function checkStandaloneApp() {
  if (typeof window === 'undefined') return false
  const mqMatch = window.matchMedia?.(STANDALONE_QUERY)?.matches ?? false
  const iosStandalone = window.navigator?.standalone === true
  const nativeBridge = Boolean(
    window.Capacitor?.isNativePlatform?.() || window.ReactNativeWebView
  )
  return mqMatch || iosStandalone || nativeBridge
}

/**
 * Uygulamanın yüklü PWA / native app (standalone) modunda mı, yoksa
 * normal tarayıcı sekmesinde mi çalıştığını döndürür.
 */
export default function useIsStandaloneApp() {
  const [isStandalone, setIsStandalone] = useState(checkStandaloneApp)

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined
    const mq = window.matchMedia(STANDALONE_QUERY)
    const handler = () => setIsStandalone(checkStandaloneApp())
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  return isStandalone
}
