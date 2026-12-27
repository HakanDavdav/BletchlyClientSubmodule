import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { MoreHorizontal, Phone, PhoneMissed, Pin, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import ActorAvatar from '../actor/ActorAvatar'
import BlockActorModal from '../actor/BlockActorModal'
import ChatComposer from './ChatComposer'
import ChatMessageMenu from './ChatMessageMenu'
import InfiniteScrollStatus from '../common/InfiniteScrollStatus'
import useInfiniteScroll from '../../hooks/useInfiniteScroll'
import TwemojiText from '../common/TwemojiText'
import ChatBubbleIcon from '../common/icons/ChatBubbleIcon'
import BotIcon from '../common/icons/BotIcon'
import { chatApi } from '../../api/chatApi'
import { buildReportMessage } from '../../utils/contentActions'
import { formatDateLong, formatTimeOnly } from '../../utils/formatDate'
import { ChatMessageKinds } from '../../constants/enums'
import '../../pages/chat/ChatPage.css'

function getActionErrorMessage(err, t) {
  return (
    err?.errors?.[0]?.description ||
    err?.response?.data?.errors?.[0]?.description ||
    err?.message ||
    t('chat.action_failed')
  )
}

function formatCallDuration(seconds) {
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  return minutes >= 60
    ? `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}:${String(rest).padStart(2, '0')}`
    : `${minutes}:${String(rest).padStart(2, '0')}`
}

function dayKey(value) {
  const date = new Date(value)
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

/**
 * A chat's messages with everything around them: the pinned message, older pages, each message's menu and the composer.
 * Private chats and Hut chats are both made of it; the header above it is theirs.
 *
 * chatKey tells chats apart: the draft, the reply and the scroll position belong to one of them.
 * showSenders writes who is speaking over the others' messages. onChanged runs after a message was pinned, starred or deleted.
 * canWrite false leaves the reading: no composer, reply or pin.
 */
export default function ChatMessagePane({
  chatKey,
  thread,
  currentActorId,
  loading,
  hasMore,
  loadingOlder,
  onLoadOlder,
  onSend,
  onChanged,
  showSenders = false,
  autoFocus = true,
  emptyHint = null,
  canWrite = true,
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const scrollRef = useRef(null)
  const previousScrollHeightRef = useRef(0)
  const previousScrollTopRef = useRef(0)
  const nearBottomRef = useRef(true)
  const previousChatRef = useRef(null)
  const messages = thread?.messages || []
  const [replyTo, setReplyTo] = useState(null)
  const [menuState, setMenuState] = useState(null)
  const [actorToBlock, setActorToBlock] = useState(null)
  const [pendingJumpId, setPendingJumpId] = useState(null)
  const [highlightedId, setHighlightedId] = useState(null)
  const pinnedMessage = thread?.pinnedMessage

  const lastMessageId = messages[messages.length - 1]?.chatMessageId

  const { sentinelRef: loadOlderRef, isWaiting: isWaitingOlder } = useInfiniteScroll({
    hasNextPage: hasMore,
    isFetchingNextPage: loadingOlder,
    fetchNextPage: onLoadOlder,
    rootRef: scrollRef,
    rootMargin: '150px',
    enabled: messages.length > 0,
  })

  useEffect(() => {
    if (!loadingOlder) return
    const element = scrollRef.current
    if (!element) return
    previousScrollHeightRef.current = element.scrollHeight
    previousScrollTopRef.current = element.scrollTop
  }, [loadingOlder])

  useLayoutEffect(() => {
    const element = scrollRef.current
    if (!element) return
    if (!previousScrollHeightRef.current) return
    const delta = element.scrollHeight - previousScrollHeightRef.current
    if (delta > 0) element.scrollTop = previousScrollTopRef.current + delta
    previousScrollHeightRef.current = 0
  }, [thread?.messages, loadingOlder])

  useLayoutEffect(() => {
    const element = scrollRef.current
    if (!element) return
    const chatChanged = previousChatRef.current !== chatKey
    previousChatRef.current = chatKey
    if (chatChanged || nearBottomRef.current) {
      element.scrollTop = element.scrollHeight
    }
  }, [lastMessageId, chatKey])

  // The messages area gets shorter as the composer grows: stay at the newest message
  useEffect(() => {
    const element = scrollRef.current
    if (!element) return undefined
    const observer = new ResizeObserver(() => {
      if (nearBottomRef.current) element.scrollTop = element.scrollHeight
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [chatKey])

  useEffect(() => {
    setReplyTo(null)
    setMenuState(null)
    setPendingJumpId(null)
    setHighlightedId(null)
  }, [chatKey])

  // Jump to the pinned message: scroll when it is loaded, otherwise load older pages until it is.
  useEffect(() => {
    if (!pendingJumpId) return
    const list = scrollRef.current
    const element = list?.querySelector(`[data-message-id="${pendingJumpId}"]`)
    if (element) {
      // Only the messages scroll: scrollIntoView would move the page under the Hut as well
      const offset = element.getBoundingClientRect().top - list.getBoundingClientRect().top
      list.scrollBy({ top: offset - (list.clientHeight - element.offsetHeight) / 2, behavior: 'smooth' })
      setHighlightedId(pendingJumpId)
      setPendingJumpId(null)
      return
    }
    if (loadingOlder) return
    if (!hasMore) {
      setPendingJumpId(null)
      return
    }
    onLoadOlder()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingJumpId, messages.length, loadingOlder, hasMore])

  useEffect(() => {
    if (!highlightedId) return
    const timer = setTimeout(() => setHighlightedId(null), 1600)
    return () => clearTimeout(timer)
  }, [highlightedId])

  const handleScroll = () => {
    const element = scrollRef.current
    if (!element) return
    nearBottomRef.current =
      element.scrollHeight - element.scrollTop - element.clientHeight < 100
  }

  const closeMenu = () => setMenuState(null)

  const handleReply = (message) => {
    setReplyTo({
      chatMessageId: message.chatMessageId,
      senderActorId: message.senderActorId,
      senderProfileName:
        message.senderActorId === currentActorId
          ? t('chat.you')
          : message.senderProfileName || t('chat.user'),
      content: message.isDeleted ? t('chat.message_deleted') : message.content,
    })
    closeMenu()
  }

  const handleCopy = async (message) => {
    try {
      await navigator.clipboard.writeText(message.content)
      toast.success(t('chat.copy_success'))
    } catch {
      toast.error(t('chat.copy_failed'))
    }
    closeMenu()
  }

  const handleFavorite = async (message) => {
    try {
      const response = await chatApi.toggleFavorite(message.chatMessageId)
      const isFavorited = response?.data?.data
      toast.success(
        isFavorited
          ? t('chat.favorite_added')
          : t('chat.favorite_removed')
      )
      onChanged()
    } catch (err) {
      toast.error(getActionErrorMessage(err, t))
    }
    closeMenu()
  }

  const handlePin = async (message) => {
    try {
      const response = await chatApi.pinMessage(message.chatMessageId)
      const isPinned = response?.data?.data
      toast.success(
        isPinned
          ? t('chat.pinned')
          : t('chat.unpinned')
      )
      onChanged()
    } catch (err) {
      toast.error(getActionErrorMessage(err, t))
    }
    closeMenu()
  }

  const handleDelete = async (message) => {
    closeMenu()
    if (!window.confirm(t('chat.delete_confirm'))) return
    try {
      await chatApi.deleteMessage(message.chatMessageId)
      if (replyTo?.chatMessageId === message.chatMessageId) setReplyTo(null)
      toast.success(t('chat.deleted'))
      onChanged()
    } catch (err) {
      toast.error(getActionErrorMessage(err, t))
    }
  }

  const handleReport = (message) => {
    closeMenu()
    navigate('/contact', {
      state: {
        reportMessage: buildReportMessage({
          contentItemId: message.chatMessageId,
          contentType: 'chat',
        }),
      },
    })
  }

  const handleSend = async (content, replyToChatMessageId) => {
    nearBottomRef.current = true
    await onSend(content, replyToChatMessageId)
    setReplyTo(null)
  }

  return (
    <>
      <div className="chat-thread__bg-bot" aria-hidden="true">
        <BotIcon size={180} />
      </div>
      {pinnedMessage && (
        <div className="chat-thread__pinned">
          <button
            type="button"
            className="chat-thread__pinned-jump"
            onClick={() => setPendingJumpId(pinnedMessage.chatMessageId)}
          >
            <Pin size={14} className="chat-thread__pinned-icon" />
            <span className="chat-thread__pinned-body">
              <span className="chat-thread__pinned-label">{t('chat.pinned_message')}</span>
              <span className="chat-thread__pinned-text"><TwemojiText text={pinnedMessage.content} /></span>
            </span>
          </button>
          {canWrite && (
            <button
              type="button"
              className="chat-thread__pinned-close"
              onClick={() => handlePin(pinnedMessage)}
              aria-label={t('chat.unpin')}
              title={t('chat.unpin')}
            >
              <X size={14} />
            </button>
          )}
        </div>
      )}

      <div className="chat-thread__messages" ref={scrollRef} onScroll={handleScroll}>
        {messages.length > 0 && (
          <>
            <div ref={loadOlderRef} style={{ height: 1 }} />
            <div className="chat-thread__older-status">
              <InfiniteScrollStatus
                isFetching={loadingOlder || isWaitingOlder}
                hasNextPage={hasMore}
                hasItems={messages.length > 0}
              />
            </div>
          </>
        )}
        {loading ? (
          <div className="chat-thread__loading">
            <div className="spinner spinner-md" />
          </div>
        ) : messages.length === 0 ? (
          <div className="chat-thread__empty chat-thread__empty--inline">
            <div className="chat-thread__empty-icon">
              <ChatBubbleIcon size={24} color="var(--color-primary)" />
            </div>
            <h2>{t('common.nothing_here_yet')}</h2>
            {emptyHint && <p>{emptyHint}</p>}
          </div>
        ) : (
          messages.map((message, index) => {
            const isMine = message.senderActorId === currentActorId
            // A call log stands on the caller's side as plain text: no bubble, no actions
            const isCall = message.kind !== ChatMessageKinds.Text
            const isMissed = message.kind === ChatMessageKinds.CallMissed
            const previous = messages[index - 1]
            const showDay = !previous || dayKey(previous.createdAt) !== dayKey(message.createdAt)
            const showSender =
              showSenders && !isMine && (showDay || previous.senderActorId !== message.senderActorId)
            return (
              <div key={message.chatMessageId} data-message-id={message.chatMessageId}>
                {showDay && (
                  <div className="chat-thread__day">
                    <span className="date-text">{formatDateLong(message.createdAt)}</span>
                  </div>
                )}
                <div className={`chat-message${isMine ? ' is-mine' : ''}${message.isDeleted ? ' is-deleted' : ''}`}>
                  {!isMine && (
                    <ActorAvatar
                      profileName={message.senderProfileName}
                      imageUrl={message.senderImageUrl}
                      discriminator="User"
                      actorId={message.senderActorId}
                      size="sm"
                      hideBadge
                    />
                  )}
                  <span className="chat-message__time date-text">
                    {message.isPinned && (
                      <Pin size={11} className="chat-message__pin" aria-label={t('chat.pinned_message')} />
                    )}
                    {formatTimeOnly(message.createdAt)}
                  </span>
                  <div className="chat-message__bubble-wrap">
                    {!message.isDeleted && !isCall && (
                      <button
                        type="button"
                        className="chat-message__more"
                        onClick={(event) => {
                          event.stopPropagation()
                          const anchor = event.currentTarget
                          // A second press on the same button closes the menu
                          setMenuState((current) => (current?.anchor === anchor ? null : { message, isMine, anchor }))
                        }}
                        aria-label={t('chat.message_actions')}
                      >
                        <MoreHorizontal size={14} />
                      </button>
                    )}
                    {isCall ? (
                      <p className={`chat-message__call${isMissed ? ' is-missed' : ''}`}>
                        {isMissed ? <PhoneMissed size={14} /> : <Phone size={14} />}
                        {isMissed
                          ? t('hut.call_missed')
                          : t('hut.call_ended', { duration: formatCallDuration(message.callDurationSeconds ?? 0) })}
                      </p>
                    ) : (
                      <div className={`chat-message__bubble${highlightedId === message.chatMessageId ? ' is-highlighted' : ''}`}>
                        {showSender && <strong className="chat-message__sender">{message.senderProfileName}</strong>}
                        {message.replyToChatMessageId && (
                          <div className="chat-message__reply-quote">
                            <strong>
                              {message.replyToSenderProfileName ||
                                (message.replyToSenderActorId === currentActorId
                                  ? t('chat.you')
                                  : t('chat.user'))}
                            </strong>
                            <span>
                              {message.replyToContent
                                ? <TwemojiText text={message.replyToContent} />
                                : t('chat.message_deleted')}
                            </span>
                          </div>
                        )}
                        {message.isDeleted ? (
                          <p className="chat-message__deleted-text">{t('chat.message_deleted')}</p>
                        ) : (
                          <p><TwemojiText text={message.content} /></p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>

      {canWrite && (
        <ChatComposer
          chatKey={chatKey}
          onSend={handleSend}
          autoFocus={autoFocus}
          replyTo={replyTo}
          onCancelReply={() => setReplyTo(null)}
        />
      )}

      {menuState && (
        <ChatMessageMenu
          anchor={menuState.anchor}
          message={menuState.message}
          isMine={menuState.isMine}
          onClose={closeMenu}
          onReply={canWrite ? () => handleReply(menuState.message) : null}
          onCopy={() => handleCopy(menuState.message)}
          onFavorite={() => handleFavorite(menuState.message)}
          onPin={canWrite ? () => handlePin(menuState.message) : null}
          onDelete={() => handleDelete(menuState.message)}
          onReport={() => handleReport(menuState.message)}
          onBlock={() => {
            closeMenu()
            setActorToBlock({
              actorId: menuState.message.senderActorId,
              profileName: menuState.message.senderProfileName,
            })
          }}
        />
      )}

      <BlockActorModal actor={actorToBlock} isOpen={Boolean(actorToBlock)} onClose={() => setActorToBlock(null)} />
    </>
  )
}
