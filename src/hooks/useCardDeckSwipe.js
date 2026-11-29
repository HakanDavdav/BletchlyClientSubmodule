import { useEffect } from 'react'

const DECK_SELECTOR = '.personality-card-slots'
const AXIS_LOCK_DISTANCE = 6
const FRICTION_PER_FRAME = 0.94
const MIN_GLIDE_VELOCITY = 0.02
const MAX_RELEASE_PAUSE_MS = 80

/**
 * Kart destelerinde (.personality-card-slots) dokunma yön kilidi.
 * Deste CSS'te `touch-action: pan-y` alır; böylece dikey ağırlıklı kaydırmayı
 * tarayıcı doğrudan sayfaya verir (deste hareketi yakalayıp yutmaz).
 * Yatay ağırlıklı kaydırmayı bu dinleyici desteye uygular: parmağı takip eder,
 * bırakınca ataletle süzülür. Tüm desteler için App'te bir kez kurulur.
 */
export default function useCardDeckSwipe() {
  useEffect(() => {
    let deck = null
    let axis = null
    let startX = 0
    let startY = 0
    let startLeft = 0
    let lastX = 0
    let lastT = 0
    let velocity = 0
    let frame = 0

    const glide = (el, initialVelocity) => {
      let v = initialVelocity
      let prev = performance.now()
      const step = (now) => {
        const dt = now - prev
        prev = now
        el.scrollLeft -= v * dt
        v *= Math.pow(FRICTION_PER_FRAME, dt / 16)
        if (Math.abs(v) > MIN_GLIDE_VELOCITY) frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
    }

    const onTouchStart = (e) => {
      cancelAnimationFrame(frame)
      const target = e.target instanceof Element ? e.target : null
      deck = e.touches.length === 1 ? target?.closest(DECK_SELECTOR) : null
      if (!deck) return
      const t = e.touches[0]
      axis = null
      startX = lastX = t.clientX
      startY = t.clientY
      startLeft = deck.scrollLeft
      lastT = e.timeStamp
      velocity = 0
    }

    const onTouchMove = (e) => {
      if (!deck || e.touches.length !== 1) return
      const t = e.touches[0]
      const dx = t.clientX - startX
      const dy = t.clientY - startY
      if (!axis) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < AXIS_LOCK_DISTANCE) return
        axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      }
      if (axis !== 'x') return
      const dt = e.timeStamp - lastT
      if (dt > 0) velocity = (t.clientX - lastX) / dt
      lastX = t.clientX
      lastT = e.timeStamp
      deck.scrollLeft = startLeft - dx
    }

    const onTouchEnd = (e) => {
      const released = e.timeStamp - lastT <= MAX_RELEASE_PAUSE_MS
      if (deck && axis === 'x' && released && Math.abs(velocity) > MIN_GLIDE_VELOCITY) glide(deck, velocity)
      deck = null
      axis = null
    }

    document.addEventListener('touchstart', onTouchStart, { passive: true })
    document.addEventListener('touchmove', onTouchMove, { passive: true })
    document.addEventListener('touchend', onTouchEnd, { passive: true })
    document.addEventListener('touchcancel', onTouchEnd, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('touchstart', onTouchStart)
      document.removeEventListener('touchmove', onTouchMove)
      document.removeEventListener('touchend', onTouchEnd)
      document.removeEventListener('touchcancel', onTouchEnd)
    }
  }, [])
}
