import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import useRoomStore from '../../store/roomStore'

export default function ScreenShareStage() {
  const { t } = useTranslation()
  const screenShare = useRoomStore((state) => state.screenShare)
  const videoRef = useRef(null)

  useEffect(() => {
    const element = videoRef.current
    const track = screenShare?.track
    if (!track || !element) return undefined
    track.attach(element)
    return () => {
      track.detach(element)
    }
  }, [screenShare?.track])

  if (!screenShare) return null

  return (
    <div className="hut-stage">
      <video ref={videoRef} className="hut-stage__video" autoPlay playsInline muted />
      <span className="hut-stage__label">{t('hut.screen_of', { name: screenShare.name })}</span>
    </div>
  )
}
