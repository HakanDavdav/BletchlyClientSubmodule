import { useState } from 'react'
import { ArrowLeft, Phone } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import ActorMinimalCard from '../actor/ActorMinimalCard'
import ChatGroupCard from './ChatGroupCard'
import ChatMessagePane from './ChatMessagePane'
import GroupSettingsModal from './GroupSettingsModal'
import useChatNavigation from '../../hooks/useChatNavigation'
import BotIcon from '../common/icons/BotIcon'
import HutIcon from '../room/HutIcon'
import RoomJoinBanner from '../room/RoomJoinBanner'
import useRoomStore from '../../store/roomStore'
import useMyEntitiesStore from '../../store/myEntitiesStore'
import { joinGroupCall, startDirectCall } from '../../utils/livekitRoom'
import { groupDisplayName, otherMember } from '../../utils/groupName'
import { GROUP_PARAM, ROOM_PARAM } from '../../utils/chatDeck'
import { RoomScopeTypes } from '../../constants/enums'

/**
 * The open chat: who it is with (a person, or a group whose header opens its settings), the call button, the messages.
 * chatKey is the room, or the person while there is none; without it no chat is open.
 */
export default function ChatThread({
  chatKey,
  thread,
  currentActorId,
  loading,
  hasMore,
  loadingOlder,
  onLoadOlder,
  onSend,
}) {
  const { t } = useTranslation()
  const chatNav = useChatNavigation()
  const queryClient = useQueryClient()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const room = thread?.room
  const group = room?.scopeType === RoomScopeTypes.group ? room : null
  const otherActor = group ? null : otherMember(room, currentActorId)
  // Already talking with this person or group: the call button brings the call screen back. Calling again would
  // reconnect, and the other side, alone for that moment, would leave the call.
  const inCallHere = useRoomStore(
    (state) =>
      state.status !== 'idle' &&
      (group
        ? state.scopeType === RoomScopeTypes.group && state.scopeId === group.roomId
        : state.scopeType === RoomScopeTypes.direct && state.peerActorId === otherActor?.actorId)
  )
  const openCallView = useRoomStore((state) => state.openView)
  const hutOnboarded = useMyEntitiesStore((state) => Boolean(state.mySettings?.hutOnboardedAt))

  const invalidateThread = () => {
    queryClient.invalidateQueries({ queryKey: ['chat', 'room', room?.roomId] })
    queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] })
  }

  // Before the first private call the Hut setup takes the chat's place (a step back closes it); after that the call
  // starts at once. A group call opens the setup over the page, as a Tribe Hut does.
  const handleCall = () => {
    if (inCallHere) openCallView()
    else if (group) joinGroupCall(group, groupDisplayName(group, currentActorId, t))
    else if (hutOnboarded) startDirectCall(otherActor)
    else chatNav.openHutSetup()
  }

  const callButton = (
    <button
      type="button"
      className="btn-icon chat-thread__call-btn"
      onClick={handleCall}
      aria-label={inCallHere ? t('hut.return_to_call') : t('hut.call')}
      title={inCallHere ? t('hut.return_to_call') : t('hut.call')}
    >
      <HutIcon size={26} />
      <Phone size={9} className="chat-thread__call-phone" fill="currentColor" strokeWidth={0} />
    </button>
  )

  if (!chatKey) {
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
      <header className="chat-thread__header">
        <button type="button" className="chat-thread__back" onClick={chatNav.back} aria-label={t('common.go_back')}>
          <ArrowLeft size={18} />
        </button>
        {group ? (
          <button
            type="button"
            className="chat-thread__identity"
            onClick={() => setSettingsOpen(true)}
            title={t('chat.group_edit')}
          >
            <ChatGroupCard group={group} myActorId={currentActorId} />
            <span className="chat-thread__identity-sub">{t('chat.group_member_count', { count: group.members.length })}</span>
          </button>
        ) : otherActor ? (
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
        {(group || (otherActor && !otherActor.isDeleted && otherActor.discriminator !== 'Bot')) && callButton}
      </header>

      {room?.roomId && (group || otherActor) && (
        <RoomJoinBanner
          scopeType={group ? RoomScopeTypes.group : RoomScopeTypes.direct}
          scopeId={room.roomId}
          onJoin={handleCall}
        />
      )}

      <ChatMessagePane
        chatKey={chatKey}
        thread={thread}
        currentActorId={currentActorId}
        loading={loading}
        hasMore={hasMore}
        loadingOlder={loadingOlder}
        onLoadOlder={onLoadOlder}
        onSend={onSend}
        onChanged={invalidateThread}
        showSenders={Boolean(group)}
      />

      {settingsOpen && group && (
        <GroupSettingsModal
          group={group}
          myActorId={currentActorId}
          onClose={() => setSettingsOpen(false)}
          onLeft={() => chatNav.replace({ [ROOM_PARAM]: null, [GROUP_PARAM]: null })}
        />
      )}
    </section>
  )
}
