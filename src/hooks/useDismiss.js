import { useEffect, useRef } from 'react'

/**
 * Closes a popover on Escape or on a press outside it. Returns the ref for the popover; anchorRef is the element that
 * opens it, whose presses are left to its own handlers.
 */
export default function useDismiss(anchorRef, onDismiss) {
  const panelRef = useRef(null)
  const dismissRef = useRef(onDismiss)

  useEffect(() => {
    dismissRef.current = onDismiss
  })

  useEffect(() => {
    const onPointerDown = (event) => {
      if (panelRef.current?.contains(event.target) || anchorRef.current?.contains(event.target)) return
      dismissRef.current()
    }
    const onKeyDown = (event) => {
      if (event.key === 'Escape') dismissRef.current()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [anchorRef])

  return panelRef
}
