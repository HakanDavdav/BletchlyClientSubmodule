import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { LogOut } from 'lucide-react'
import toast from 'react-hot-toast'
import ActorMinimalCard from '../actor/ActorMinimalCard'
import AvatarUpload from '../common/AvatarUpload'
import ConfirmModal from '../common/ConfirmModal'
import ModalHeader from '../common/ModalHeader'
import ModalPortal from '../common/ModalPortal'
import { chatApi } from '../../api/chatApi'
import useRoomStore from '../../store/roomStore'
import { leaveRoom } from '../../utils/livekitRoom'
import { groupDisplayName } from '../../utils/groupName'
import { RoomScopeTypes } from '../../constants/enums'

/**
 * A group's name, picture and members. Any member can change them; an empty name or picture gives back the members'.
 * Leaving takes the group out of the user's list (and the user out of its running Hut); onLeft follows it.
 */
export default function GroupSettingsModal({ group, myActorId, onClose, onLeft }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [name, setName] = useState(group.name || '')
  const [imageUrl, setImageUrl] = useState(group.imageUrl || '')
  const [confirmLeave, setConfirmLeave] = useState(false)
  const inGroupHut = useRoomStore(
    (state) => state.status !== 'idle' && state.scopeType === RoomScopeTypes.group && state.scopeId === group.groupId
  )

  // The mobile back (bottom bar, Android) closes the modal before it leaves the page
  useEffect(() => {
    const closeOnBack = (event) => {
      event.preventDefault()
      onClose()
    }
    window.addEventListener('app-back-navigation', closeOnBack)
    return () => window.removeEventListener('app-back-navigation', closeOnBack)
  }, [onClose])

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] })
    queryClient.invalidateQueries({ queryKey: ['chat', 'group', group.groupId] })
  }

  const saveMutation = useMutation({
    mutationFn: () => chatApi.updateGroup(group.groupId, { name, imageUrl }),
    meta: { showErrorToast: true },
    onSuccess: () => {
      refresh()
      toast.success(t('chat.group_saved'))
      onClose()
    },
  })

  const leaveMutation = useMutation({
    mutationFn: () => chatApi.leaveGroup(group.groupId),
    meta: { showErrorToast: true },
    onSuccess: async () => {
      if (inGroupHut) await leaveRoom()
      refresh()
      setConfirmLeave(false)
      onClose()
      onLeft()
    },
  })

  const busy = saveMutation.isPending || leaveMutation.isPending

  return (
    <ModalPortal>
      {/* One modal at a time: the leave confirmation takes the settings' place, cancelling brings them back as they were */}
      {!confirmLeave && (
        <div className="modal-overlay" onClick={onClose} role="presentation">
          <div
            className="modal-box group-settings-modal"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="group-settings-title"
          >
            <ModalHeader
              titleId="group-settings-title"
              title={t('chat.group_edit')}
              subtitle={t('chat.group_member_count', { count: group.members.length })}
              onClose={onClose}
            />

            <form
              className="group-settings-modal__form"
              noValidate
              onSubmit={(event) => {
                event.preventDefault()
                saveMutation.mutate()
              }}
            >
              <AvatarUpload imageUrl={imageUrl} onImageUploaded={setImageUrl} disabled={busy} size={112} />

              <div>
                <label className="form-section-label" htmlFor="group-settings-name">
                  {t('chat.group_name')}
                </label>
                <input
                  id="group-settings-name"
                  type="text"
                  className="input"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={groupDisplayName({ ...group, name: null }, myActorId, t)}
                  disabled={busy}
                />
                <p className="form-field-hint">{t('chat.group_name_hint')}</p>
              </div>

              <div>
                <span className="form-section-label">{t('chat.group_members')}</span>
                <div className="group-settings-modal__members minimal-card-list">
                  {group.members.map((member) => (
                    <ActorMinimalCard
                      key={member.actorId}
                      actor={member}
                      showHierarchyBtn={false}
                      showMemoryMapBtn={false}
                      showEditBtn={false}
                      showPremiumBtn={false}
                      showPoint={false}
                    />
                  ))}
                </div>
              </div>

              <div className="group-settings-modal__actions">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmLeave(true)} disabled={busy}>
                  <LogOut size={14} />
                  {t('chat.leave_group')}
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                  {t('common.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmLeave}
        onClose={() => setConfirmLeave(false)}
        onConfirm={() => leaveMutation.mutate()}
        title={t('chat.leave_group')}
        description={t('chat.leave_group_confirm')}
        confirmText={t('chat.leave_group')}
        confirmVariant="danger"
        isLoading={leaveMutation.isPending}
      />
    </ModalPortal>
  )
}
