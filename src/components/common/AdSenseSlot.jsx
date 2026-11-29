import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ADSENSE_CLIENT } from '../../config/ads'
import { getCookieConsent } from '../../utils/analytics'
import { loadAdSense } from '../../utils/adsense'

// Sağ panel yalnızca bu genişlikte görünür (base.css: max-width 1200px'te gizli).
// Gizli bir <ins> push edilirse AdSense genişlik 0 hatası verir; desktopOnly birimler altında hiç render edilmez.
const DESKTOP_QUERY = '(min-width: 1201px)'

// layout: 'display' = responsive display birimi, 'in-article' = içerik arasına giren fluid birim
const LAYOUT_ATTRIBUTES = {
  display: { 'data-ad-format': 'auto', 'data-full-width-responsive': 'false' },
  'in-article': { 'data-ad-layout': 'in-article', 'data-ad-format': 'fluid' },
}

/**
 * AdSense reklam birimi. Yalnızca çerez onayı verilmiş ziyaretçilerde (desktopOnly ise ayrıca masaüstünde)
 * render edilir; yer, reklam yüklenirken içerik kaymasın diye minHeight ile önceden ayrılır.
 */
export default function AdSenseSlot({ slot, layout, desktopOnly = false, minHeight = 250, className = '', style }) {
  const { t } = useTranslation()
  const insRef = useRef(null)
  const [consent, setConsent] = useState(getCookieConsent)
  const [isDesktop, setIsDesktop] = useState(() => window.matchMedia(DESKTOP_QUERY).matches)

  useEffect(() => {
    const onConsent = () => setConsent(getCookieConsent())
    const mq = window.matchMedia(DESKTOP_QUERY)
    const onMedia = (event) => setIsDesktop(event.matches)
    window.addEventListener('cookie-consent-updated', onConsent)
    mq.addEventListener('change', onMedia)
    return () => {
      window.removeEventListener('cookie-consent-updated', onConsent)
      mq.removeEventListener('change', onMedia)
    }
  }, [])

  const isActive = consent === 'granted' && (!desktopOnly || isDesktop)

  useEffect(() => {
    if (!isActive) return
    loadAdSense()
    // Aynı <ins> iki kez push edilmez (StrictMode çift mount'u dahil)
    if (!insRef.current || insRef.current.dataset.adsbygoogleStatus) return
    ;(window.adsbygoogle = window.adsbygoogle || []).push({})
  }, [isActive])

  if (!isActive) return null

  return (
    <div className={`adsense-slot ${className}`.trim()} style={style}>
      <div className="adsense-slot-label">{t('common.ad')}</div>
      <ins
        ref={insRef}
        className="adsbygoogle"
        style={{ display: 'block', textAlign: 'center', minHeight }}
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={slot}
        {...LAYOUT_ATTRIBUTES[layout]}
      />
    </div>
  )
}
