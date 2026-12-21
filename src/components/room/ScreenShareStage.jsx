import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import ModalPortal from '../common/ModalPortal'
import useRoomStore from '../../store/roomStore'

function ScreenVideo({ track }) {
  const videoRef = useRef(null)

  useEffect(() => {
    const element = videoRef.current
    track.attach(element)
    return () => {
      track.detach(element)
    }
  }, [track])

  return <video ref={videoRef} autoPlay playsInline muted />
}

/** The shared screen above the participants. A click enlarges it to the whole window; a click, X, Escape or back shrinks it. */
export default function ScreenShareStage() {
  const { t } = useTranslation()
  const screenShare = useRoomStore((state) => state.screenShare)
  // The enlarged track, so a share that ends and a new one that starts does not open enlarged.
  const [enlargedTrack, setEnlargedTrack] = useState(null)
  const enlarged = Boolean(screenShare) && enlargedTrack === screenShare.track

  useEffect(() => {
    if (!enlarged) return undefined
    const shrinkOnEscape = (event) => {
      if (event.key === 'Escape') setEnlargedTrack(null)
    }
    const shrinkOnBack = (event) => {
      event.preventDefault()
      setEnlargedTrack(null)
    }
    window.addEventListener('keydown', shrinkOnEscape)
    window.addEventListener('app-back-navigation', shrinkOnBack)
    return () => {
      window.removeEventListener('keydown', shrinkOnEscape)
      window.removeEventListener('app-back-navigation', shrinkOnBack)
    }
  }, [enlarged])

  if (!screenShare) return null
  const label = t('hut.screen_of', { name: screenShare.name })

  return (
    <>
      <button
        type="button"
        className={`hut-stage${enlarged ? ' is-enlarged' : ''}`}
        onClick={() => setEnlargedTrack(screenShare.track)}
        aria-label={t('hut.enlarge')}
        title={t('hut.enlarge')}
      >
        <ScreenVideo track={screenShare.track} />
        <span className="hut-stage__label">{label}</span>
      </button>

      {enlarged && (
        <ModalPortal>
          <div
            className="image-lightbox-backdrop hut-stage-full"
            role="dialog"
            aria-modal="true"
            aria-label={label}
            onClick={() => setEnlargedTrack(null)}
          >
            <ScreenVideo track={screenShare.track} />
            <div className="image-lightbox-header">
              <span className="image-lightbox-title">{label}</span>
            </div>
            <button type="button" className="image-lightbox-close" aria-label={t('common.close')} title={t('common.close')}>
              <X size={24} strokeWidth={2.2} />
            </button>
          </div>
        </ModalPortal>
      )}
    </>
  )
}
