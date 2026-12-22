import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Reply, Send, Smile, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import ChatEmojiPicker from './ChatEmojiPicker'
import TwemojiText from '../common/TwemojiText'
import useIsMobile from '../../hooks/useIsMobile'

const CARET_MARGIN = 6

export default function ChatComposer({ chatKey, onSend, autoFocus, replyTo, onCancelReply }) {
  const { t } = useTranslation()
  const isMobile = useIsMobile()
  const [value, setValue] = useState('')
  const [caret, setCaret] = useState(0)
  const [focused, setFocused] = useState(false)
  const [sending, setSending] = useState(false)
  const [emojiOpen, setEmojiOpen] = useState(false)
  const textareaRef = useRef(null)
  const fieldRef = useRef(null)
  const caretRef = useRef(null)
  const composerRef = useRef(null)

  useEffect(() => {
    setValue('')
    setCaret(0)
    setSending(false)
    setEmojiOpen(false)
    if (autoFocus && !isMobile && textareaRef.current) textareaRef.current.focus()
  }, [chatKey, isMobile, autoFocus])

  useEffect(() => {
    if (replyTo && textareaRef.current) textareaRef.current.focus()
  }, [replyTo])

  // On the chat page the Hut bar floats above the composer (room.css): it reads how far the composer's top is from the
  // bottom of the window, which changes as the text grows or the keyboard opens
  useLayoutEffect(() => {
    const composer = composerRef.current
    if (!composer.closest('.chat-page:not(.chat-page--embedded)')) return undefined
    const root = document.documentElement
    const update = () =>
      root.style.setProperty('--chat-composer-lift', `${Math.round(window.innerHeight - composer.getBoundingClientRect().top)}px`)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(composer)
    window.addEventListener('resize', update)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', update)
      root.style.removeProperty('--chat-composer-lift')
    }
  }, [])

  // The field scrolls once the text is taller than it: keep the line being written in view
  useLayoutEffect(() => {
    if (!caretRef.current) return
    const field = fieldRef.current
    const fieldBox = field.getBoundingClientRect()
    const caretBox = caretRef.current.getBoundingClientRect()
    if (caretBox.bottom > fieldBox.bottom) field.scrollTop += caretBox.bottom - fieldBox.bottom + CARET_MARGIN
    else if (caretBox.top < fieldBox.top) field.scrollTop -= fieldBox.top - caretBox.top + CARET_MARGIN
  }, [value, caret, focused])

  useEffect(() => {
    if (!emojiOpen) return undefined

    const handlePointerDown = (event) => {
      if (composerRef.current && !composerRef.current.contains(event.target)) {
        setEmojiOpen(false)
      }
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setEmojiOpen(false)
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [emojiOpen])

  const submit = async () => {
    const content = value.trim()
    if (!content || sending) return
    setSending(true)
    try {
      await onSend(content, replyTo?.chatMessageId || null)
      setValue('')
      setCaret(0)
      setEmojiOpen(false)
    } catch (err) {
      toast.error(err?.message || t('chat.send_failed'))
    } finally {
      setSending(false)
    }
  }

  const insertEmoji = (emoji) => {
    const textarea = textareaRef.current
    const start = textarea?.selectionStart ?? value.length
    const end = textarea?.selectionEnd ?? value.length
    const nextValue = `${value.slice(0, start)}${emoji}${value.slice(end)}`
    const nextCaret = start + emoji.length
    setValue(nextValue)
    setCaret(nextCaret)
    setEmojiOpen(false)

    requestAnimationFrame(() => {
      if (!textarea) return
      textarea.focus()
      textarea.setSelectionRange(nextCaret, nextCaret)
    })
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      submit()
    }
  }

  // The box around the text and buttons belongs to the text field: a click on its empty parts starts writing
  const focusInput = (event) => {
    if (event.target !== event.currentTarget) return
    event.preventDefault()
    textareaRef.current.focus()
  }

  const isDisabled = sending || !value.trim()
  const showPlaceholder = !value && !focused

  return (
    <div className="chat-composer" ref={composerRef}>
      {replyTo && (
        <div className="chat-composer__reply">
          <Reply size={14} />
          <div className="chat-composer__reply-body">
            <strong>
              {replyTo.senderActorId
                ? t('chat.replying_to', {
                    name: replyTo.senderProfileName || t('chat.user'),
                  })
                : t('chat.reply')}
            </strong>
            <span>{replyTo.content || t('chat.message_deleted')}</span>
          </div>
          <button
            type="button"
            className="chat-composer__reply-cancel"
            onClick={onCancelReply}
            aria-label={t('chat.cancel_reply')}
          >
            <X size={14} />
          </button>
        </div>
      )}
      {emojiOpen && <ChatEmojiPicker onSelect={insertEmoji} />}
      <div className="chat-composer__row" onMouseDown={focusInput}>
        <div className="chat-composer__field" ref={fieldRef}>
          <div className="chat-composer__text">
            <div className={`chat-composer__ghost${showPlaceholder ? ' is-placeholder' : ''}`} aria-hidden="true">
              {showPlaceholder && t('chat.message_placeholder')}
              <TwemojiText text={value.slice(0, caret)} />
              {focused && <span ref={caretRef} className="chat-composer__caret" />}
              <TwemojiText text={value.slice(caret)} />
              {/* Zero-width space: an empty last line keeps its height */}
              {'\u200B'}
            </div>
            <textarea
              ref={textareaRef}
              className="chat-composer__input"
              value={value}
              onChange={(event) => {
                setValue(event.target.value)
                setCaret(event.target.selectionEnd)
              }}
              onSelect={(event) => setCaret(event.target.selectionEnd)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onKeyDown={handleKeyDown}
              rows={1}
              aria-label={t('chat.message_placeholder')}
            />
          </div>
        </div>
        <span className="form-field-hint chat-composer__hint">{t('chat.bots_unavailable')}</span>
        <button
          type="button"
          className="chat-composer__emoji-btn"
          onClick={() => setEmojiOpen((open) => !open)}
          aria-label={t('chat.emoji_picker')}
          title={t('chat.emoji_picker')}
          aria-expanded={emojiOpen}
        >
          <Smile size={20} />
        </button>
        <button
          type="button"
          className="chat-composer__send"
          onClick={submit}
          disabled={isDisabled}
          aria-label={t('chat.send')}
        >
          {sending ? <div className="spinner spinner-sm" /> : <Send size={16} className="chat-composer__send-icon" />}
        </button>
      </div>
    </div>
  )
}
