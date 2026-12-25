import { useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import ChatMessagePane from '../chat/ChatMessagePane'
import useChatThread from '../../hooks/useChatThread'
import useAuthStore from '../../store/authStore'
import useRoomStore from '../../store/roomStore'
import { chatApi } from '../../api/chatApi'
import { appendChatMessage, hutChatKey } from '../../utils/chatMessages'
import { RoomScopeTypes } from '../../constants/enums'

const HINT_KEYS = {
  [RoomScopeTypes.direct]: 'hut.chat_hint',
  [RoomScopeTypes.group]: 'hut.group_chat_hint',
  [RoomScopeTypes.tribe]: 'hut.tribe_chat_hint',
}

/**
 * The chat beside the people of the Hut this user is in (on a phone in their place): the private chat's, the group's or
 * the tribe's own chat, so what is written stays there. New messages come over RoomHub (useRoomHub).
 */
export default function HutChat() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const actorId = useAuthStore((state) => state.actorId)
  const roomId = useRoomStore((state) => state.roomId)
  const isConnected = useRoomStore((state) => state.status === 'connected')
  const reconnects = useRoomStore((state) => state.reconnects)
  const scopeType = useRoomStore((state) => state.scopeType)
  const messageRoomId = useRoomStore((state) => state.messageRoomId)

  const { thread, query } = useChatThread({
    queryKey: hutChatKey(messageRoomId),
    loadPage: (page) => chatApi.loadMessageRoomMessages(messageRoomId, page),
    enabled: isConnected,
    staleTime: 0,
    // A newcomer to a group joins it once LiveKit has told the server they are inside, a moment after they connect
    retry: 5,
    retryDelay: 500,
  })

  const refresh = useCallback(
    () => queryClient.invalidateQueries({ queryKey: hutChatKey(messageRoomId) }),
    [queryClient, messageRoomId]
  )

  // While the connection was lost the server took this user for gone: what was written meanwhile is missing
  useEffect(() => {
    if (reconnects > 0) refresh()
  }, [reconnects, refresh])

  const handleSend = async (content, replyToChatMessageId) => {
    const response = await chatApi.sendMessage(messageRoomId, content, replyToChatMessageId)
    appendChatMessage(queryClient, hutChatKey(messageRoomId), response.data.data)
  }

  return (
    <section className="chat-thread hut-chat" aria-label={t('hut.chat')}>
      <ChatMessagePane
        chatKey={roomId}
        thread={thread}
        currentActorId={actorId}
        loading={query.isPending}
        hasMore={query.hasNextPage}
        loadingOlder={query.isFetchingNextPage}
        onLoadOlder={() => query.fetchNextPage()}
        onSend={handleSend}
        onChanged={refresh}
        showSenders
        autoFocus={false}
        emptyHint={t(HINT_KEYS[scopeType])}
      />
    </section>
  )
}
