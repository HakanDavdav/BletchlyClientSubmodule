import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import ActorMinimalCard from '../actor/ActorMinimalCard'
import ChatGroupCard from './ChatGroupCard'
import SearchInput from '../common/SearchInput'
import TwemojiText from '../common/TwemojiText'
import useChatDeckStore from '../../store/chatDeckStore'
import useRoomStore, { roomPreviewKey } from '../../store/roomStore'
import RoomPreviewBadge from '../room/RoomPreviewBadge'
import { ChatMessageKinds, RoomScopeTypes } from '../../constants/enums'
import { getShortTimeAgo } from '../../utils/formatTime'
import { groupDisplayName, otherMember } from '../../utils/groupName'

/** Private chats and groups, newest first. onSelect(roomId) opens one. */
export default function ChatConversationList({
  conversations,
  currentActorId,
  selectedActorId,
  selectedRoomId,
  onSelect,
  onNewChat,
  loading,
}) {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const unreadByRoom = useChatDeckStore((state) => state.unreadByRoom)
  const previews = useRoomStore((state) => state.previews)

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return conversations
    return conversations.filter((conversation) => {
      const { room } = conversation
      const names =
        room.scopeType === RoomScopeTypes.group
          ? [groupDisplayName(room, currentActorId, t), ...room.members.map((member) => member.profileName)]
          : [otherMember(room, currentActorId)?.profileName]
      const last = conversation.lastMessageContent?.toLowerCase() || ''
      return names.some((name) => name?.toLowerCase().includes(query)) || last.includes(query)
    })
  }, [conversations, search, currentActorId, t])

  const renderPreview = (conversation) => {
    if (conversation.lastMessageKind === ChatMessageKinds.CallEnded) return t('hut.call_ended_short')
    if (conversation.lastMessageKind === ChatMessageKinds.CallMissed) return t('hut.call_missed')
    if (conversation.lastMessageIsDeleted) {
      return t('chat.message_deleted')
    }
    if (!conversation.lastMessageContent) return t('chat.no_messages_yet')
    // In a group the preview says who wrote it
    if (conversation.room.scopeType !== RoomScopeTypes.group || !conversation.lastMessageSenderId) return conversation.lastMessageContent
    const sender =
      conversation.lastMessageSenderId === currentActorId ? t('chat.you') : conversation.lastMessageSenderName || t('chat.deleted_user')
    return t('chat.group_preview', { name: sender, text: conversation.lastMessageContent })
  }

  const renderMeta = (conversation) => {
    const { roomId, scopeType } = conversation.room
    const count = unreadByRoom[roomId] !== undefined ? unreadByRoom[roomId] : conversation.unreadCount
    return (
      <span className="chat-list__item-meta">
        <span className="chat-list__item-preview">
          <TwemojiText text={renderPreview(conversation)} />
        </span>
        <RoomPreviewBadge preview={previews[roomPreviewKey(scopeType, roomId)]} />
        <span className="chat-list__item-time date-text">{getShortTimeAgo(conversation.lastMessageAt)}</span>
        {count > 0 ? <span className="chat-list__unread">{count}</span> : null}
      </span>
    )
  }

  return (
    <aside className="chat-list">
      <div className="chat-list__header">
        <div>
          <h2 className="chat-list__title">{t('chat.conversations')}</h2>
          <p className="chat-list__subtitle">{t('chat.private_chat')}</p>
        </div>
        <button type="button" className="btn btn-primary btn-sm chat-list__new-btn" onClick={onNewChat}>
          <Plus size={14} />
          {t('chat.new_chat')}
        </button>
      </div>

      <form className="chat-list__search" onSubmit={(event) => event.preventDefault()}>
        <SearchInput
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          onClear={() => setSearch('')}
          clearLabel={t('common.clear')}
          placeholder={t('chat.search_conversations')}
        />
      </form>

      <div className="chat-list__items minimal-card-list">
        {loading ? (
          <div className="chat-list__loading">
            <div className="spinner spinner-md" />
          </div>
        ) : filtered.length === 0 ? (
          <p className="empty-state" style={{ margin: 0 }}>
            {conversations.length === 0
              ? t('common.nothing_here_yet')
              : t('search.no_results')}
          </p>
        ) : (
          filtered.map((conversation) => {
            const { room } = conversation
            if (room.scopeType === RoomScopeTypes.group) {
              const isSelected = room.roomId === selectedRoomId
              return (
                <button
                  key={room.roomId}
                  type="button"
                  className={`chat-list__item${isSelected ? ' is-active' : ''}`}
                  onClick={() => onSelect(room.roomId)}
                  aria-pressed={isSelected}
                >
                  <ChatGroupCard group={room} myActorId={currentActorId}>
                    {renderMeta(conversation)}
                  </ChatGroupCard>
                </button>
              )
            }

            const actor = otherMember(room, currentActorId)
            const isSelected = room.roomId === selectedRoomId || actor?.actorId === selectedActorId
            return (
              <button
                key={room.roomId}
                type="button"
                className={`chat-list__item${isSelected ? ' is-active' : ''}`}
                onClick={() => onSelect(room.roomId)}
                aria-pressed={isSelected}
              >
                <ActorMinimalCard
                  actor={actor}
                  clickable={false}
                  showHierarchyBtn={false}
                  showMemoryMapBtn={false}
                  showEditBtn={false}
                  showPremiumBtn={false}
                  showPoint={false}
                  chipStyle={{
                    width: '100%',
                    maxWidth: '100%',
                    flexWrap: 'wrap',
                  }}
                >
                  {renderMeta(conversation)}
                </ActorMinimalCard>
              </button>
            )
          })
        )}
      </div>

      <button
        type="button"
        className="chat-fab-btn"
        onClick={onNewChat}
        aria-label={t('chat.new_chat')}
        title={t('chat.new_chat')}
      >
        <Plus size={24} strokeWidth={2.4} />
      </button>
    </aside>
  )
}
