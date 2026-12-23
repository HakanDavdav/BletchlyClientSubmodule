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

/**
 * The chat of the Hut this user is in, beside the people (on a phone in their place): everything written since the Hut
 * opened, only for those inside; in a group's Hut the group's chat, which stays. New messages come over RoomHub
 * (useRoomHub).
 */
export default function HutChat() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const actorId = useAuthStore((state) => state.actorId)
  const roomId = useRoomStore((state) => state.roomId)
  const isConnected = useRoomStore((state) => state.status === 'connected')
  const reconnects = useRoomStore((state) => state.reconnects)
  const isGroupHut = useRoomStore((state) => state.scopeType === RoomScopeTypes.group)
  const scopeId = useRoomStore((state) => state.scopeId)
  // Where this Hut's messages are kept: a group's Hut uses the group's room
  const chatRoomId = isGroupHut ? scopeId : roomId

  const { thread, query } = useChatThread({
    queryKey: hutChatKey(chatRoomId),
    loadPage: (page) => chatApi.loadThread(chatRoomId, page),
    enabled: isConnected,
    staleTime: 0,
    // The chat opens once LiveKit has told the server that this user is inside, a moment after they connect
    retry: 5,
    retryDelay: 500,
  })

  const refresh = useCallback(
    () => queryClient.invalidateQueries({ queryKey: hutChatKey(chatRoomId) }),
    [queryClient, chatRoomId]
  )

  // While the connection was lost the server took this user for gone: what was written meanwhile is missing
  useEffect(() => {
    if (reconnects > 0) refresh()
  }, [reconnects, refresh])

  const handleSend = async (content, replyToChatMessageId) => {
    const response = await chatApi.sendMessage(chatRoomId, content, replyToChatMessageId)
    appendChatMessage(queryClient, hutChatKey(chatRoomId), response.data.data)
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
        emptyHint={t(isGroupHut ? 'hut.group_chat_hint' : 'hut.chat_hint')}
      />
    </section>
  )
}
