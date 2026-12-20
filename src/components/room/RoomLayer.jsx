import VoiceBar from './VoiceBar'
import RoomView from './RoomView'
import IncomingCall from './IncomingCall'
import HutOnboarding from './HutOnboarding'
import './room.css'

/** App-wide Hut surfaces: the ring, the voice bar, the room view and first-entry onboarding. */
export default function RoomLayer() {
  return (
    <>
      <IncomingCall />
      <VoiceBar />
      <RoomView />
      <HutOnboarding />
    </>
  )
}
