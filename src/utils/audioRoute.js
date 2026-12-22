import { Capacitor, registerPlugin } from '@capacitor/core'

// Android native plugin (android/.../AudioRoutePlugin.java): the call's sound on the loudspeaker or the earpiece. The
// browser has no way to choose between them.
const AudioRoute = registerPlugin('AudioRoute')

export const canChooseSpeaker = Capacitor.getPlatform() === 'android'

export const readSpeakerphone = () => AudioRoute.isSpeakerphoneOn().then((result) => result.on)

export const setSpeakerphone = (on) => AudioRoute.setSpeakerphone({ on }).then((result) => result.on)
