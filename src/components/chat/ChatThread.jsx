import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, MoreHorizontal, Phone, PhoneMissed, Pin, X } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import ActorAvatar from '../actor/ActorAvatar'
import ActorMinimalCard from '../actor/ActorMinimalCard'
import ChatComposer from './ChatComposer'
import ChatMessageMenu from './ChatMessageMenu'
import InfiniteScrollStatus from '../common/InfiniteScrollStatus'
import useInfiniteScroll from '../../hooks/useInfiniteScroll'
import useChatNavigation from '../../hooks/useChatNavigation'
import TwemojiText from '../common/TwemojiText'
import ChatBubbleIcon from '../common/icons/ChatBubbleIcon'
import BotIcon from '../common/icons/BotIcon'
import { chatApi } from '../../api/chatApi'
import { buildReportMessage } from '../../utils/contentActions'
import { formatDateLong, formatTimeOnly } from '../../utils/formatDate'
import HutIcon from '../room/HutIcon'
import RoomJoinBanner from '../room/RoomJoinBanner'
import useRoomStore from '../../store/roomStore'
import useMyEntitiesStore from '../../store/myEntitiesStore'
import { startChatCall } from '../../utils/livekitRoom'
import { ChatMessageKinds, RoomScopeTypes } from '../../constants/enums'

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

export default function ChatThread({
  thread,
  targetActorId,
  currentActorId,
  loading,
  hasMore,
  loadingOlder,
  onLoadOlder,
  onSend,
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const chatNav = useChatNavigation()
  const queryClient = useQueryClient()
  const scrollRef = useRef(null)
  const previousScrollHeightRef = useRef(0)
  const previousScrollTopRef = useRef(0)
  const nearBottomRef = useRef(true)
  const previousTargetRef = useRef(null)
  const messages = thread?.messages || []
  const otherActor = thread?.otherActor
  // Already talking with this person: the call button brings the call screen back. Calling again would reconnect,
  // and the other side, alone for that moment, would leave the call.
  const inCallWithPeer = useRoomStore(
    (state) => state.status !== 'idle' && state.scopeType === RoomScopeTypes.chat && state.peerActorId === otherActor?.actorId
  )
  const openCallView = useRoomStore((state) => state.openView)
  const hutOnboarded = useMyEntitiesStore((state) => Boolean(state.mySettings?.hutOnboardedAt))
  const [replyTo, setReplyTo] = useState(null)
  const [menuState, setMenuState] = useState(null)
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
    enabled: Boolean(targetActorId) && messages.length > 0,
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
    const targetChanged = previousTargetRef.current !== targetActorId
    previousTargetRef.current = targetActorId
    if (targetChanged || nearBottomRef.current) {
      element.scrollTop = element.scrollHeight
    }
  }, [lastMessageId, targetActorId])

  useEffect(() => {
    setReplyTo(null)
    setMenuState(null)
    setPendingJumpId(null)
    setHighlightedId(null)
  }, [targetActorId])

  // Jump to the pinned message: scroll when it is loaded, otherwise load older pages until it is.
  useEffect(() => {
    if (!pendingJumpId) return
    const element = scrollRef.current?.querySelector(`[data-message-id="${pendingJumpId}"]`)
    if (element) {
      element.scrollIntoView({ block: 'center', behavior: 'smooth' })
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

  const invalidateThread = () => {
    queryClient.invalidateQueries({ queryKey: ['chat', 'thread', targetActorId] })
    queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] })
  }

  const closeMenu = () => setMenuState(null)

  const handleReply = (message) => {
    setReplyTo({
      chatMessageId: message.chatMessageId,
      senderActorId: message.senderActorId,
      senderProfileName:
        message.senderActorId === currentActorId
          ? t('chat.you')
          : otherActor?.profileName || t('chat.user'),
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
      invalidateThread()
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
      invalidateThread()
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
      invalidateThread()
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

  // Before the first call the Hut setup takes the chat's place (a step back closes it); after that the call starts at once
  const handleCall = () => {
    if (inCallWithPeer) openCallView()
    else if (hutOnboarded) startChatCall(otherActor)
    else chatNav.openHutSetup()
  }

  if (!targetActorId) {
    return (
      <section className="chat-thread chat-thread--empty">
        <div className="chat-thread__empty-bot" aria-hidden="true">
          <BotIcon size={120} />
        </div>
      </section>
    )
  }

  return (
    <section className="chat-thread">
      <div className="chat-thread__bg-bot" aria-hidden="true">
        <BotIcon size={180} />
      </div>
      <header className="chat-thread__header">
        <button type="button" className="chat-thread__back" onClick={chatNav.back} aria-label={t('common.go_back')}>
          <ArrowLeft size={18} />
        </button>
        {otherActor ? (
          <Link to={`/profile?actorId=${otherActor.actorId}`} className="chat-thread__identity">
            <ActorMinimalCard
              actor={otherActor}
              clickable={false}
              showHierarchyBtn={false}
              showMemoryMapBtn={false}
              showEditBtn={false}
              showPremiumBtn={false}
              showPoint={false}
              chipStyle={{ maxWidth: '100%' }}
              nameMaxWidth="24ch"
            />
            <span className="chat-thread__identity-sub">{t('chat.private_chat')}</span>
          </Link>
        ) : (
          <div className="chat-thread__identity">
            <span className="chat-thread__identity-sub">{t('chat.private_chat')}</span>
          </div>
        )}
        {otherActor && otherActor.discriminator !== 'Bot' && (
          <button
            type="button"
            className="btn-icon chat-thread__call-btn"
            onClick={handleCall}
            aria-label={inCallWithPeer ? t('hut.return_to_call') : t('hut.call')}
            title={inCallWithPeer ? t('hut.return_to_call') : t('hut.call')}
          >
            <HutIcon size={26} />
            <Phone size={9} className="chat-thread__call-phone" fill="currentColor" strokeWidth={0} />
          </button>
        )}
      </header>

      {thread?.chatConversationId && (
        <RoomJoinBanner conversationId={thread.chatConversationId} peer={otherActor} onJoin={handleCall} />
      )}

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
          <button
            type="button"
            className="chat-thread__pinned-close"
            onClick={() => handlePin(pinnedMessage)}
            aria-label={t('chat.unpin')}
            title={t('chat.unpin')}
          >
            <X size={14} />
          </button>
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
          </div>
        ) : (
          messages.map((message, index) => {
            const isMine = message.senderActorId === currentActorId
            // A call log is a message from the caller: same bubble, no actions
            const isCall = message.kind !== ChatMessageKinds.Text
            const isMissed = message.kind === ChatMessageKinds.CallMissed
            const previous = messages[index - 1]
            const showDay = !previous || dayKey(previous.createdAt) !== dayKey(message.createdAt)
            return (
              <div key={message.chatMessageId} data-message-id={message.chatMessageId}>
                {showDay && (
                  <div className="chat-thread__day">
                    <span className="date-text">{formatDateLong(message.createdAt)}</span>
                  </div>
                )}
                <div className={`chat-message${isMine ? ' is-mine' : ''}${message.isDeleted ? ' is-deleted' : ''}`}>
                  {!isMine && otherActor && (
                    <ActorAvatar
                      profileName={otherActor.profileName}
                      imageUrl={otherActor.imageUrl}
                      discriminator={otherActor.discriminator || 'User'}
                      actorId={otherActor.actorId}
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
                          setMenuState({
                            message,
                            isMine,
                            anchorRect: event.currentTarget.getBoundingClientRect(),
                          })
                        }}
                        aria-label={t('chat.message_actions')}
                      >
                        <MoreHorizontal size={14} />
                      </button>
                    )}
                    <div className={`chat-message__bubble${highlightedId === message.chatMessageId ? ' is-highlighted' : ''}`}>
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
                      {isCall ? (
                        <p className={`chat-message__call${isMissed ? ' is-missed' : ''}`}>
                          {isMissed ? <PhoneMissed size={14} /> : <Phone size={14} />}
                          {isMissed
                            ? t('hut.call_missed')
                            : t('hut.call_ended', { duration: formatCallDuration(message.callDurationSeconds ?? 0) })}
                        </p>
                      ) : message.isDeleted ? (
                        <p className="chat-message__deleted-text">{t('chat.message_deleted')}</p>
                      ) : (
                        <p><TwemojiText text={message.content} /></p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>

      <ChatComposer
        targetActorId={targetActorId}
        onSend={handleSend}
        disabled={!targetActorId}
        replyTo={replyTo}
        onCancelReply={() => setReplyTo(null)}
      />

      {menuState && (
        <ChatMessageMenu
          anchorRect={menuState.anchorRect}
          message={menuState.message}
          isMine={menuState.isMine}
          onClose={closeMenu}
          onReply={() => handleReply(menuState.message)}
          onCopy={() => handleCopy(menuState.message)}
          onFavorite={() => handleFavorite(menuState.message)}
          onPin={() => handlePin(menuState.message)}
          onDelete={() => handleDelete(menuState.message)}
          onReport={() => handleReport(menuState.message)}
        />
      )}

    </section>
  )
}
