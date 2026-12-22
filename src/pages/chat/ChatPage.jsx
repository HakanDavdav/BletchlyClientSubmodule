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
import { chatApi } from '../../api/chatApi'
import { useChatHub } from '../../hooks/useChatHub'
import useChatNavigation from '../../hooks/useChatNavigation'
import useChatThread from '../../hooks/useChatThread'
import useAuthStore from '../../store/authStore'
import useMyEntitiesStore from '../../store/myEntitiesStore'
import useRoomStore from '../../store/roomStore'
import { CHAT_PARAM, GROUP_PARAM } from '../../utils/chatDeck'
import { appendChatMessage, messageFromSignal } from '../../utils/chatMessages'
import { clearChatNotification } from '../../utils/pushNotifications'
import './ChatPage.css'

export default function ChatPage({ embedded = false, isOpen = true }) {
  const { t } = useTranslation()
  const { isLoggedIn, actorId } = useAuthStore()
  const queryClient = useQueryClient()
  const chatNav = useChatNavigation()
  const [searchParams] = useSearchParams()
  // The open chat is in the URL: ?chat=<actorId> in the deck, ?actorId= on the chat page, &group=<groupId> for a group
  const selectParam = embedded ? CHAT_PARAM : 'actorId'
  const routeGroupId = searchParams.get(GROUP_PARAM) || null
  const routeActorId = routeGroupId ? null : searchParams.get(selectParam) || null
  // A closing deck has already lost its URL: it keeps showing its chat until the slide is over
  const [closing, setClosing] = useState({ actorId: null, groupId: null })
  const selectedActorId = embedded && !isOpen ? closing.actorId : routeActorId
  const selectedGroupId = embedded && !isOpen ? closing.groupId : routeGroupId
  const hutOnboarded = useMyEntitiesStore((state) => Boolean(state.mySettings?.hutOnboardedAt))
  const stageOnboarding = useRoomStore((state) => state.onboarding)
  const [newChatOpen, setNewChatOpen] = useState(false)
  const [userQuery, setUserQuery] = useState('')
  const [debouncedUserQuery, setDebouncedUserQuery] = useState('')
  const selectedActorIdRef = useRef(selectedActorId)
  selectedActorIdRef.current = selectedActorId
  const selectedGroupIdRef = useRef(selectedGroupId)
  selectedGroupIdRef.current = selectedGroupId
  const isOpenRef = useRef(isOpen)
  isOpenRef.current = isOpen
  const shellRef = useRef(null)

  useEffect(() => {
    if (!embedded) return undefined
    if (isOpen) {
      setClosing({ actorId: routeActorId, groupId: routeGroupId })
      return undefined
    }
    const timer = setTimeout(() => setClosing({ actorId: null, groupId: null }), 300)
    return () => clearTimeout(timer)
  }, [embedded, isOpen, routeActorId, routeGroupId])

  // Açılan sohbetin bildirim panelindeki push bildirimini kaldır
  useEffect(() => {
    const conversationKey = selectedGroupId || selectedActorId
    if (conversationKey && (!embedded || isOpen)) {
      clearChatNotification(conversationKey)
    }
  }, [selectedActorId, selectedGroupId, embedded, isOpen])

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedUserQuery(userQuery.trim()), 300)
    return () => clearTimeout(timer)
  }, [userQuery])

  const conversationsQuery = useQuery({
    queryKey: ['chat', 'conversations'],
    queryFn: () => chatApi.loadConversations().then((response) => response.data?.data || []),
    enabled: isLoggedIn,
    staleTime: 15_000,
  })

  const { thread, query: threadQuery } = useChatThread({
    queryKey: ['chat', 'thread', selectedActorId],
    loadPage: (page) => chatApi.loadThread(selectedActorId, page),
    enabled: isLoggedIn && Boolean(selectedActorId),
    staleTime: 10_000,
  })

  const { thread: groupThread, query: groupThreadQuery } = useChatThread({
    queryKey: ['chat', 'group', selectedGroupId],
    loadPage: (page) => chatApi.loadGroupThread(selectedGroupId, page),
    enabled: isLoggedIn && Boolean(selectedGroupId),
    staleTime: 10_000,
  })

  // &hut=setup: the first call's Hut setup takes the chat's place until the user is onboarded; the setup for an answered
  // ring or a Tribe Hut opens over the page instead
  const inHutSetup = chatNav.hutSetup && !stageOnboarding && !hutOnboarded && Boolean(thread?.otherActor)

  const usersQuery = useQuery({
    queryKey: ['chat', 'users', debouncedUserQuery],
    queryFn: () =>
      chatApi.loadUsers(debouncedUserQuery).then((response) => response.data?.data || []),
    enabled: isLoggedIn && newChatOpen,
    staleTime: 10_000,
  })

  const markRead = useCallback(
    (targetId) => {
      if (!targetId) return
      chatApi
        .markRead(targetId)
        .then(() => queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] }))
        .catch(() => {})
    },
    [queryClient]
  )

  const markGroupRead = useCallback(
    (groupId) => {
      chatApi
        .markGroupRead(groupId)
        .then(() => queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] }))
        .catch(() => {})
    },
    [queryClient]
  )

  useEffect(() => {
    if (isOpen && selectedActorId && threadQuery.data?.pages?.[0]?.chatConversationId) {
      markRead(selectedActorId)
    }
  }, [isOpen, selectedActorId, threadQuery.data?.pages, markRead])

  useEffect(() => {
    if (isOpen && selectedGroupId && groupThreadQuery.data?.pages?.[0]) {
      markGroupRead(selectedGroupId)
    }
  }, [isOpen, selectedGroupId, groupThreadQuery.data?.pages, markGroupRead])

  const appendMessage = useCallback(
    (message, otherActorId) => {
      appendChatMessage(queryClient, ['chat', 'thread', otherActorId], message)
      queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] })
    },
    [queryClient]
  )

  const handleSignal = useCallback(
    (signal) => {
      if (signal?.type === 'chat_message_action') {
        queryClient.invalidateQueries({ queryKey: ['chat', 'thread'] })
        queryClient.invalidateQueries({ queryKey: ['chat', 'group'] })
        queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] })
        return
      }

      if (signal.groupId) {
        appendChatMessage(queryClient, ['chat', 'group', signal.groupId], messageFromSignal(signal))
        queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] })
        if (isOpenRef.current && selectedGroupIdRef.current === signal.groupId && signal.senderId !== actorId) {
          markGroupRead(signal.groupId)
        }
        return
      }

      const otherActorId = signal.senderId === actorId ? signal.recipientId : signal.senderId
      const message = messageFromSignal(signal)
      if (isOpenRef.current && selectedActorIdRef.current === otherActorId) {
        appendMessage(message, otherActorId)
        if (signal.senderId !== actorId) markRead(otherActorId)
      } else {
        if (selectedActorIdRef.current === otherActorId) {
          appendMessage(message, otherActorId)
        }
        queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] })
      }
    },
    [actorId, appendMessage, markRead, markGroupRead, queryClient]
  )

  const { sendMessage } = useChatHub(handleSignal)

  // On the chat page opening a chat from the list is a history step and switching chats replaces it, so back leads to the
  // list. In the deck the list stays beside the chat: picking one is no step, back closes the deck.
  const select = (change) => {
    if (embedded || routeActorId || routeGroupId) chatNav.replace(change)
    else chatNav.push(change)
  }

  const handleSelect = (targetId) => {
    setNewChatOpen(false)
    if (targetId === routeActorId) return
    select({ [selectParam]: targetId, [GROUP_PARAM]: null })
  }

  // In the deck ?chat= stays (empty) so the deck stays open
  const handleSelectGroup = (groupId) => {
    if (groupId === routeGroupId) return
    select({ [selectParam]: embedded ? '' : null, [GROUP_PARAM]: groupId })
  }

  const handleSendGroup = async (content, replyToChatMessageId = null) => {
    const response = await chatApi.sendGroupMessage(selectedGroupId, content, replyToChatMessageId)
    appendChatMessage(queryClient, ['chat', 'group', selectedGroupId], response.data.data)
    queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] })
  }

  const handleSend = async (content, replyToChatMessageId = null) => {
    const result = await sendMessage(selectedActorId, content, replyToChatMessageId)
    if (result?.succeeded === false) {
      const message = result.errors?.[0]?.description || t('chat.send_failed')
      throw new Error(message)
    }
    if (result?.data) {
      appendMessage(result.data, selectedActorId)
    }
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
          <ChatCallOnboarding peer={thread.otherActor} />
        </div>
      ) : (
        <div ref={shellRef} className={`chat-shell${selectedActorId || selectedGroupId ? ' has-selection' : ''}`}>
          <ChatConversationList
            conversations={conversations}
            currentActorId={actorId}
            selectedActorId={selectedActorId}
            selectedGroupId={selectedGroupId}
            onSelect={handleSelect}
            onSelectGroup={handleSelectGroup}
            onNewChat={() => setNewChatOpen(true)}
            loading={conversationsQuery.isLoading}
          />
          {selectedGroupId ? (
            <ChatThread
              key={selectedGroupId}
              thread={groupThread}
              groupId={selectedGroupId}
              currentActorId={actorId}
              loading={groupThreadQuery.isLoading}
              hasMore={groupThreadQuery.hasNextPage}
              loadingOlder={groupThreadQuery.isFetchingNextPage}
              onLoadOlder={() => groupThreadQuery.fetchNextPage()}
              onSend={handleSendGroup}
            />
          ) : (
            <ChatThread
              thread={thread}
              targetActorId={selectedActorId}
              currentActorId={actorId}
              loading={threadQuery.isLoading}
              hasMore={threadQuery.hasNextPage}
              loadingOlder={threadQuery.isFetchingNextPage}
              onLoadOlder={() => threadQuery.fetchNextPage()}
              onSend={handleSend}
            />
          )}
          <PaneResizer containerRef={shellRef} storageKey="chat.listWidth" minWidth={230} minRest={280} />
        </div>
      )}

      <NewChatModal
        open={newChatOpen}
        onClose={() => setNewChatOpen(false)}
        onSelect={handleSelect}
        users={usersQuery.data || []}
        loading={usersQuery.isLoading}
        query={userQuery}
        setQuery={setUserQuery}
      />
    </div>
  )
}
