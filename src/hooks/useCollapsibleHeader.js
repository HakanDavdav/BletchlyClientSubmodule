import { useRef, useState } from 'react'

const TRANSITION = { duration: 0.3, ease: 'easeInOut' }

/**
 * Profil / Klan başlık bloğunun aç-kapa durumu.
 * Masaüstünde blok AnimatePresence ile tamamen kalkar; mobilde avatar yerinde kalır,
 * blok yüksekliği avatar satırına kadar animasyonla daralır ve altındaki öğeler
 * (data-collapsed → display:none) ancak animasyon bitince gizlenir.
 */
export default function useCollapsibleHeader(isMobile) {
  const sectionRef = useRef(null)
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [collapsedHeight, setCollapsedHeight] = useState(0)
  const [isSettled, setIsSettled] = useState(false)

  const setCollapsed = (next) => {
    if (next === isCollapsed) return
    if (next && isMobile) {
      // Daralmış yüksekliği, gizleme kuralını anlık uygulayıp ölçerek bul
      const el = sectionRef.current
      const prevHeight = el.style.height
      el.style.height = 'auto'
      el.setAttribute('data-collapsed', 'true')
      setCollapsedHeight(el.offsetHeight)
      el.removeAttribute('data-collapsed')
      el.style.height = prevHeight
    }
    setIsSettled(false)
    setIsCollapsed(next)
  }

  const mobileCollapsed = isMobile && isCollapsed

  return {
    isCollapsed,
    toggle: () => setCollapsed(!isCollapsed),
    expand: () => setCollapsed(false),
    sectionProps: {
      ref: sectionRef,
      'data-collapsed': mobileCollapsed && isSettled ? 'true' : undefined,
      initial: { height: 0, opacity: 0 },
      animate: { height: mobileCollapsed ? collapsedHeight : 'auto', opacity: 1 },
      exit: { height: 0, opacity: 0 },
      transition: TRANSITION,
      onAnimationComplete: () => {
        if (mobileCollapsed) setIsSettled(true)
      },
    },
  }
}
