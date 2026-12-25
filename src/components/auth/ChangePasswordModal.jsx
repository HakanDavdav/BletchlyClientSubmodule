import { useState, useEffect } from 'react'
import { useMutation } from '@tanstack/react-query'
import { identityApi } from '../../api/identityApi'
import useDevLog from '../../utils/useDevLog'
import { X, Lock } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { triggerConfetti } from '../../utils/confetti'
import PasswordInput from '../common/PasswordInput'
import TokenModal from './TokenModal'
import ModalPortal from '../common/ModalPortal'

export default function ChangePasswordModal({ isOpen, onClose }) {
  useDevLog('ChangePasswordModal', arguments[0] || {})
  const [step, setStep] = useState(1) // 1: Request, 2: Confirm
  const [newPassword, setNewPassword] = useState('')
  const [hasSubmitted, setHasSubmitted] = useState(false)
  const { t } = useTranslation()

  // Reset state when modal closes
  useEffect(() => {
    if (!isOpen) {
      setStep(1)
      setNewPassword('')
      setHasSubmitted(false)
    }
  }, [isOpen])

  const requestMutation = useMutation({
    mutationFn: (data) => identityApi.requestPasswordChange(data),
    meta: { showErrorToast: true },
    onSuccess: () => setStep(2)
  })

  const changePasswordMutation = useMutation({
    mutationFn: (data) => identityApi.changePassword(data),
    meta: { showErrorToast: true },
    onSuccess: () => {
      onClose()
      triggerConfetti()
    }
  })

  const handleOverlayClick = (e) => {
    if (e.target.classList.contains('modal-overlay')) {
      onClose()
    }
  }

  const canSubmit = newPassword.trim() !== '' && !requestMutation.isPending

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!canSubmit) {
      setHasSubmitted(true)
      return
    }
    requestMutation.mutate({ newPassword })
  }

  if (!isOpen) return null

  if (step === 2) {
    return (
      <TokenModal
        isOpen={isOpen}
        title={t('settings.change_password')}
        targetText={requestMutation.data?.data?.data?.email}
        onSubmit={(token) => changePasswordMutation.mutate({ newPassword, token })}
        isPending={changePasswordMutation.isPending}
        onTimeout={() => setStep(1)}
        onResend={() => requestMutation.mutateAsync({ newPassword })}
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
          <Lock size={26} color="var(--color-primary)" strokeWidth={2} />
        </div>

        <h2 className="auth-modal-title auth-modal-title--spaced">
          {t('settings.change_password')}
        </h2>

        {/* Modal Form */}
        <form noValidate onSubmit={handleSubmit}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="form-group auth-modal-field">
              <label className="auth-modal-label">
                {t('auth.new_password')}
              </label>
              <PasswordInput
                className={`input auth-modal-input w-full ${hasSubmitted && !newPassword.trim() ? 'error' : ''}`}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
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
