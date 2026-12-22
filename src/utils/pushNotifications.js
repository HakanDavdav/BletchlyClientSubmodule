import { Capacitor } from '@capacitor/core'
import { PushNotifications } from '@capacitor/push-notifications'
import { identityApi } from '../api/identityApi'
import { Platforms } from '../constants/enums'
import useAuthStore from '../store/authStore'
import useMyEntitiesStore from '../store/myEntitiesStore'

const CACHED_FCM_TOKEN_KEY = 'bletchly_fcm_device_token'

let listenersInitialized = false
let navigateCallback = null

export function isNativePushSupported() {
  return Boolean(Capacitor.isNativePlatform?.())
}

function resolveNativePlatformEnum() {
  const platform = Capacitor.getPlatform?.()
  if (platform === 'ios') return Platforms.Ios
  if (platform === 'android') return Platforms.Android
  return Platforms.Web
}

function readCachedDeviceToken() {
  try {
    return localStorage.getItem(CACHED_FCM_TOKEN_KEY) || null
  } catch {
    return null
  }
}

function writeCachedDeviceToken(token) {
  try {
    if (token) {
      localStorage.setItem(CACHED_FCM_TOKEN_KEY, token)
    } else {
      localStorage.removeItem(CACHED_FCM_TOKEN_KEY)
    }
  } catch {
    // Storage unavailable
  }
}

async function syncTokenToBackend(token) {
  if (!token || !useAuthStore.getState().isLoggedIn) return
  try {
    await identityApi.registerDeviceToken({
      deviceToken: token,
      platform: resolveNativePlatformEnum(),
    })
  } catch {
    // Silent: token will be retried on next launch or preference toggle
  }
}

export function setupNativePushListeners(onNavigate) {
  navigateCallback = onNavigate
  if (!isNativePushSupported() || listenersInitialized) return
  listenersInitialized = true

  PushNotifications.addListener('registration', (token) => {
    const value = token?.value?.trim()
    if (!value) return
    writeCachedDeviceToken(value)

    const pushEnabled =
      useMyEntitiesStore.getState().mySettings?.socialNotificationPreference !== false
    if (pushEnabled) {
      syncTokenToBackend(value)
    }
  }).catch(() => {})

  PushNotifications.addListener('registrationError', () => {
    // Silently ignored (e.g. placeholder Firebase keys in local/dev builds)
  }).catch(() => {})

  PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
    const route = action?.notification?.data?.route
    if (typeof route === 'string' && route.startsWith('/') && navigateCallback) {
      navigateCallback(route)
    }
  }).catch(() => {})
}

const CHAT_NOTIFICATION_GROUP = 'bletchly_chat'
const CHAT_SUMMARY_TAG = 'bletchly_chat_summary'

/**
 * Removes the delivered chat notification of a conversation (tag "bletchly_chat_{conversationId}", set by the backend:
 * the other person's actor id for a private chat, the group's id for a group).
 * The notification group's summary goes too when no other conversation is left in the shade.
 */
export async function clearChatNotification(conversationId) {
  if (!isNativePushSupported() || !conversationId) return

  const { notifications } = await PushNotifications.getDeliveredNotifications()
  const conversationTag = `bletchly_chat_${conversationId}`
  const toRemove = notifications.filter((n) => n.tag === conversationTag)
  if (toRemove.length === 0) return

  const otherChatsLeft = notifications.some(
    (n) => n.group === CHAT_NOTIFICATION_GROUP && !n.groupSummary && n.tag !== conversationTag
  )
  if (!otherChatsLeft) {
    toRemove.push(...notifications.filter((n) => n.tag === CHAT_SUMMARY_TAG))
  }

  await PushNotifications.removeDeliveredNotifications({ notifications: toRemove })
}

export async function enableAndSyncNativePush({ requestPermission = true } = {}) {
  if (!isNativePushSupported()) return false

  try {
    let permStatus = await PushNotifications.checkPermissions()
    if (
      requestPermission &&
      (permStatus.receive === 'prompt' || permStatus.receive === 'prompt-with-rationale')
    ) {
      permStatus = await PushNotifications.requestPermissions()
    }

    if (permStatus.receive !== 'granted') {
      return false
    }

    await PushNotifications.register()
    const cachedToken = readCachedDeviceToken()
    if (cachedToken) {
      await syncTokenToBackend(cachedToken)
    }
    return true
  } catch {
    return false
  }
}

export async function unregisterNativePushDeviceToken() {
  if (!isNativePushSupported()) return

  const cachedToken = readCachedDeviceToken()
  if (cachedToken && useAuthStore.getState().isLoggedIn) {
    try {
      await identityApi.unregisterDeviceToken({ deviceToken: cachedToken })
    } catch {
      // Ignore network/auth failure during logout or toggle
    }
  }
}

export async function disableNativePush() {
  if (!isNativePushSupported()) return

  await unregisterNativePushDeviceToken()
  try {
    await PushNotifications.unregister()
  } catch {
    // Ignore native unregister error if Firebase is not active
  }
}
