import { useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import ChatMessagePane from '../chat/ChatMessagePane'
import useChatThread from '../../hooks/useChatThread'
import { unwatchTribeRoom, watchTribeRoom } from '../../hooks/useRoomHub'
import useAuthStore from '../../store/authStore'
import useRoomStore from '../../store/roomStore'
import { chatApi } from '../../api/chatApi'
import { appendChatMessage, tribeChatKey } from '../../utils/chatMessages'
import { RoomScopeTypes } from '../../constants/enums'

/**
 * The tribe's standing chat on its page. Everyone reads it; members write, and so do those inside the tribe's Hut.
 * It notifies nobody and counts nothing as unread. New messages come over RoomHub while the page is open.
 */
export default function TribeChat({ tribeId, isMember }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const actorId = useAuthStore((state) => state.actorId)
  const inRoom = useRoomStore(
    (state) => state.status === 'connected' && state.scopeType === RoomScopeTypes.tribe && state.scopeId === tribeId
  )
  const canWrite = isMember || inRoom

  const { thread, query } = useChatThread({
    queryKey: tribeChatKey(tribeId),
    loadPage: (page) => chatApi.loadTribeMessageRoomMessages(tribeId, page),
    staleTime: 0,
  })

  useEffect(() => {
    watchTribeRoom(tribeId)
    return () => unwatchTribeRoom(tribeId)
  }, [tribeId])

  const refresh = useCallback(
    () => queryClient.invalidateQueries({ queryKey: tribeChatKey(tribeId) }),
    [queryClient, tribeId]
  )

  const handleSend = async (content, replyToChatMessageId) => {
    const response = await chatApi.initializeTribeMessageRoom(tribeId, content, replyToChatMessageId)
    appendChatMessage(queryClient, tribeChatKey(tribeId), response.data.data)
  }

  return (
    <section className="tribe-chat" aria-label={t('hut.tribe_chat')}>
      <header className="tribe-chat__header">
        <strong>{t('hut.tribe_chat')}</strong>
        {!canWrite && <span className="text-muted">{t('hut.tribe_chat_read_only')}</span>}
      </header>
      <ChatMessagePane
        chatKey={tribeId}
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
        emptyHint={t('hut.tribe_chat_hint')}
        canWrite={canWrite}
      />
    </section>
  )
}
