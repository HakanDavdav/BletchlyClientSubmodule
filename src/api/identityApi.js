import api from './axios'

// ─── Identity API ─────────────────────────────────────────────────────────────

export const identityApi = {
  register: (dto) =>
    api.post('/identity/register', dto),

  login: (dto) =>
    api.post('/identity/login', dto),

  loginTwoFactor: (dto) =>
    api.post('/identity/login/two-factor', dto),

  firebaseLogin: (dto) =>
    api.post('/identity/firebase-login', dto),

  logout: () =>
    api.post('/identity/logout'),

  refreshClaims: () =>
    api.post('/identity/refresh-claims'),

  // ─── Email ───────────────────────────────────────────────────────────────
  requestEmailConfirm: (dto) =>
    api.post('/identity/email/confirm/request', dto),

  confirmEmail: (dto) =>
    api.post('/identity/email/confirm', dto),

  requestEmailChange: (dto) =>
    api.post('/identity/email/change/request', dto),

  confirmEmailChange: (dto) =>
    api.post('/identity/email/change/confirm', dto),

  // ─── Phone ───────────────────────────────────────────────────────────────
  setPhone: (dto) =>
    api.post('/identity/phone/set', dto),

  requestPhoneConfirm: (dto) =>
    api.post('/identity/phone/confirm/request', dto),

  confirmPhone: (dto) =>
    api.post('/identity/phone/confirm', dto),

  requestPhoneChange: (dto) =>
    api.post('/identity/phone/change/request', dto),

  // ─── Password ────────────────────────────────────────────────────────────
  requestPasswordReset: (dto) =>
    api.post('/identity/password/reset/request', dto),

  verifyPasswordResetToken: (dto) =>
    api.post('/identity/password/reset/verify', dto),

  confirmPasswordReset: (dto) =>
    api.post('/identity/password/reset/confirm', dto),

  requestPasswordChange: (dto) =>
    api.post('/identity/password/change/request', dto),

  changePassword: (dto) =>
    api.put('/identity/password', dto),

  // ─── 2FA ─────────────────────────────────────────────────────────────────
  getTwoFactorStatus: () =>
    api.get('/identity/two-factor/status'),

  enableTwoFactor: () =>
    api.post('/identity/two-factor/enable'),

  disableTwoFactor: () =>
    api.post('/identity/two-factor/disable'),

  requestTwoFactor: (dto) =>
    api.post('/identity/two-factor/request', dto),

  // ─── Account ─────────────────────────────────────────────────────────────
  requestUsernameChange: (dto) =>
    api.post('/identity/username/request', dto),

  changeUsername: (dto) =>
    api.put('/identity/username', dto),

  requestAccountDeletion: () =>
    api.post('/identity/account/delete/request'),

  verifyAccountDeletion: (dto) =>
    api.post('/identity/account/delete/verify', dto),

  deleteAccount: (dto) =>
    api.delete('/identity/account', { data: dto }),

  // ─── Notification ────────────────────────────────────────────────────────
  switchNotification: (dto) =>
    api.post('/identity/switch-notification', dto),

  registerDeviceToken: (dto) =>
    api.post('/identity/device-token', dto),

  unregisterDeviceToken: (dto) =>
    api.delete('/identity/device-token', { data: dto }),

  // ─── Contact ─────────────────────────────────────────────────────────────
  submitContactMessage: (dto) =>
    api.post('/identity/contact', dto),
}
