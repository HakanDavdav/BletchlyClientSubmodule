import { useCallback, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { HeadphoneOff, Headphones, Mic, MicOff, MonitorUp, MonitorX, PhoneOff, UserPlus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { DropdownCaret } from '../common/Dropdown'
import ChatBubbleIcon from '../common/icons/ChatBubbleIcon'
import HutUnread from './HutUnread'
import InvitePicker from './InvitePicker'
import MicrophoneMenu from './MicrophoneMenu'
import useRoomStore from '../../store/roomStore'
import { hangUp, toggleDeafened, toggleMicrophone, toggleScreenShare } from '../../utils/livekitRoom'

// The native app can watch a shared screen but not share its own.
const canShareScreen = !Capacitor.isNativePlatform() && Boolean(navigator.mediaDevices?.getDisplayMedia)

/** The mic toggle and, behind its small arrow, the microphone menu; also in the Hut row on mobile (HutTabRow). */
export function MicControl({ buttonClassName, iconSize, micEnabled, disabled }) {
  const { t } = useTranslation()
  const [menuOpen, setMenuOpen] = useState(false)
  const micRef = useRef(null)
  const closeMenu = useCallback(() => setMenuOpen(false), [])

  return (
    <>
      <div className="hut-mic" ref={micRef}>
        <button
          type="button"
          className={`${buttonClassName}${micEnabled ? '' : ' is-off'}`}
          onClick={toggleMicrophone}
          disabled={disabled}
          aria-label={micEnabled ? t('hut.mute') : t('hut.unmute')}
          title={micEnabled ? t('hut.mute') : t('hut.unmute')}
        >
          {micEnabled ? <Mic size={iconSize} /> : <MicOff size={iconSize} />}
        </button>
        <button
          type="button"
          className="hut-mic__more"
          onClick={() => setMenuOpen((open) => !open)}
          disabled={disabled}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label={t('hut.microphone_settings')}
          title={t('hut.microphone_settings')}
        >
          {/* The menu opens upwards: the caret points up until it is open */}
          <DropdownCaret open={!menuOpen} />
        </button>
      </div>
      {/* Placed in the controls bar or row, which positions it */}
      {menuOpen && !disabled && <MicrophoneMenu anchorRef={micRef} onClose={closeMenu} />}
    </>
  )
}

/**
 * The controls of the Hut this user is in, under the room view on desktop (HutTabRow on mobile) and under the tribe
 * page's compact Hut.
 */
export default function HutControls() {
  const { t } = useTranslation()
  const [inviteOpen, setInviteOpen] = useState(false)
  const disabled = useRoomStore((state) => state.status !== 'connected')
  const micEnabled = useRoomStore((state) => state.micEnabled)
  const isDeafened = useRoomStore((state) => state.isDeafened)
  const isScreenSharing = useRoomStore((state) => state.isScreenSharing)
  const isChatShown = useRoomStore((state) => state.isViewOpen && state.isChatOpen)
  const openChat = useRoomStore((state) => state.openChat)
  const closeChat = useRoomStore((state) => state.closeChat)

  return (
    <footer className="hut-controls">
      <MicControl buttonClassName="hut-control" iconSize={20} micEnabled={micEnabled} disabled={disabled} />
      <button
        type="button"
        className={`hut-control${isDeafened ? ' is-off' : ''}`}
        onClick={toggleDeafened}
        disabled={disabled}
        aria-label={isDeafened ? t('hut.undeafen') : t('hut.deafen')}
        title={isDeafened ? t('hut.undeafen') : t('hut.deafen')}
      >
        {isDeafened ? <HeadphoneOff size={20} /> : <Headphones size={20} />}
      </button>
      {canShareScreen && (
        <button
          type="button"
          className={`hut-control${isScreenSharing ? ' is-active' : ''}`}
          onClick={toggleScreenShare}
          disabled={disabled}
          aria-label={isScreenSharing ? t('hut.stop_sharing') : t('hut.share_screen')}
          title={isScreenSharing ? t('hut.stop_sharing') : t('hut.share_screen')}
        >
          {isScreenSharing ? <MonitorX size={20} /> : <MonitorUp size={20} />}
        </button>
      )}
      <button
        type="button"
        className={`hut-control hut-control--chat${isChatShown ? ' is-active' : ''}`}
        onClick={isChatShown ? closeChat : openChat}
        disabled={disabled}
        aria-pressed={isChatShown}
        aria-label={t('hut.chat')}
        title={t('hut.chat')}
      >
        <ChatBubbleIcon size={20} />
        <HutUnread />
      </button>
      <button
        type="button"
        className="hut-control"
        onClick={() => setInviteOpen(true)}
        disabled={disabled}
        aria-label={t('hut.invite')}
        title={t('hut.invite')}
      >
        <UserPlus size={20} />
      </button>
      <button type="button" className="hut-control hut-control--leave" onClick={hangUp} aria-label={t('hut.leave')} title={t('hut.leave')}>
        <PhoneOff size={20} />
      </button>
      {inviteOpen && <InvitePicker onClose={() => setInviteOpen(false)} />}
    </footer>
  )
}
