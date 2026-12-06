import { useEffect } from 'react'

const PHONE_QUERY = '(max-width: 640px)'
const BOX_SELECTOR = '.modal-overlay:not(.mobile-drawer-overlay) :is(.modal-box, .avatar-crop-modal, .mind-node-panel)'
const FULLSCREEN_CLASS = 'is-modal-fullscreen'
/** Standart eşik: doğal yüksekliği ekranın bu oranını geçen modal tam ekran olur */
const FULLSCREEN_HEIGHT_RATIO = 0.75

/**
 * Kutunun kendi doğal yüksekliği. İç kaydırma alanlarının içeriği sayılmaz:
 * sabit boylu modallar (ör. liste modalları) veri yüklendikçe büyümez.
 */
const naturalHeight = (box) => box.scrollHeight

/**
 * Telefonda (≤640px) doğal yüksekliği ekranın %75'ini geçen modallar en
 * tepeden başlayıp tüm ekranı kaplar (overlay'e .is-modal-fullscreen eklenir).
 * İçerik sonradan yüklenebildiği için DOM değişimi, görsel yüklemesi ve
 * pencere boyutu değişiminde yeniden ölçülür. App'te bir kez kurulur.
 */
export default function useMobileModalFullscreen() {
  useEffect(() => {
    const phone = window.matchMedia(PHONE_QUERY)
    let frame = 0

    const evaluate = () => {
      frame = 0
      for (const box of document.querySelectorAll(BOX_SELECTOR)) {
        const overlay = box.closest('.modal-overlay')
        const fullscreen = phone.matches && naturalHeight(box) > window.innerHeight * FULLSCREEN_HEIGHT_RATIO
        overlay.classList.toggle(FULLSCREEN_CLASS, fullscreen)
      }
    }

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(evaluate)
    }

    const observer = new MutationObserver(schedule)
    observer.observe(document.body, { childList: true, subtree: true })
    window.addEventListener('resize', schedule)
    document.addEventListener('load', schedule, true)
    phone.addEventListener('change', schedule)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('resize', schedule)
      document.removeEventListener('load', schedule, true)
      phone.removeEventListener('change', schedule)
    }
  }, [])
}
