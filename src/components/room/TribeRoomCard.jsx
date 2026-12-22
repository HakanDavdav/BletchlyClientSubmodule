import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { DropdownCaret } from '../common/Dropdown'
import HutControls from './HutControls'
import HutIcon from './HutIcon'
import ParticipantTile from './ParticipantTile'
import roomApi from '../../api/roomApi'
import useAuthStore from '../../store/authStore'
import useRoomStore, { roomPreviewKey } from '../../store/roomStore'
import { joinTribeRoom } from '../../utils/livekitRoom'
import { unwatchTribeRoom, watchTribeRoom } from '../../hooks/useRoomHub'
import { RoomScopeTypes } from '../../constants/enums'

/**
 * The tribe's single Hut on its page, the room view made compact: who is inside, kept current while the page is open.
 * Open to everyone, member or not. Once this user is inside it is the live Hut itself, with its controls.
 */
export default function TribeRoomCard({ tribeId, tribeName }) {
  const { t } = useTranslation()
  const actorId = useAuthStore((state) => state.actorId)
  const preview = useRoomStore((state) => state.previews[roomPreviewKey(RoomScopeTypes.tribe, tribeId)])
  const inRoom = useRoomStore(
    (state) => state.status === 'connected' && state.scopeType === RoomScopeTypes.tribe && state.scopeId === tribeId
  )
  const liveParticipants = useRoomStore((state) => state.participants)
  const canModerate = useRoomStore((state) => state.canModerate)
  const openView = useRoomStore((state) => state.openView)

  useEffect(() => {
    watchTribeRoom(tribeId)
    roomApi
      .getPreviews(RoomScopeTypes.tribe, [tribeId])
      .then((response) => useRoomStore.getState().setPreviews(response.data?.data || []))
      .catch(() => {})
    return () => unwatchTribeRoom(tribeId)
  }, [tribeId])

  // From outside the server's preview tells who is inside, from inside LiveKit does, with who speaks and who is muted
  const previewed = (preview?.active ? preview.participants : []).map((participant) => ({
    identity: participant.actorId,
    name: participant.profileName,
    imageUrl: participant.imageUrl,
    isLocal: participant.actorId === actorId,
  }))
  const participants = inRoom ? liveParticipants : previewed
  const isLive = participants.length > 0

  return (
    <section className="hut-tribe-room" aria-label={t('hut.tribe_hut')}>
      <header className="hut-tribe-room__header">
        <HutIcon size={26} color="var(--color-primary)" />
        <div className="hut-tribe-room__title">
          <strong>{t('hut.tribe_hut')}</strong>
          <span className="text-muted">
            {isLive ? `${tribeName} · ${t('hut.participant_count', { count: participants.length })}` : tribeName}
          </span>
        </div>
        {isLive && !inRoom && <span className="hut-tribe-room__live">{t('hut.live')}</span>}
        {inRoom && (
          <button type="button" className="btn-icon hut-view__toggle" onClick={openView} aria-label={t('hut.open')} title={t('hut.open')}>
            <DropdownCaret open />
          </button>
        )}
      </header>

      {isLive ? (
        <div className="hut-list">
          {participants.map((participant) => (
            <ParticipantTile
              key={participant.identity}
              participant={participant}
              canModerate={canModerate}
              compact
              inRoom={inRoom}
            />
          ))}
        </div>
      ) : (
        <p className="hut-tribe-room__empty text-muted">{t('hut.tribe_hut_empty')}</p>
      )}

      {inRoom ? (
        <HutControls />
      ) : (
        <footer className="hut-tribe-room__footer">
          <button type="button" className="btn btn-primary btn-sm" onClick={() => joinTribeRoom({ tribeId, name: tribeName })}>
            {t('hut.join')}
          </button>
        </footer>
      )}
    </section>
  )
}
