import { useEffect } from 'react'
import { GripVertical } from 'lucide-react'
import './PaneResizer.css'

/**
 * The line between two panes side by side (desktop): dragging it resizes the left pane, and the width is kept under
 * storageKey. The width goes straight onto the container's --pane-width while dragging, so the panes do not re-render.
 * The container turns it into --pane-track with the same bounds (minWidth for the left pane, minRest for the right
 * one), so a stored width is one the layout can show; the line sits on --pane-track.
 */
export default function PaneResizer({ containerRef, storageKey, minWidth, minRest }) {
  useEffect(() => {
    const stored = Number(localStorage.getItem(storageKey))
    if (stored) containerRef.current.style.setProperty('--pane-width', `${stored}px`)
  }, [containerRef, storageKey])

  const startDrag = (event) => {
    if (event.button !== 0) return
    event.preventDefault()
    const handle = event.currentTarget
    const container = containerRef.current
    const { left, width: containerWidth } = container.getBoundingClientRect()
    let width = 0

    const move = (moveEvent) => {
      width = Math.round(Math.min(Math.max(moveEvent.clientX - left, minWidth), containerWidth - minRest))
      container.style.setProperty('--pane-width', `${width}px`)
    }
    const end = () => {
      container.classList.remove('is-resizing')
      handle.removeEventListener('pointermove', move)
      handle.removeEventListener('pointerup', end)
      handle.removeEventListener('pointercancel', end)
      if (width) localStorage.setItem(storageKey, String(width))
    }

    handle.setPointerCapture(event.pointerId)
    container.classList.add('is-resizing')
    handle.addEventListener('pointermove', move)
    handle.addEventListener('pointerup', end)
    handle.addEventListener('pointercancel', end)
  }

  return (
    <div className="pane-resizer" role="separator" aria-orientation="vertical" onPointerDown={startDrag}>
      <span className="pane-resizer__grip">
        <GripVertical size={12} />
      </span>
    </div>
  )
}
