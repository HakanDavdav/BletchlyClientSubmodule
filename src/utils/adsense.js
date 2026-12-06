import { ADSENSE_CLIENT } from '../config/ads'
import { getCookieConsent } from './analytics'

/**
 * Google AdSense script'ini (adsbygoogle.js) yalnızca çerez onayı verilmişse ve bir kez yükler.
 * Reklam birimleri (AdSenseSlot) bu çağrıdan sonra kendi <ins> elemanlarını push eder.
 */
export function loadAdSense() {
  if (typeof window === 'undefined') return
  if (getCookieConsent() !== 'granted') return
  if (document.getElementById('adsense-script')) return

  const script = document.createElement('script')
  script.id = 'adsense-script'
  script.async = true
  script.crossOrigin = 'anonymous'
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`
  document.head.appendChild(script)
}
