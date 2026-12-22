import { useState } from 'react'
import { HeadphoneOff, Headphones, PhoneOff, UserPlus, Volume2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import ChatBubbleIcon from '../common/icons/ChatBubbleIcon'
import { MicControl } from './HutControls'
import HutUnread from './HutUnread'
import InvitePicker from './InvitePicker'
import useRoomStore from '../../store/roomStore'
import { canChooseSpeaker } from '../../utils/audioRoute'
import { hangUp, toggleDeafened, toggleSpeaker } from '../../utils/livekitRoom'

/**
 * The Hut screen's controls on mobile: a row in the tab bar's design right above it. The tab bar's middle button opens
 * its second row in between, which lifts this row and the screen. Going to another page sends the call to the
 * background, where the voice bar shows it instead.
 */
export default function HutTabRow() {
  const { t } = useTranslation()
  const [inviteOpen, setInviteOpen] = useState(false)
  const disabled = useRoomStore((state) => state.status !== 'connected')
  const micEnabled = useRoomStore((state) => state.micEnabled)
  const isDeafened = useRoomStore((state) => state.isDeafened)
  const isSpeakerOn = useRoomStore((state) => state.isSpeakerOn)
  const isChatOpen = useRoomStore((state) => state.isChatOpen)
  const openChat = useRoomStore((state) => state.openChat)
  const closeChat = useRoomStore((state) => state.closeChat)

  return (
    <nav className="hut-tab-row" aria-label={t('hut.name')}>
      <MicControl buttonClassName="mobile-tab-bar__item" iconSize={21} micEnabled={micEnabled} disabled={disabled} />
      <button
        type="button"
        className={`mobile-tab-bar__item${isDeafened ? ' is-off' : ''}`}
        onClick={toggleDeafened}
        disabled={disabled}
        aria-label={isDeafened ? t('hut.undeafen') : t('hut.deafen')}
        title={isDeafened ? t('hut.undeafen') : t('hut.deafen')}
      >
        {isDeafened ? <HeadphoneOff size={21} /> : <Headphones size={21} />}
      </button>
      {/* The browser cannot choose the loudspeaker: there the button stays, switched off */}
      <button
        type="button"
        className={`mobile-tab-bar__item${isSpeakerOn ? ' is-active' : ''}`}
        onClick={toggleSpeaker}
        disabled={disabled || !canChooseSpeaker}
        aria-pressed={isSpeakerOn}
        aria-label={!canChooseSpeaker ? t('hut.speaker_app_only') : isSpeakerOn ? t('hut.speaker_off') : t('hut.speaker_on')}
        title={!canChooseSpeaker ? t('hut.speaker_app_only') : isSpeakerOn ? t('hut.speaker_off') : t('hut.speaker_on')}
      >
        <Volume2 size={21} />
      </button>
      <button
        type="button"
        className={`mobile-tab-bar__item hut-tab-row__chat${isChatOpen ? ' is-active' : ''}`}
        onClick={isChatOpen ? closeChat : openChat}
        disabled={disabled}
        aria-pressed={isChatOpen}
        aria-label={t('hut.chat')}
        title={t('hut.chat')}
      >
        <ChatBubbleIcon size={21} />
        <HutUnread />
      </button>
      <button
        type="button"
        className="mobile-tab-bar__item"
        onClick={() => setInviteOpen(true)}
        disabled={disabled}
        aria-label={t('hut.invite')}
        title={t('hut.invite')}
      >
        <UserPlus size={21} />
      </button>
      <button
        type="button"
        className="mobile-tab-bar__item hut-tab-row__leave"
        onClick={hangUp}
        aria-label={t('hut.leave')}
        title={t('hut.leave')}
      >
        <PhoneOff size={21} />
      </button>
      {inviteOpen && <InvitePicker onClose={() => setInviteOpen(false)} />}
    </nav>
  )
}
