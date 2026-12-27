import { Capacitor } from '@capacitor/core'
import { FirebaseAuthentication } from '@capacitor-firebase/authentication'
import { OAuthProvider, revokeAccessToken, signInWithPopup } from 'firebase/auth'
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

async function runNativeSignIn(providerName) {
  try {
    return await nativeSignIn[providerName]()
  } catch (err) {
    if (isCancellation(err)) err.code = 'auth/popup-closed-by-user'
    throw err
  }
}

/**
 * Signs in with 'google', 'microsoft' or 'apple' and returns the Firebase ID token the backend verifies.
 * Popups do not work inside the app's WebView, so the Android and iOS apps use the system sign-in screens.
 */
export async function signInWithProvider(providerName) {
  if (!Capacitor.isNativePlatform()) {
    const result = await signInWithPopup(auth, webProviders[providerName])
    return result.user.getIdToken()
  }

  await runNativeSignIn(providerName)
  const { token } = await FirebaseAuthentication.getIdToken()
  return token
}

/**
 * Withdraws the user's "Sign in with Apple" permission for Bletchly, which Apple requires when an account is deleted.
 * Apple only accepts a token from a fresh sign-in, so this opens its sign-in screen. Signing in with an Apple account
 * other than the one behind expectedUid throws 'auth/user-mismatch' and revokes nothing.
 */
export async function revokeAppleSignIn(expectedUid) {
  const isNative = Capacitor.isNativePlatform()
  const result = isNative
    ? await runNativeSignIn('apple')
    : await signInWithPopup(auth, appleProvider)

  if (result.user?.uid !== expectedUid) {
    throw Object.assign(new Error('Signed in with a different Apple account'), { code: 'auth/user-mismatch' })
  }

  if (isNative) {
    // iOS revokes with the authorization code, Android with the access token
    const token = result.credential?.authorizationCode ?? result.credential?.accessToken
    await FirebaseAuthentication.revokeAccessToken({ token })
  } else {
    await revokeAccessToken(auth, OAuthProvider.credentialFromResult(result).accessToken)
  }
}
