import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import ActorAvatar from '../actor/ActorAvatar'
import HutIcon from './HutIcon'
import roomApi from '../../api/roomApi'
import useAuthStore from '../../store/authStore'
import useRoomStore, { roomPreviewKey } from '../../store/roomStore'
import { joinTribeRoom } from '../../utils/livekitRoom'
import { unwatchTribeRoom, watchTribeRoom } from '../../hooks/useRoomHub'
import { RoomScopeTypes } from '../../constants/enums'

/** The tribe's single Hut as a small live room: who is inside, kept current while the page is open. Open to everyone, member or not. */
export default function TribeRoomCard({ tribeId, tribeName }) {
  const { t } = useTranslation()
  const actorId = useAuthStore((state) => state.actorId)
  const preview = useRoomStore((state) => state.previews[roomPreviewKey(RoomScopeTypes.tribe, tribeId)])
  const currentRoomId = useRoomStore((state) => state.roomId)
  const openView = useRoomStore((state) => state.openView)

  useEffect(() => {
    watchTribeRoom(tribeId)
    roomApi
      .getPreviews(RoomScopeTypes.tribe, [tribeId])
      .then((response) => useRoomStore.getState().setPreviews(response.data?.data || []))
      .catch(() => {})
    return () => unwatchTribeRoom(tribeId)
  }, [tribeId])

  const participants = preview?.active ? preview.participants : []
  const isLive = participants.length > 0
  const isHere = Boolean(preview?.active && preview.roomId === currentRoomId)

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
        {isLive && <span className="hut-tribe-room__live">{t('hut.live')}</span>}
      </header>

      <div className="hut-tribe-room__body">
        {isLive ? (
          participants.map((participant) => (
            <div key={participant.actorId} className="hut-tile hut-tribe-room__tile">
              <div className="hut-tile__avatar">
                <ActorAvatar
                  profileName={participant.profileName}
                  imageUrl={participant.imageUrl}
                  actorId={participant.actorId}
                  discriminator="User"
                  size="lg"
                  hideBadge
                />
              </div>
              <span className="hut-tile__name">{participant.actorId === actorId ? t('chat.you') : participant.profileName}</span>
            </div>
          ))
        ) : (
          <p className="hut-tribe-room__empty text-muted">{t('hut.tribe_hut_empty')}</p>
        )}
      </div>

      <footer className="hut-tribe-room__footer">
        {isHere ? (
          <button type="button" className="btn btn-outline btn-sm" onClick={openView}>
            {t('hut.open')}
          </button>
        ) : (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => joinTribeRoom({ tribeId, name: tribeName })}>
            {t('hut.join')}
          </button>
        )}
      </footer>
    </section>
  )
}
