import { FoldHorizontal, HeadphoneOff, Headphones, Mic, MicOff, PhoneOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import HutIcon from './HutIcon'
import HutUnread from './HutUnread'
import useRoomStatusText from '../../hooks/useRoomStatusText'
import useRoomStore from '../../store/roomStore'
import { hangUp, toggleDeafened, toggleMicrophone } from '../../utils/livekitRoom'
import { RoomScopeTypes } from '../../constants/enums'

/**
 * The minimized Hut: one bar for every call state. It folds in from both sides to its Hut mark in the middle; a click on
 * the mark unfolds it again.
 */
export default function VoiceBar() {
  const { t } = useTranslation()
  const status = useRoomStore((state) => state.status)
  const isViewOpen = useRoomStore((state) => state.isViewOpen)
  const title = useRoomStore((state) => state.title)
  const scopeType = useRoomStore((state) => state.scopeType)
  const participants = useRoomStore((state) => state.participants)
  const micEnabled = useRoomStore((state) => state.micEnabled)
  const isDeafened = useRoomStore((state) => state.isDeafened)
  const isBarMinimized = useRoomStore((state) => state.isBarMinimized)
  const openView = useRoomStore((state) => state.openView)
  const setBarMinimized = useRoomStore((state) => state.setBarMinimized)
  const statusText = useRoomStatusText()

  if (status === 'idle' || isViewOpen) return null

  const someoneSpeaking = participants.some((participant) => participant.isSpeaking && !participant.isLocal)
  const name = scopeType === RoomScopeTypes.tribe ? t('hut.tribe_hut') : title

  return (
    <div className={`hut-bar${someoneSpeaking ? ' is-speaking' : ''}${isBarMinimized ? ' is-folded' : ''}`}>
      <button
        type="button"
        className="hut-bar__main"
        onClick={isBarMinimized ? () => setBarMinimized(false) : openView}
        aria-label={isBarMinimized ? `${t('common.expand')}: ${name}, ${statusText}` : undefined}
        title={isBarMinimized ? `${name} · ${statusText}` : undefined}
      >
        <span className="hut-bar__icon">
          <HutIcon size={22} />
          <HutUnread />
        </span>
        <span className="hut-bar__text">
          <strong>{name}</strong>
          <span>{statusText}</span>
        </span>
      </button>
      <button
        type="button"
        className="hut-bar__btn hut-bar__btn--minimize"
        onClick={() => setBarMinimized(true)}
        aria-label={t('hut.minimize')}
        title={t('hut.minimize')}
      >
        <FoldHorizontal size={18} />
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
      <button
        type="button"
        className={`hut-bar__btn${isDeafened ? ' is-off' : ''}`}
        onClick={toggleDeafened}
        disabled={status !== 'connected'}
        aria-label={isDeafened ? t('hut.undeafen') : t('hut.deafen')}
        title={isDeafened ? t('hut.undeafen') : t('hut.deafen')}
      >
        {isDeafened ? <HeadphoneOff size={18} /> : <Headphones size={18} />}
      </button>
      <button type="button" className="hut-bar__btn hut-bar__btn--leave" onClick={hangUp} aria-label={t('hut.leave')}>
        <PhoneOff size={18} />
      </button>
    </div>
  )
}
