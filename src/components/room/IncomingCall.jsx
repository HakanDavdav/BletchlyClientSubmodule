import { Phone, PhoneOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import ActorAvatar from '../actor/ActorAvatar'
import useRoomStore from '../../store/roomStore'
import { acceptInvite, declineInvite } from '../../utils/livekitRoom'
import { RoomScopeTypes } from '../../constants/enums'

/**
 * The ring: the oldest pending invite, answered here or on another device (the hub then drops it). A bar in the voice
 * bar's place and style; during a call it sits above the voice bar, folded or not, or above the call controls while the
 * view is open.
 */
export default function IncomingCall() {
  const { t } = useTranslation()
  const invite = useRoomStore((state) => state.incomingInvites[0])
  const inCall = useRoomStore((state) => state.status !== 'idle')
  const isViewOpen = useRoomStore((state) => state.isViewOpen)

  if (!invite) return null

  const place = !inCall ? '' : isViewOpen ? ' is-over-view' : ' is-stacked'

  return (
    <div className={`hut-bar hut-bar--ring${place}`} role="alertdialog" aria-label={t('hut.incoming_call')}>
      <div className="hut-bar__main">
        <ActorAvatar
          profileName={invite.inviterName}
          imageUrl={invite.inviterImageUrl}
          actorId={invite.inviterId}
          discriminator="User"
          size="sm"
          hideBadge
        />
        <span className="hut-bar__text">
          <strong>{invite.inviterName}</strong>
          <span>
            {invite.scopeType === RoomScopeTypes.tribe
              ? t('hut.invites_to_tribe_hut')
              : invite.scopeType === RoomScopeTypes.group
                ? t('hut.incoming_group_call')
                : t('hut.incoming_call')}
          </span>
        </span>
      </div>
      <button
        type="button"
        className="hut-bar__btn hut-bar__btn--leave"
        onClick={() => declineInvite(invite)}
        aria-label={t('hut.decline')}
        title={t('hut.decline')}
      >
        <PhoneOff size={18} />
      </button>
      <button
        type="button"
        className="hut-bar__btn hut-bar__btn--accept"
        onClick={() => acceptInvite(invite)}
        aria-label={t('hut.accept')}
        title={t('hut.accept')}
      >
        <Phone size={18} />
      </button>
    </div>
  )
}
