import { useState, useEffect } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { identityApi } from '../../api/identityApi'
import useDevLog from '../../utils/useDevLog'
import { X, User } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { triggerConfetti } from '../../utils/confetti'
import TokenModal from './TokenModal'
import ModalPortal from '../common/ModalPortal'

export default function ChangeUsernameModal({ isOpen, onClose }) {
  useDevLog('ChangeUsernameModal', arguments[0] || {})
  const [step, setStep] = useState(1) // 1: Request, 2: Confirm
  const [newUsername, setNewUsername] = useState('')
  const [hasSubmitted, setHasSubmitted] = useState(false)
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  // Reset state when modal closes
  useEffect(() => {
    if (!isOpen) {
      setStep(1)
      setNewUsername('')
      setHasSubmitted(false)
    }
  }, [isOpen])

  const requestMutation = useMutation({
    mutationFn: (data) => identityApi.requestUsernameChange(data),
    meta: { showErrorToast: true },
    onSuccess: () => setStep(2)
  })

  const changeUsernameMutation = useMutation({
    mutationFn: (data) => identityApi.changeUsername(data),
    meta: { showErrorToast: true },
    onSuccess: () => {
      onClose()
      triggerConfetti()
      queryClient.invalidateQueries()
    }
  })

  const handleOverlayClick = (e) => {
    if (e.target.classList.contains('modal-overlay')) {
      onClose()
    }
  }

  const canSubmit = newUsername.trim() !== '' && !requestMutation.isPending

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!canSubmit) {
      setHasSubmitted(true)
      return
    }
    requestMutation.mutate({ newUsername })
  }

  if (!isOpen) return null

  if (step === 2) {
    return (
      <TokenModal
        isOpen={isOpen}
        title={t('settings.change_username')}
        targetText={requestMutation.data?.data?.data?.email}
        onSubmit={(token) => changeUsernameMutation.mutate({ newUsername, token })}
        isPending={changeUsernameMutation.isPending}
        onTimeout={() => setStep(1)}
        onResend={() => requestMutation.mutateAsync({ newUsername })}
        onClose={onClose}
      />
    )
  }

  return (
    <ModalPortal>
      <div className="modal-overlay" onClick={handleOverlayClick} style={{ zIndex: 100 }}>
      <div className="modal-box auth-modal-box">
        <button
          type="button"
          className="btn-icon auth-modal-close"
          onClick={onClose}
        >
          <X size={20} />
        </button>

        {/* Top Centered Circular Icon Badge */}
        <div className="auth-modal-icon-badge">
          <User size={26} color="var(--color-primary)" strokeWidth={2} />
        </div>

        <h2 className="auth-modal-title auth-modal-title--spaced">
          {t('settings.change_username')}
        </h2>

        {/* Modal Form */}
        <form noValidate onSubmit={handleSubmit}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="form-group auth-modal-field">
              <label className="auth-modal-label">
                {t('auth.new_username')}
              </label>
              <input
                className={`input auth-modal-input ${hasSubmitted && !newUsername.trim() ? 'error' : ''}`}
                type="text"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Modal Footer with Top Lining */}
          <div className="auth-modal-footer">
            <button
              type="button"
              className="btn btn-outline"
              onClick={onClose}
              disabled={requestMutation.isPending}
              style={{ minWidth: 90 }}
            >
              {t('common.close')}
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={requestMutation.isPending}
              style={{ minWidth: 120 }}
            >
              {requestMutation.isPending ? t('action.sending') : t('action.change')}
            </button>
          </div>
        </form>
      </div>
      </div>
    </ModalPortal>
  )
}
