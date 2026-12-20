import { Mic, MicOff, PhoneOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import HutIcon from './HutIcon'
import useRoomStore from '../../store/roomStore'
import { leaveRoom, toggleMicrophone } from '../../utils/livekitRoom'
import { RoomScopeTypes } from '../../constants/enums'

/** The minimized Hut: one bar for every call state, above the mobile tab bar. */
export default function VoiceBar() {
  const { t } = useTranslation()
  const status = useRoomStore((state) => state.status)
  const isViewOpen = useRoomStore((state) => state.isViewOpen)
  const title = useRoomStore((state) => state.title)
  const scopeType = useRoomStore((state) => state.scopeType)
  const participants = useRoomStore((state) => state.participants)
  const micEnabled = useRoomStore((state) => state.micEnabled)
  const outgoingInvites = useRoomStore((state) => state.outgoingInvites)
  const openView = useRoomStore((state) => state.openView)

  if (status === 'idle' || isViewOpen) return null

  const ringing = Object.values(outgoingInvites).some((invite) => invite.status === 'Pending')
  const someoneSpeaking = participants.some((participant) => participant.isSpeaking && !participant.isLocal)
  const statusText =
    status === 'connecting'
      ? t('hut.connecting')
      : participants.length <= 1 && ringing
        ? t('hut.calling')
        : t('hut.participant_count', { count: participants.length })

  return (
    <div className={`hut-bar${someoneSpeaking ? ' is-speaking' : ''}`}>
      <button type="button" className="hut-bar__main" onClick={openView}>
        <HutIcon size={22} />
        <span className="hut-bar__text">
          <strong>{scopeType === RoomScopeTypes.tribe ? t('hut.tribe_hut') : title}</strong>
          <span>{statusText}</span>
        </span>
      </button>
      <button
        type="button"
        className={`hut-bar__btn${micEnabled ? '' : ' is-off'}`}
        onClick={toggleMicrophone}
        disabled={status !== 'connected'}
        aria-label={micEnabled ? t('hut.mute') : t('hut.unmute')}
      >
        {micEnabled ? <Mic size={18} /> : <MicOff size={18} />}
      </button>
      <button type="button" className="hut-bar__btn hut-bar__btn--leave" onClick={leaveRoom} aria-label={t('hut.leave')}>
        <PhoneOff size={18} />
      </button>
    </div>
  )
}
