import { useTranslation } from 'react-i18next'
import HutIcon from './HutIcon'
import useRoomStore, { roomPreviewKey } from '../../store/roomStore'
import { startChatCall } from '../../utils/livekitRoom'
import { RoomScopeTypes } from '../../constants/enums'

/** Above a chat thread while its call runs without this user: one tap joins it. */
export default function RoomJoinBanner({ conversationId, peer }) {
  const { t } = useTranslation()
  const preview = useRoomStore((state) => state.previews[roomPreviewKey(RoomScopeTypes.chat, conversationId)])
  const currentRoomId = useRoomStore((state) => state.roomId)

  if (!preview?.active || preview.roomId === currentRoomId || !peer) return null

  return (
    <div className="hut-join-banner">
      <HutIcon size={18} color="var(--color-primary)" />
      <span>{t('hut.live_now', { count: preview.participants.length })}</span>
      <button type="button" className="btn btn-primary btn-sm" onClick={() => startChatCall(peer)}>
        {t('hut.join')}
      </button>
    </div>
  )
}
