import { useTranslation } from 'react-i18next'
import useRoomStore from '../store/roomStore'
import { RoomInviteStatuses, RoomScopeTypes } from '../constants/enums'

/** The line under the Hut's name, in the room view and the voice bar: connecting, calling, or how many are inside. */
export default function useRoomStatusText() {
  const { t } = useTranslation()
  const status = useRoomStore((state) => state.status)
  const scopeType = useRoomStore((state) => state.scopeType)
  const count = useRoomStore((state) => state.participants.length)
  const ringing = useRoomStore((state) =>
    Object.values(state.outgoingInvites).some((invite) => invite.status === RoomInviteStatuses.Pending)
  )

  if (status === 'connecting') return t('hut.connecting')
  if (count > 1) return t('hut.participant_count', { count })
  if (ringing) return t('hut.calling')
  // Alone in a chat call that is no longer ringing: the other side has answered and is on the way in
  if (scopeType === RoomScopeTypes.direct) return t('hut.connecting')
  return t('hut.participant_count', { count })
}
