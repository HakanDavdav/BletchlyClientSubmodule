import { MicOff, MonitorUp, UserX, VolumeX } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import ActorAvatar from '../actor/ActorAvatar'
import { moderateParticipant } from '../../utils/livekitRoom'

export default function ParticipantTile({ participant, canModerate }) {
  const { t } = useTranslation()

  return (
    <div className={`hut-tile${participant.isSpeaking ? ' is-speaking' : ''}`}>
      <div className="hut-tile__avatar">
        <ActorAvatar
          profileName={participant.name}
          imageUrl={participant.imageUrl}
          actorId={participant.identity}
          discriminator="User"
          size="lg"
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
      {canModerate && !participant.isLocal && (
        <div className="hut-tile__actions">
          {!participant.isMuted && (
            <button
              type="button"
              className="btn-icon"
              onClick={() => moderateParticipant('mute', participant.identity)}
              title={t('hut.mute_participant')}
              aria-label={t('hut.mute_participant')}
            >
              <VolumeX size={14} />
            </button>
          )}
          <button
            type="button"
            className="btn-icon"
            onClick={() => moderateParticipant('remove', participant.identity)}
            title={t('hut.remove_participant')}
            aria-label={t('hut.remove_participant')}
          >
            <UserX size={14} />
          </button>
        </div>
      )}
    </div>
  )
}
