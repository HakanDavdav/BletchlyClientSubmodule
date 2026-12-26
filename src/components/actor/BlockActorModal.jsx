import { useTranslation } from 'react-i18next'
import ConfirmModal from '../common/ConfirmModal'
import useBlockActor from '../../hooks/useBlockActor'

/** Asks before blocking an actor ({ actorId, profileName }), then blocks them. */
export default function BlockActorModal({ actor, isOpen, onClose }) {
  const { t } = useTranslation()
  const { blockActor, isPending } = useBlockActor()

  return (
    <ConfirmModal
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={() => blockActor(actor, { onSettled: onClose })}
      title={t('block.confirm_title', { name: actor?.profileName })}
      description={t('block.confirm_desc')}
      confirmText={t('block.action')}
      confirmVariant="danger"
      isLoading={isPending}
    />
  )
}
