import { useState } from 'react'
import { Loader2, Settings } from 'lucide-react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import BackButton from '../components/common/BackButton'
import SelectionMarker from '../components/common/SelectionMarker'
import BlockedActorList from '../components/actor/BlockedActorList'
import useMyEntitiesStore from '../store/myEntitiesStore'
import {
  isNativePushSupported,
  enableAndSyncNativePush,
  disableNativePush,
} from '../utils/pushNotifications'
import { identityApi } from '../api/identityApi'
import { actorApi } from '../api/actorApi'

import ChangeUsernameModal from '../components/auth/ChangeUsernameModal'
import ChangePasswordModal from '../components/auth/ChangePasswordModal'
import DeleteAccountModal from '../components/auth/DeleteAccountModal'
import ChangeEmailModal from '../components/auth/ChangeEmailModal'
import ChangePhoneModal from '../components/auth/ChangePhoneModal'
import useDevLog from '../utils/useDevLog'
import { useTranslation } from 'react-i18next'
import useAuthStore from '../store/authStore'
import { getCookieConsent, setCookieConsent } from '../utils/analytics'

const toggleCardStyle = {
  padding: '16px 20px',
  borderRadius: 14,
  background: 'var(--color-surface)',
  border: '1px solid var(--color-border)',
  display: 'flex',
  alignItems: 'center',
  transition: 'border-color 0.2s ease-in-out, background-color 0.2s ease-in-out',
}

export default function AccountSettingsPage() {
  useDevLog('AccountSettingsPage', arguments[0] || {})
  const { actorId, isExternalAuth } = useAuthStore()
  const queryClient = useQueryClient()
  const [activeModal, setActiveModal] = useState(null)
  const { t } = useTranslation()

  const { data: profile, isLoading: isLoadingProfile } = useQuery({
    queryKey: ['actorProfile', actorId],
    queryFn: () => actorApi.getProfile(actorId),
    enabled: !!actorId,
    select: (res) => res.data?.data,
  })

  const { data: serverTwoFactor, isLoading: isLoadingTwoFactor } = useQuery({
    queryKey: ['twoFactorStatus', actorId],
    queryFn: () => identityApi.getTwoFactorStatus(),
    enabled: !!actorId && !isExternalAuth,
    select: (res) => Boolean(res.data?.data),
  })

  const isNativeApp = isNativePushSupported()
  const currentEmailPref = profile?.userSettings?.socialEmailPreference ?? profile?.socialEmailPreference ?? true
  const currentPushPref = profile?.userSettings?.socialNotificationPreference ?? profile?.socialNotificationPreference ?? true
  const currentTwoFactor = serverTwoFactor ?? false
  const [savedCookieConsent, setSavedCookieConsent] = useState(() => getCookieConsent() === 'granted')

  const [draftEmailPref, setDraftEmailPref] = useState(null)
  const [draftPushPref, setDraftPushPref] = useState(null)
  const [draftTwoFactor, setDraftTwoFactor] = useState(null)
  const [draftCookies, setDraftCookies] = useState(null)

  const emailPref = draftEmailPref !== null ? draftEmailPref : currentEmailPref
  const pushPref = draftPushPref !== null ? draftPushPref : currentPushPref
  const twoFactorEnabled = draftTwoFactor !== null ? draftTwoFactor : currentTwoFactor
  const cookiesGranted = draftCookies !== null ? draftCookies : savedCookieConsent

  const emailChanged = emailPref !== currentEmailPref
  const pushChanged = isNativeApp && pushPref !== currentPushPref
  const twoFactorChanged = !isExternalAuth && twoFactorEnabled !== currentTwoFactor
  const cookiesChanged = cookiesGranted !== savedCookieConsent
  const hasUnsavedChanges = emailChanged || pushChanged || twoFactorChanged || cookiesChanged

  const savePreferencesMutation = useMutation({
    mutationFn: async () => {
      if (emailChanged || pushChanged) {
        const res = await identityApi.switchNotification({
          ...(emailChanged ? { emailPreference: emailPref } : {}),
          ...(pushChanged ? { pushPreference: pushPref } : {}),
        })
        if (res.data?.succeeded === false) {
          throw new Error(res.data?.errors?.[0]?.description || 'Failed to update notification preferences')
        }
      }

      if (pushChanged) {
        if (pushPref) {
          await enableAndSyncNativePush()
        } else {
          await disableNativePush()
        }
      }

      if (twoFactorChanged) {
        const res = twoFactorEnabled
          ? await identityApi.enableTwoFactor()
          : await identityApi.disableTwoFactor()
        if (res.data?.succeeded === false) {
          throw new Error(res.data?.errors?.[0]?.description || 'Failed to update two-factor authentication')
        }
      }

      return { emailChanged, pushChanged, twoFactorChanged, cookiesChanged, cookiesGranted }
    },
    onSuccess: (summary) => {
      if (summary.emailChanged || summary.pushChanged) {
        if (summary.emailChanged) setDraftEmailPref(null)
        if (summary.pushChanged) {
          setDraftPushPref(null)
          useMyEntitiesStore.getState().fetchMySettings()
        }
        queryClient.invalidateQueries({ queryKey: ['actorProfile', actorId] })
      }
      if (summary.twoFactorChanged) {
        setDraftTwoFactor(null)
        queryClient.invalidateQueries({ queryKey: ['twoFactorStatus', actorId] })
      }
      if (summary.cookiesChanged) {
        setSavedCookieConsent(summary.cookiesGranted)
        setDraftCookies(null)
        setCookieConsent(summary.cookiesGranted ? 'granted' : 'denied')
      }
      toast.success(t('settings.preferences_saved'))
    },
    onError: (err) => {
      toast.error(err?.message || t('common.error'))
    },
  })

  return (
    <div className="flex-col gap-4">
      <div className="flex items-center gap-3 px-2" style={{ marginBottom: 16 }}>
        <BackButton style={{ marginBottom: 0 }} />
      </div>

      {/* Header */}
      <div className="page-header-row">
        <div className="page-header-icon">
          <Settings size={22} color="#fff" />
        </div>
        <div>
          <h1 className="page-header-title">{t('settings.account_settings')}</h1>
          <p className="page-header-subtitle">{t('settings.account_settings_desc')}</p>
        </div>
      </div>

      {/* Hesap & Güvenlik Modal Butonları */}
      <div style={{ marginBottom: 24 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
            gap: 12,
          }}
        >
          {!isExternalAuth && (
            <button
              className="btn btn-outline"
              style={{ justifyContent: 'center' }}
              onClick={() => setActiveModal('changeEmail')}
            >
              {t('settings.change_email')}
            </button>
          )}
          <button
            className="btn btn-outline"
            style={{ justifyContent: 'center' }}
            onClick={() => setActiveModal('changeUsername')}
          >
            {t('settings.change_username')}
          </button>
          <button
            className="btn btn-outline"
            style={{ justifyContent: 'center' }}
            onClick={() => setActiveModal('changePassword')}
          >
            {t('settings.change_password')}
          </button>
        </div>
      </div>

      {/* Tercih Tikleri Bölümü */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 24 }}>
        {/* Two-Factor Authentication */}
        {!isExternalAuth && (
          <div className="mobile-band" style={toggleCardStyle}>
            <SelectionMarker
              checked={twoFactorEnabled}
              disabled={isLoadingTwoFactor || savePreferencesMutation.isPending}
              onChange={(e) => setDraftTwoFactor(e.target.checked)}
              label={t('settings.two_factor')}
              style={{ alignItems: 'center', width: '100%' }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginLeft: 12 }}>
                <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text-primary)' }}>
                  {t('settings.two_factor')}
                </span>
                <span style={{ fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.4 }}>
                  {t('settings.two_factor_toggle_desc')}
                </span>
              </div>
            </SelectionMarker>
          </div>
        )}

        {/* E-posta Bildirimleri */}
        <div className="mobile-band" style={toggleCardStyle}>
          <SelectionMarker
            checked={emailPref}
            disabled={isLoadingProfile || savePreferencesMutation.isPending}
            onChange={(e) => setDraftEmailPref(e.target.checked)}
            label={t('settings.email_notifications')}
            style={{ alignItems: 'center', width: '100%' }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginLeft: 12 }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text-primary)' }}>
                {t('settings.email_notifications')}
              </span>
              <span style={{ fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.4 }}>
                {t('settings.email_notifications_desc')}
              </span>
            </div>
          </SelectionMarker>
        </div>

        {/* Anlık Push Bildirimleri (Yalnızca Capacitor Mobil Uygulama) */}
        {isNativeApp && (
          <div className="mobile-band" style={toggleCardStyle}>
            <SelectionMarker
              checked={pushPref}
              disabled={isLoadingProfile || savePreferencesMutation.isPending}
              onChange={(e) => setDraftPushPref(e.target.checked)}
              label={t('settings.push_notifications')}
              style={{ alignItems: 'center', width: '100%' }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginLeft: 12 }}>
                <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text-primary)' }}>
                  {t('settings.push_notifications')}
                </span>
                <span style={{ fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.4 }}>
                  {t('settings.push_notifications_desc')}
                </span>
              </div>
            </SelectionMarker>
          </div>
        )}

        {/* Çerez Tercihleri */}
        <div className="mobile-band" style={toggleCardStyle}>
          <SelectionMarker
            checked={cookiesGranted}
            disabled={savePreferencesMutation.isPending}
            onChange={(e) => setDraftCookies(e.target.checked)}
            label={t('settings.cookie_preferences')}
            style={{ alignItems: 'center', width: '100%' }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginLeft: 12 }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text-primary)' }}>
                {t('settings.cookie_preferences')}
              </span>
              <span style={{ fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.4 }}>
                {t('settings.cookie_preferences_desc')}
              </span>
            </div>
          </SelectionMarker>
        </div>

        {/* Save Button */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
          <button
            type="button"
            className="btn btn-primary btn-form-submit"
            disabled={!hasUnsavedChanges || savePreferencesMutation.isPending}
            onClick={() => savePreferencesMutation.mutate()}
            style={{ minWidth: 140 }}
          >
            {savePreferencesMutation.isPending ? (
              <>
                <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />
                {t('auth.processing')}
              </>
            ) : (
              t('action.save')
            )}
          </button>
        </div>
      </div>

      {/* Engellenenler Bölümü */}
      <div className="mobile-band blocked-actors-section">
        <h2 className="blocked-actors-section__title">{t('block.list_title')}</h2>
        <p className="blocked-actors-section__desc">{t('block.list_desc')}</p>
        <BlockedActorList />
      </div>

      {/* Tehlikeli Alan Bölümü */}
      <div
        className="mobile-band"
        style={{
          padding: 24,
          borderRadius: 12,
          border: '1px solid var(--color-error)',
          marginBottom: 32,
        }}
      >
        <div style={{ marginBottom: 20 }}>
          <h2
            style={{ fontSize: 18, fontWeight: 700, color: 'var(--color-error)', marginBottom: 4 }}
          >
            {t('settings.danger_zone')}
          </h2>
          <p style={{ fontSize: 14, color: 'var(--color-text-secondary)', margin: 0 }}>
            {t('settings.danger_zone_desc')}
          </p>
        </div>
        <div>
          <button
            className="btn btn-danger"
            onClick={() => setActiveModal('deleteAccount')}
          >
            {t('settings.delete_account')}
          </button>
        </div>
      </div>

      {/* Modals */}
      <ChangeUsernameModal
        isOpen={activeModal === 'changeUsername'}
        onClose={() => setActiveModal(null)}
      />
      <ChangePasswordModal
        isOpen={activeModal === 'changePassword'}
        onClose={() => setActiveModal(null)}
      />
      <DeleteAccountModal
        isOpen={activeModal === 'deleteAccount'}
        onClose={() => setActiveModal(null)}
      />
      <ChangeEmailModal
        isOpen={activeModal === 'changeEmail'}
        onClose={() => setActiveModal(null)}
      />
      <ChangePhoneModal
        isOpen={activeModal === 'changePhone'}
        onClose={() => setActiveModal(null)}
      />
    </div>
  )
}
