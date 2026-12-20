import { Phone, PhoneOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import ActorAvatar from '../actor/ActorAvatar'
import HutIcon from './HutIcon'
import useRoomStore from '../../store/roomStore'
import { acceptInvite, declineInvite } from '../../utils/livekitRoom'
import { RoomScopeTypes } from '../../constants/enums'

/** The ring: the oldest pending invite, answered here or on another device (the hub then drops it). */
export default function IncomingCall() {
  const { t } = useTranslation()
  const invite = useRoomStore((state) => state.incomingInvites[0])

  if (!invite) return null

  return (
    <div className="hut-ring" role="alertdialog" aria-label={t('hut.incoming_call')}>
      <div className="hut-ring__caller">
        <ActorAvatar
          profileName={invite.inviterName}
          imageUrl={invite.inviterImageUrl}
          actorId={invite.inviterId}
          discriminator="User"
          size="lg"
          hideBadge
        />
        <div className="hut-ring__text">
          <strong>{invite.inviterName}</strong>
          <span>
            <HutIcon size={14} />
            {invite.scopeType === RoomScopeTypes.tribe ? t('hut.invites_to_tribe_hut') : t('hut.incoming_call')}
          </span>
        </div>
      </div>
      <div className="hut-ring__actions">
        <button type="button" className="hut-control hut-control--leave" onClick={() => declineInvite(invite)} aria-label={t('hut.decline')} title={t('hut.decline')}>
          <PhoneOff size={20} />
        </button>
        <button type="button" className="hut-control hut-control--accept" onClick={() => acceptInvite(invite)} aria-label={t('hut.accept')} title={t('hut.accept')}>
          <Phone size={20} />
        </button>
      </div>
    </div>
  )
}
