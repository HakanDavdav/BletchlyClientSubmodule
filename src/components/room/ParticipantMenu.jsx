import { useLayoutEffect, useState } from 'react'
import { UserX, VolumeX } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import ModalPortal from '../common/ModalPortal'
import { DropdownOption, DropdownPanel } from '../common/Dropdown'
import ActorAvatar from '../actor/ActorAvatar'
import useDismiss from '../../hooks/useDismiss'
import { getParticipantVolume, moderateParticipant, setParticipantVolume } from '../../utils/livekitRoom'

const VIEWPORT_MARGIN = 8

/**
 * A participant's menu at the pointer: how loud this user hears them (on this device only) and, for moderators, mute
 * for everyone and remove, which asks first.
 */
export default function ParticipantMenu({ participant, canModerate, at, anchorRef, onClose }) {
  const { t } = useTranslation()
  const panelRef = useDismiss(anchorRef, onClose)
  const [volume, setVolume] = useState(() => Math.round(getParticipantVolume(participant.identity) * 100))
  const [confirmingRemove, setConfirmingRemove] = useState(false)
  const [position, setPosition] = useState(at)

  // Kept inside the viewport; opens upwards when there is no room below the pointer.
  useLayoutEffect(() => {
    const { offsetWidth, offsetHeight } = panelRef.current
    setPosition({
      x: Math.max(VIEWPORT_MARGIN, Math.min(at.x, window.innerWidth - offsetWidth - VIEWPORT_MARGIN)),
      y: at.y + offsetHeight + VIEWPORT_MARGIN > window.innerHeight ? Math.max(VIEWPORT_MARGIN, at.y - offsetHeight) : at.y,
    })
  }, [at, confirmingRemove, panelRef])

  const changeVolume = (value) => {
    setVolume(value)
    setParticipantVolume(participant.identity, value / 100)
  }

  const moderate = (action) => {
    moderateParticipant(action, participant.identity)
    onClose()
  }

  return (
    <ModalPortal>
      <DropdownPanel
        ref={panelRef}
        className="hut-menu"
        role="menu"
        aria-label={participant.name}
        style={{ left: position.x, top: position.y }}
        onContextMenu={(event) => event.preventDefault()}
      >
        <div className="hut-menu__head">
          <ActorAvatar
            profileName={participant.name}
            imageUrl={participant.imageUrl}
            actorId={participant.identity}
            discriminator="User"
            size="sm"
            hideBadge
          />
          <strong className="truncate">{participant.name}</strong>
        </div>

        <label className="hut-menu__volume">
          <span className="hut-menu__volume-row">
            <span>{t('hut.volume')}</span>
            <span>{volume}%</span>
          </span>
          <input type="range" min={0} max={100} value={volume} onChange={(event) => changeVolume(Number(event.target.value))} />
          <span className="form-field-hint">{t('hut.volume_hint')}</span>
        </label>

        {canModerate && !confirmingRemove && (
          <div className="hut-menu__group">
            <DropdownOption
              className="dropdown-option-btn--start"
              role="menuitem"
              onClick={() => moderate('mute')}
              disabled={participant.isMuted}
            >
              <VolumeX size={15} />
              {t('hut.mute_participant')}
            </DropdownOption>
            <DropdownOption
              className="dropdown-option-btn--start hut-menu__danger"
              role="menuitem"
              onClick={() => setConfirmingRemove(true)}
            >
              <UserX size={15} />
              {t('hut.remove_participant')}
            </DropdownOption>
          </div>
        )}

        {canModerate && confirmingRemove && (
          <div className="hut-menu__group hut-menu__confirm">
            <p>{t('hut.remove_confirm', { name: participant.name })}</p>
            <div className="hut-menu__actions">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmingRemove(false)}>
                {t('common.cancel')}
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => moderate('remove')}>
                {t('hut.remove_participant')}
              </button>
            </div>
          </div>
        )}
      </DropdownPanel>
    </ModalPortal>
  )
}
