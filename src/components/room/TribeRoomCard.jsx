import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import ActorAvatar from '../actor/ActorAvatar'
import HutIcon from './HutIcon'
import roomApi from '../../api/roomApi'
import useRoomStore, { roomPreviewKey } from '../../store/roomStore'
import { joinTribeRoom } from '../../utils/livekitRoom'
import { unwatchTribeRoom, watchTribeRoom } from '../../hooks/useRoomHub'
import { RoomScopeTypes } from '../../constants/enums'

const MAX_AVATARS = 6

/** The tribe's single Hut: open to everyone, member or not. */
export default function TribeRoomCard({ tribeId, tribeName }) {
  const { t } = useTranslation()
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
  const isHere = Boolean(preview?.active && preview.roomId === currentRoomId)

  return (
    <section className="hut-tribe-card">
      <HutIcon size={28} color="var(--color-primary)" />
      <div className="hut-tribe-card__text">
        <strong>{t('hut.tribe_hut')}</strong>
        <span className="text-muted">
          {participants.length > 0 ? t('hut.live_now', { count: participants.length }) : t('hut.tribe_hut_empty')}
        </span>
      </div>
      {participants.length > 0 && (
        <div className="hut-tribe-card__avatars">
          {participants.slice(0, MAX_AVATARS).map((participant) => (
            <ActorAvatar
              key={participant.actorId}
              profileName={participant.profileName}
              imageUrl={participant.imageUrl}
              actorId={participant.actorId}
              discriminator="User"
              size="sm"
              hideBadge
            />
          ))}
        </div>
      )}
      {isHere ? (
        <button type="button" className="btn btn-outline btn-sm" onClick={openView}>
          {t('hut.open')}
        </button>
      ) : (
        <button type="button" className="btn btn-primary btn-sm" onClick={() => joinTribeRoom({ tribeId, name: tribeName })}>
          {t('hut.join')}
        </button>
      )}
    </section>
  )
}
