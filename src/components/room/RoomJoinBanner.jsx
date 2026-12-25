import { useTranslation } from 'react-i18next'
import HutIcon from './HutIcon'
import useRoomStore, { roomPreviewKey } from '../../store/roomStore'

/**
 * Above a chat thread while its call (a private chat's or a group's) runs without this user: one tap joins it (onJoin:
 * the thread's call action).
 */
export default function RoomJoinBanner({ scopeType, scopeId, onJoin }) {
  const { t } = useTranslation()
  const preview = useRoomStore((state) => state.previews[roomPreviewKey(scopeType, scopeId)])
  const currentRoomId = useRoomStore((state) => state.roomId)

  if (!preview?.active || preview.roomId === currentRoomId) return null

  return (
    <div className="hut-join-banner">
      <HutIcon size={18} color="var(--color-primary)" />
      <span>{t('hut.live_now', { count: preview.participants.length })}</span>
      <button type="button" className="btn btn-primary btn-sm" onClick={onJoin}>
        {t('hut.join')}
      </button>
    </div>
  )
}
