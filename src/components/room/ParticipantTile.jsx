import { useRef, useState } from 'react'
import { MicOff, MonitorUp } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import ActorAvatar from '../actor/ActorAvatar'
import ParticipantMenu from './ParticipantMenu'

/** A person in the Hut. Someone else's tile opens their menu (volume, moderation) on click, right click or long press. */
export default function ParticipantTile({ participant, canModerate }) {
  const { t } = useTranslation()
  const tileRef = useRef(null)
  const [menuAt, setMenuAt] = useState(null)

  const content = (
    <>
      <div className="hut-tile__avatar">
        <ActorAvatar
          profileName={participant.name}
          imageUrl={participant.imageUrl}
          actorId={participant.identity}
          discriminator="User"
          size="xl"
          hideBadge
        />
        {participant.isMuted && (
          <span className="hut-tile__badge" title={t('hut.muted')}>
            <MicOff size={12} />
          </span>
        )}
      </div>
      <span className="hut-tile__name">
        {participant.isLocal ? t('chat.you') : participant.name}
        {participant.isScreenSharing && <MonitorUp size={12} aria-label={t('hut.sharing_screen')} />}
      </span>
    </>
  )

  const speaking = participant.isSpeaking ? ' is-speaking' : ''
  if (participant.isLocal) return <div className={`hut-tile${speaking}`}>{content}</div>

  const toggleMenu = (event) => {
    if (menuAt) {
      setMenuAt(null)
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    setMenuAt({ x: rect.left + rect.width / 2, y: rect.bottom })
  }

  // Right click on desktop; on Android a long press fires contextmenu too.
  const openAtPointer = (event) => {
    event.preventDefault()
    setMenuAt({ x: event.clientX, y: event.clientY })
  }

  return (
    <>
      <button
        ref={tileRef}
        type="button"
        className={`hut-tile hut-tile--remote${speaking}${menuAt ? ' is-open' : ''}`}
        onClick={toggleMenu}
        onContextMenu={openAtPointer}
        aria-haspopup="menu"
        aria-expanded={Boolean(menuAt)}
      >
        {content}
      </button>
      {menuAt && (
        <ParticipantMenu
          participant={participant}
          canModerate={canModerate}
          at={menuAt}
          anchorRef={tileRef}
          onClose={() => setMenuAt(null)}
        />
      )}
    </>
  )
}
