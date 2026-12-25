import { useEffect, useRef, useState } from 'react'
import { MonitorUp, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import ActorAvatar from '../actor/ActorAvatar'
import ModalPortal from '../common/ModalPortal'
import useRoomStore from '../../store/roomStore'
import { watchScreenShare } from '../../utils/livekitRoom'

function ScreenVideo({ track, onWide }) {
  const videoRef = useRef(null)

  useEffect(() => {
    const element = videoRef.current
    track.attach(element)
    return () => {
      track.detach(element)
    }
  }, [track])

  // Whether the screen is wider than tall, whenever its size is known or changes
  useEffect(() => {
    if (!onWide) return undefined
    const element = videoRef.current
    const report = () => onWide(element.videoWidth > element.videoHeight)
    element.addEventListener('loadedmetadata', report)
    element.addEventListener('resize', report)
    if (element.videoWidth) report()
    return () => {
      element.removeEventListener('loadedmetadata', report)
      element.removeEventListener('resize', report)
    }
  }, [onWide])

  return <video ref={videoRef} autoPlay playsInline muted />
}

/**
 * The shared screens above the people, as a deck: the watched one plays in front, the others wait behind it with their
 * top edge showing. A click on a card behind brings it to the front; a click on the front one enlarges it to the whole
 * window, and a click, X, Escape or back shrinks it. On a phone held upright a wide screen enlarges sideways, along the
 * phone's length (room.css): turned, the phone shows it upright and full screen.
 */
export default function ScreenShareStage() {
  const { t } = useTranslation()
  const screenShares = useRoomStore((state) => state.screenShares)
  const watchedShareIdentity = useRoomStore((state) => state.watchedShareIdentity)
  // The enlarged track, so a share that ends or another screen brought to the front does not open enlarged.
  const [enlargedTrack, setEnlargedTrack] = useState(null)
  const [isWide, setIsWide] = useState(false)
  const watched = screenShares.find((share) => share.identity === watchedShareIdentity)
  const enlarged = Boolean(watched) && enlargedTrack === watched.track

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

  if (!watched) return null
  const labelOf = (share) => (share.isLocal ? t('hut.your_screen') : t('hut.screen_of', { name: share.name }))
  // The cards keep their order in the page, so a card moving to the front slides there instead of being rebuilt
  const behind = screenShares.filter((share) => share !== watched)

  return (
    <>
      <div className="hut-deck" style={{ '--deck-size': screenShares.length }}>
        {screenShares.map((share) =>
          share === watched ? (
            <button
              key={share.identity}
              type="button"
              className={`hut-deck__card hut-stage${enlarged ? ' is-enlarged' : ''}`}
              style={{ '--deck-depth': 0 }}
              onClick={() => setEnlargedTrack(share.track)}
              aria-label={t('hut.enlarge')}
              title={t('hut.enlarge')}
            >
              <ScreenVideo track={share.track} />
              <span className="hut-stage__label">{labelOf(share)}</span>
            </button>
          ) : (
            <button
              key={share.identity}
              type="button"
              className="hut-deck__card hut-deck__card--behind"
              style={{ '--deck-depth': behind.indexOf(share) + 1 }}
              onClick={() => watchScreenShare(share.identity)}
              aria-label={t('hut.watch_screen', { screen: labelOf(share) })}
              title={t('hut.watch_screen', { screen: labelOf(share) })}
            >
              <span className="hut-deck__tab">
                <ActorAvatar
                  profileName={share.name}
                  imageUrl={share.imageUrl}
                  actorId={share.identity}
                  discriminator="User"
                  size="sm"
                  hideBadge
                />
                <span className="truncate">{labelOf(share)}</span>
                <MonitorUp size={14} aria-hidden="true" />
              </span>
            </button>
          )
        )}
      </div>

      {enlarged && (
        <ModalPortal>
          <div
            className={`image-lightbox-backdrop hut-stage-full${isWide ? ' is-wide' : ''}`}
            role="dialog"
            aria-modal="true"
            aria-label={labelOf(watched)}
            onClick={() => setEnlargedTrack(null)}
          >
            <ScreenVideo track={watched.track} onWide={setIsWide} />
            <div className="image-lightbox-header">
              <span className="image-lightbox-title">{labelOf(watched)}</span>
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
