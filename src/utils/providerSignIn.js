import { Capacitor } from '@capacitor/core'
import { FirebaseAuthentication } from '@capacitor-firebase/authentication'
import { signInWithPopup } from 'firebase/auth'
import { auth, appleProvider, googleProvider, microsoftProvider } from '../config/firebase'

const webProviders = {
  google: googleProvider,
  microsoft: microsoftProvider,
  apple: appleProvider,
}

const nativeSignIn = {
  google: () => FirebaseAuthentication.signInWithGoogle(),
  microsoft: () => FirebaseAuthentication.signInWithMicrosoft({
    scopes: ['openid', 'email', 'profile'],
    customParameters: [{ key: 'prompt', value: 'select_account' }],
  }),
  apple: () => FirebaseAuthentication.signInWithApple(),
}

// Each platform SDK reports a dismissed sign-in differently; 1001 is Apple's "canceled" code
const isCancellation = (err) => /cancel|error 1001\b/i.test(`${err.code ?? ''} ${err.message ?? ''}`)

/**
 * Signs in with 'google', 'microsoft' or 'apple' and returns the Firebase ID token the backend verifies.
 * Popups do not work inside the app's WebView, so the Android and iOS apps use the system sign-in screens.
 */
export async function signInWithProvider(providerName) {
  if (!Capacitor.isNativePlatform()) {
    const result = await signInWithPopup(auth, webProviders[providerName])
    return result.user.getIdToken()
  }

  try {
    await nativeSignIn[providerName]()
  } catch (err) {
    if (isCancellation(err)) err.code = 'auth/popup-closed-by-user'
    throw err
  }
  const { token } = await FirebaseAuthentication.getIdToken()
  return token
}
