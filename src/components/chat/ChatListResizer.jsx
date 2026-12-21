import { useEffect } from 'react'

const STORAGE_KEY = 'chat.listWidth'
// Same bounds as the --chat-list-track clamp in ChatPage.css, so a stored width is one the layout can show
const MIN_LIST_WIDTH = 230
const MIN_THREAD_WIDTH = 280

/**
 * The line between the conversation list and the thread (desktop): dragging it resizes the list, and the width is kept.
 * The width goes straight onto the shell's --chat-list-width while dragging, so the list and thread do not re-render.
 */
export default function ChatListResizer({ shellRef }) {
  useEffect(() => {
    const stored = Number(localStorage.getItem(STORAGE_KEY))
    if (stored) shellRef.current.style.setProperty('--chat-list-width', `${stored}px`)
  }, [shellRef])

  const startDrag = (event) => {
    if (event.button !== 0) return
    event.preventDefault()
    const handle = event.currentTarget
    const shell = shellRef.current
    const { left, width: shellWidth } = shell.getBoundingClientRect()
    let width = 0

    const move = (moveEvent) => {
      width = Math.round(Math.min(Math.max(moveEvent.clientX - left, MIN_LIST_WIDTH), shellWidth - MIN_THREAD_WIDTH))
      shell.style.setProperty('--chat-list-width', `${width}px`)
    }
    const end = () => {
      shell.classList.remove('is-resizing')
      handle.removeEventListener('pointermove', move)
      handle.removeEventListener('pointerup', end)
      handle.removeEventListener('pointercancel', end)
      if (width) localStorage.setItem(STORAGE_KEY, String(width))
    }

    handle.setPointerCapture(event.pointerId)
    shell.classList.add('is-resizing')
    handle.addEventListener('pointermove', move)
    handle.addEventListener('pointerup', end)
    handle.addEventListener('pointercancel', end)
  }

  return <div className="chat-shell__resizer" role="separator" aria-orientation="vertical" onPointerDown={startDrag} />
}
