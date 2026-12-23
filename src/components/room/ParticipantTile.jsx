import { useRef, useState } from 'react'
import { HeadphoneOff, MicOff, MonitorUp } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import ActorAvatar from '../actor/ActorAvatar'
import ParticipantMenu from './ParticipantMenu'

/**
 * A person in a Hut, one row of its list; compact on the tribe page. Someone else's row opens their menu (volume,
 * moderation) on click, right click or long press, as long as this user is in the Hut too.
 */
export default function ParticipantTile({ participant, canModerate = false, compact = false, inRoom = true }) {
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
          size={compact ? 'sm' : 'md'}
          hideBadge
        />
      </div>
      <span className="hut-tile__name">{participant.isLocal ? t('chat.you') : participant.name}</span>
      <span className="hut-tile__status">
        {participant.isScreenSharing && <MonitorUp size={16} aria-label={t('hut.sharing_screen')} />}
        {participant.isMuted && <MicOff size={16} className="hut-tile__muted" aria-label={t('hut.muted')} />}
        {participant.isDeafened && <HeadphoneOff size={16} className="hut-tile__muted" aria-label={t('hut.deafened')} />}
      </span>
    </>
  )

  const speaking = participant.isSpeaking ? ' is-speaking' : ''
  if (participant.isLocal || !inRoom) return <div className={`hut-tile${speaking}`}>{content}</div>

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
