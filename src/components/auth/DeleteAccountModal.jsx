import { useState, useEffect } from 'react'
import { useMutation } from '@tanstack/react-query'
import { identityApi } from '../../api/identityApi'
import useAuthStore from '../../store/authStore'
import { useNavigate } from 'react-router-dom'
import useDevLog from '../../utils/useDevLog'
import { X, AlertTriangle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import TokenModal from './TokenModal'
import ModalPortal from '../common/ModalPortal'
import { revokeAppleSignIn } from '../../utils/providerSignIn'

export default function DeleteAccountModal({ isOpen, onClose }) {
  useDevLog('DeleteAccountModal', arguments[0] || {})
  const [step, setStep] = useState('warning') // 'warning' | 'code' | 'apple'
  const [code, setCode] = useState('')
  const { logout } = useAuthStore()
  const navigate = useNavigate()
  const { t } = useTranslation()

  // Reset state when modal closes
  useEffect(() => {
    if (!isOpen) {
      setStep('warning')
      setCode('')
    }
  }, [isOpen])

  const requestMutation = useMutation({
    mutationFn: () => identityApi.requestAccountDeletion(),
    meta: { showErrorToast: true },
    onSuccess: () => setStep('code')
  })

  const deleteAccountMutation = useMutation({
    mutationFn: (token) => identityApi.deleteAccount({ token }),
    meta: { showErrorToast: true },
    onSuccess: () => {
      toast.success(t('common.success'), { duration: 3000 })
      onClose()
      logout()
      navigate('/login')
    },
    // The code may have expired meanwhile, so start over with a new one
    onError: () => setStep('warning')
  })

  // The Apple step needs its own button: browsers only open the sign-in popup on a click
  const verifyMutation = useMutation({
    mutationFn: (token) => identityApi.verifyAccountDeletion({ token }),
    meta: { showErrorToast: true },
    onSuccess: (response, token) => {
      if (response.data.data.requiresAppleAuthorization) {
        setCode(token)
        setStep('apple')
      } else {
        deleteAccountMutation.mutate(token)
      }
    }
  })

  const revokeAppleMutation = useMutation({
    mutationFn: () => revokeAppleSignIn(verifyMutation.data.data.data.firebaseUid),
    onSuccess: () => deleteAccountMutation.mutate(code),
    onError: (err) => {
      const cancelled = err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request'
      if (!cancelled) console.error('Apple revoke error:', err)
      toast.error(t(err.code === 'auth/user-mismatch' ? 'auth.delete_account_apple_mismatch' : 'auth.delete_account_not_completed'))
    }
  })

  const isPending = requestMutation.isPending || revokeAppleMutation.isPending || deleteAccountMutation.isPending

  const handleOverlayClick = (e) => {
    if (e.target.classList.contains('modal-overlay') && !isPending) {
      onClose()
    }
  }

  const handleSubmit = () => {
    if (step === 'apple') revokeAppleMutation.mutate()
    else requestMutation.mutate()
  }

  if (!isOpen) return null

  if (step === 'code') {
    return (
      <TokenModal
        isOpen={isOpen}
        title={t('settings.delete_account')}
        targetText={requestMutation.data?.data?.data?.email}
        onSubmit={(token) => verifyMutation.mutate(token)}
        isPending={verifyMutation.isPending || deleteAccountMutation.isPending}
        onTimeout={() => setStep('warning')}
        onResend={() => requestMutation.mutateAsync()}
        onClose={onClose}
      />
    )
  }

  const submitLabel = step === 'apple'
    ? (isPending ? t('auth.deleting') : t('auth.delete_account_apple_button'))
    : (isPending ? t('action.sending') : t('auth.delete_account_send_code'))

  return (
    <ModalPortal>
      <div className="modal-overlay" onClick={handleOverlayClick} style={{ zIndex: 100 }}>
      <div className="modal-box auth-modal-box" style={{ border: '1px solid var(--color-error-border, rgba(239, 68, 68, 0.4))' }}>
        <button
          type="button"
          className="btn-icon auth-modal-close"
          onClick={onClose}
          disabled={isPending}
        >
          <X size={20} />
        </button>

        {/* Top Centered Circular Icon Badge */}
        <div className="auth-modal-icon-badge auth-modal-icon-badge--danger">
          <AlertTriangle size={26} color="var(--color-error)" strokeWidth={2} />
        </div>

        <h2 className="auth-modal-title auth-modal-title--danger">
          {t('settings.delete_account')}
        </h2>

        {/* Warning Box with Lining */}
        <div
          style={{
            padding: '12px 14px',
            borderRadius: 8,
            background: 'rgba(239, 68, 68, 0.08)',
            border: '1px solid rgba(239, 68, 68, 0.25)',
            color: 'var(--color-text-secondary)',
            fontSize: 13.5,
            lineHeight: 1.5,
            marginBottom: 20,
          }}
        >
          {t(step === 'apple' ? 'auth.delete_account_apple_desc' : 'auth.delete_account_warning')}
        </div>

        {/* Modal Footer with Top Lining */}
        <div className="auth-modal-footer">
          <button
            type="button"
            className="btn btn-outline"
            onClick={onClose}
            disabled={isPending}
            style={{ minWidth: 90 }}
          >
            {t('common.close')}
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={handleSubmit}
            style={{ minWidth: 140 }}
            disabled={isPending}
          >
            {submitLabel}
          </button>
        </div>
      </div>
      </div>
    </ModalPortal>
  )
}
