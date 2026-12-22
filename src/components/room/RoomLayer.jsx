import VoiceBar from './VoiceBar'
import IncomingCall from './IncomingCall'
import './room.css'

/**
 * App-wide Hut surfaces: the ring, and the voice bar for the call in the background. The room view and the first-entry
 * setup live in MainLayout's stage.
 */
export default function RoomLayer() {
  return (
    <>
      <IncomingCall />
      <VoiceBar />
    </>
  )
}
