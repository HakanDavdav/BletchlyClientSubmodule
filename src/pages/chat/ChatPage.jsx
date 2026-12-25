import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import BackButton from '../../components/common/BackButton'
import ChatBubbleIcon from '../../components/common/icons/ChatBubbleIcon'
import ChatConversationList from '../../components/chat/ChatConversationList'
import PaneResizer from '../../components/common/PaneResizer'
import ChatThread from '../../components/chat/ChatThread'
import NewChatModal from '../../components/chat/NewChatModal'
import { ChatCallOnboarding } from '../../components/room/HutOnboarding'
import { actorApi } from '../../api/actorApi'
import { chatApi } from '../../api/chatApi'
import { subscribeChatSignals } from '../../hooks/useRoomHub'
import useChatNavigation from '../../hooks/useChatNavigation'
import useChatThread from '../../hooks/useChatThread'
import useAuthStore from '../../store/authStore'
import useMyEntitiesStore from '../../store/myEntitiesStore'
import useRoomStore from '../../store/roomStore'
import { CHAT_PARAM, GROUP_PARAM, ROOM_PARAM } from '../../utils/chatDeck'
import { RoomScopeTypes } from '../../constants/enums'
import { appendChatMessage, messageFromSignal } from '../../utils/chatMessages'
import { otherMember } from '../../utils/groupName'
import { clearChatNotification } from '../../utils/pushNotifications'
import './ChatPage.css'

export default function ChatPage({ embedded = false, isOpen = true }) {
  const { t } = useTranslation()
  const { isLoggedIn, actorId } = useAuthStore()
  const queryClient = useQueryClient()
  const chatNav = useChatNavigation()
  const [searchParams] = useSearchParams()
  // The open chat is in the URL: &room=<roomId>, or for a person whose room is not known ?chat=<actorId> in the deck and
  // ?actorId= on the chat page
  const selectParam = embedded ? CHAT_PARAM : 'actorId'
  const routeRoomId = searchParams.get(ROOM_PARAM) || searchParams.get(GROUP_PARAM) || null
  const routeActorId = routeRoomId ? null : searchParams.get(selectParam) || null
  // A closing deck has already lost its URL: it keeps showing its chat until the slide is over
  const [closing, setClosing] = useState({ actorId: null, roomId: null })
  const selectedActorId = embedded && !isOpen ? closing.actorId : routeActorId
  const selectedRoomId = embedded && !isOpen ? closing.roomId : routeRoomId
  const hutOnboarded = useMyEntitiesStore((state) => Boolean(state.mySettings?.hutOnboardedAt))
  const stageOnboarding = useRoomStore((state) => state.onboarding)
  const [newChatOpen, setNewChatOpen] = useState(false)
  const [userQuery, setUserQuery] = useState('')
  const [debouncedUserQuery, setDebouncedUserQuery] = useState('')
  const selectedActorIdRef = useRef(selectedActorId)
  selectedActorIdRef.current = selectedActorId
  const selectedRoomIdRef = useRef(selectedRoomId)
  selectedRoomIdRef.current = selectedRoomId
  const isOpenRef = useRef(isOpen)
  isOpenRef.current = isOpen
  const shellRef = useRef(null)

  useEffect(() => {
    if (!embedded) return undefined
    if (isOpen) {
      setClosing({ actorId: routeActorId, roomId: routeRoomId })
      return undefined
    }
    const timer = setTimeout(() => setClosing({ actorId: null, roomId: null }), 300)
    return () => clearTimeout(timer)
  }, [embedded, isOpen, routeActorId, routeRoomId])

  // Açılan sohbetin bildirim panelindeki push bildirimini kaldır
  useEffect(() => {
    if (selectedRoomId && (!embedded || isOpen)) {
      clearChatNotification(selectedRoomId)
    }
  }, [selectedRoomId, embedded, isOpen])

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedUserQuery(userQuery.trim()), 300)
    return () => clearTimeout(timer)
  }, [userQuery])

  const conversationsQuery = useQuery({
    queryKey: ['chat', 'conversations'],
    queryFn: () => chatApi.loadMessageRoomList().then((response) => response.data?.data || []),
    enabled: isLoggedIn,
    staleTime: 15_000,
  })

  const { thread: roomThread, query: threadQuery } = useChatThread({
    queryKey: ['chat', 'room', selectedRoomId],
    loadPage: (page) => chatApi.loadMessageRoomMessages(selectedRoomId, page),
    enabled: isLoggedIn && Boolean(selectedRoomId),
    staleTime: 10_000,
  })

  // A person opened without a room: their profile tells who they are, and the room if there already is one
  const peerQuery = useQuery({
    queryKey: ['chat', 'peer', selectedActorId],
    queryFn: () => actorApi.getProfile(selectedActorId).then((response) => response.data?.data || null),
    enabled: isLoggedIn && Boolean(selectedActorId),
    staleTime: 0,
  })
  const peerRoomId = peerQuery.data?.messageRoomId

  // In the deck ?chat= stays (empty) so the deck stays open
  const roomChange = (roomId) => ({ [selectParam]: embedded ? '' : null, [ROOM_PARAM]: roomId, [GROUP_PARAM]: null })

  useEffect(() => {
    if (routeActorId && peerRoomId && isOpen) chatNav.replace(roomChange(peerRoomId))
  })

  let thread = null
  if (selectedRoomId) {
    // Until the messages arrive the list already knows who the chat is with
    const listRoom = conversationsQuery.data?.find(({ room }) => room.roomId === selectedRoomId)?.room
    thread = roomThread ?? (listRoom ? { room: listRoom, messages: [] } : null)
  } else if (selectedActorId && peerQuery.data) {
    thread = { room: { roomId: null, scopeType: RoomScopeTypes.direct, members: [peerQuery.data] }, messages: [] }
  }

  // &hut=setup: the first call's Hut setup takes the chat's place until the user is onboarded; the setup for an answered
  // ring or a Tribe Hut opens over the page instead
  const peer = thread?.room.scopeType === RoomScopeTypes.direct ? otherMember(thread.room, actorId) : null
  const inHutSetup = chatNav.hutSetup && !stageOnboarding && !hutOnboarded && Boolean(peer)

  const usersQuery = useQuery({
    queryKey: ['chat', 'users', debouncedUserQuery],
    queryFn: () =>
      chatApi.loadUsers(debouncedUserQuery).then((response) => response.data?.data || []),
    enabled: isLoggedIn && newChatOpen,
    staleTime: 10_000,
  })

  const markRead = useCallback(
    (roomId) => {
      chatApi
        .markRead(roomId)
        .then(() => queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] }))
        .catch(() => {})
    },
    [queryClient]
  )

  useEffect(() => {
    if (isOpen && selectedRoomId && threadQuery.data?.pages?.[0]) {
      markRead(selectedRoomId)
    }
  }, [isOpen, selectedRoomId, threadQuery.data?.pages, markRead])

  const appendMessage = useCallback(
    (message) => {
      appendChatMessage(queryClient, ['chat', 'room', message.roomId], message)
      queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] })
    },
    [queryClient]
  )

  const handleSignal = useCallback(
    (signal) => {
      if (signal?.type === 'chat_message_action') {
        queryClient.invalidateQueries({ queryKey: ['chat', 'room'] })
        queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] })
        return
      }

      appendMessage(messageFromSignal(signal))
      const openActorId = selectedActorIdRef.current
      if (isOpenRef.current && selectedRoomIdRef.current === signal.roomId) {
        if (signal.senderId !== actorId) markRead(signal.roomId)
      } else if (openActorId && !signal.groupId && (signal.senderId === openActorId || signal.recipientId === openActorId)) {
        // The first message was written while this person's empty chat was open: it has a room now
        queryClient.invalidateQueries({ queryKey: ['chat', 'peer', openActorId] })
      }
    },
    [actorId, appendMessage, markRead, queryClient]
  )

  useEffect(() => subscribeChatSignals(handleSignal), [handleSignal])

  // On the chat page opening a chat from the list is a history step and switching chats replaces it, so back leads to the
  // list. In the deck the list stays beside the chat: picking one is no step, back closes the deck.
  const select = (change) => {
    if (embedded || routeActorId || routeRoomId) chatNav.replace(change)
    else chatNav.push(change)
  }

  const handleSelectRoom = (roomId) => {
    setNewChatOpen(false)
    if (roomId !== routeRoomId) select(roomChange(roomId))
  }

  const handleSelectUser = (user) => {
    if (user.messageRoomId) {
      handleSelectRoom(user.messageRoomId)
      return
    }
    setNewChatOpen(false)
    if (user.actorId !== routeActorId) select({ [selectParam]: user.actorId, [ROOM_PARAM]: null, [GROUP_PARAM]: null })
  }

  const handleSend = async (content, replyToChatMessageId = null) => {
    if (selectedRoomId) {
      const response = await chatApi.sendMessage(selectedRoomId, content, replyToChatMessageId)
      appendMessage(response.data.data)
      return
    }
    // The first message opens the room
    const response = await chatApi.initializeDirectMessageRoom(selectedActorId, content, replyToChatMessageId)
    appendMessage(response.data.data)
    chatNav.replace(roomChange(response.data.data.roomId))
  }

  const conversations = useMemo(
    () => conversationsQuery.data || [],
    [conversationsQuery.data]
  )

  if (!isLoggedIn) {
    return (
      <div className="chat-page chat-page--auth">
        <div className="chat-page__auth">
          <div className="chat-thread__empty-icon">
            <ChatBubbleIcon size={28} color="var(--color-primary)" />
          </div>
          <h2>{t('chat.login_required')}</h2>
          <p>{t('chat.login_required_desc')}</p>
          <Link className="btn btn-primary" to="/login">
            {t('common.login')}
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className={`chat-page${embedded ? ' chat-page--embedded' : ''}`}>
      <div className="chat-page__header-row">
        <BackButton style={{ marginBottom: 0 }} />
      </div>

      {inHutSetup ? (
        <div className="chat-shell chat-shell--hut-setup">
          <ChatCallOnboarding peer={peer} />
        </div>
      ) : (
        <div ref={shellRef} className={`chat-shell${selectedActorId || selectedRoomId ? ' has-selection' : ''}`}>
          <ChatConversationList
            conversations={conversations}
            currentActorId={actorId}
            selectedActorId={selectedActorId}
            selectedRoomId={selectedRoomId}
            onSelect={handleSelectRoom}
            onNewChat={() => setNewChatOpen(true)}
            loading={conversationsQuery.isLoading}
          />
          <ChatThread
            key={selectedRoomId || selectedActorId || 'none'}
            chatKey={selectedRoomId || selectedActorId}
            thread={thread}
            currentActorId={actorId}
            loading={selectedRoomId ? threadQuery.isLoading : peerQuery.isLoading}
            hasMore={threadQuery.hasNextPage}
            loadingOlder={threadQuery.isFetchingNextPage}
            onLoadOlder={() => threadQuery.fetchNextPage()}
            onSend={handleSend}
          />
          <PaneResizer containerRef={shellRef} storageKey="chat.listWidth" minWidth={230} minRest={280} />
        </div>
      )}

      <NewChatModal
        open={newChatOpen}
        onClose={() => setNewChatOpen(false)}
        onSelect={handleSelectUser}
        users={usersQuery.data || []}
        loading={usersQuery.isLoading}
        query={userQuery}
        setQuery={setUserQuery}
      />
    </div>
  )
}
