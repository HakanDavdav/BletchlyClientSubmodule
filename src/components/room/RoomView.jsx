import { useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { ChevronDown, Mic, MicOff, MonitorUp, MonitorX, PhoneOff, UserPlus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import HutIcon from './HutIcon'
import ParticipantTile from './ParticipantTile'
import ScreenShareStage from './ScreenShareStage'
import InvitePicker from './InvitePicker'
import useRoomStore from '../../store/roomStore'
import { leaveRoom, toggleMicrophone, toggleScreenShare } from '../../utils/livekitRoom'
import { RoomScopeTypes } from '../../constants/enums'

// The native app can watch a shared screen but not share its own.
const canShareScreen = !Capacitor.isNativePlatform() && Boolean(navigator.mediaDevices?.getDisplayMedia)

export default function RoomView() {
  const { t } = useTranslation()
  const [inviteOpen, setInviteOpen] = useState(false)
  const isViewOpen = useRoomStore((state) => state.isViewOpen)
  const status = useRoomStore((state) => state.status)
  const title = useRoomStore((state) => state.title)
  const scopeType = useRoomStore((state) => state.scopeType)
  const participants = useRoomStore((state) => state.participants)
  const micEnabled = useRoomStore((state) => state.micEnabled)
  const isScreenSharing = useRoomStore((state) => state.isScreenSharing)
  const canModerate = useRoomStore((state) => state.canModerate)
  const outgoingInvites = useRoomStore((state) => state.outgoingInvites)
  const closeView = useRoomStore((state) => state.closeView)

  if (!isViewOpen || status === 'idle') return null

  const ringing = Object.values(outgoingInvites).some((invite) => invite.status === 'Pending')
  const alone = participants.length <= 1
  const statusText =
    status === 'connecting'
      ? t('hut.connecting')
      : alone && ringing
        ? t('hut.calling')
        : t('hut.participant_count', { count: participants.length })

  return (
    <aside className="hut-view" role="dialog" aria-label={t('hut.name')}>
      <header className="hut-view__header">
        <HutIcon size={26} color="var(--color-primary)" />
        <div className="hut-view__title">
          <strong>{scopeType === RoomScopeTypes.tribe ? t('hut.tribe_hut') : title}</strong>
          <span className="text-muted">
            {scopeType === RoomScopeTypes.tribe ? `${title} · ${statusText}` : `${t('hut.name')} · ${statusText}`}
          </span>
        </div>
        <button type="button" className="btn-icon" onClick={closeView} aria-label={t('hut.minimize')} title={t('hut.minimize')}>
          <ChevronDown size={20} />
        </button>
      </header>

      <div className="hut-view__body">
        <ScreenShareStage />
        <div className="hut-view__grid">
          {participants.map((participant) => (
            <ParticipantTile key={participant.identity} participant={participant} canModerate={canModerate} />
          ))}
        </div>
        <p className="hut-view__privacy text-muted">{t('hut.not_recorded')}</p>
      </div>

      <footer className="hut-view__controls">
        <button
          type="button"
          className={`hut-control${micEnabled ? '' : ' is-off'}`}
          onClick={toggleMicrophone}
          disabled={status !== 'connected'}
          aria-label={micEnabled ? t('hut.mute') : t('hut.unmute')}
          title={micEnabled ? t('hut.mute') : t('hut.unmute')}
        >
          {micEnabled ? <Mic size={20} /> : <MicOff size={20} />}
        </button>
        {canShareScreen && (
          <button
            type="button"
            className={`hut-control${isScreenSharing ? ' is-active' : ''}`}
            onClick={toggleScreenShare}
            disabled={status !== 'connected'}
            aria-label={isScreenSharing ? t('hut.stop_sharing') : t('hut.share_screen')}
            title={isScreenSharing ? t('hut.stop_sharing') : t('hut.share_screen')}
          >
            {isScreenSharing ? <MonitorX size={20} /> : <MonitorUp size={20} />}
          </button>
        )}
        <button
          type="button"
          className="hut-control"
          onClick={() => setInviteOpen(true)}
          disabled={status !== 'connected'}
          aria-label={t('hut.invite')}
          title={t('hut.invite')}
        >
          <UserPlus size={20} />
        </button>
        <button type="button" className="hut-control hut-control--leave" onClick={leaveRoom} aria-label={t('hut.leave')} title={t('hut.leave')}>
          <PhoneOff size={20} />
        </button>
      </footer>

      {inviteOpen && <InvitePicker onClose={() => setInviteOpen(false)} />}
    </aside>
  )
}
