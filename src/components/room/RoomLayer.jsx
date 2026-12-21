import VoiceBar from './VoiceBar'
import IncomingCall from './IncomingCall'
import HutOnboarding from './HutOnboarding'
import './room.css'

/** App-wide Hut surfaces: the ring, the voice bar and first-entry onboarding. The room view lives in MainLayout's stage. */
export default function RoomLayer() {
  return (
    <>
      <IncomingCall />
      <VoiceBar />
      <HutOnboarding />
    </>
  )
}
