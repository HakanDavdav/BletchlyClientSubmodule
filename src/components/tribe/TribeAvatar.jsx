import { useState } from 'react'
import { Crown } from 'lucide-react'
import useMyEntitiesStore from '../../store/myEntitiesStore'
import ImageWithLoader from '../common/ImageWithLoader'

/**
 * TribeAvatar — klan görseli veya baş harf fallback + sahip olunan klanlar için altın taç.
 * TribeMinimalCard ve PoliticalCompassCard gibi ortak yüzeylerde tek avatar çekirdeği sağlar.
 */
export default function TribeAvatar({
  tribeName,
  imageUrl,
  tribeId,
  isCompact = false,
  isDeleted = false,
  hideCrown = false,
  crownSize = null,
  pixelSize = null,
  borderRadius = null,
  className = 'tribe-card-img',
  frameStyle = null,
  onClick,
}) {
  const [failedUrl, setFailedUrl] = useState(null)
  const myTribes = useMyEntitiesStore((s) => s.myTribes)
  const isMyTribe = !hideCrown && !isDeleted && myTribes?.some((t) => t.tribeId === tribeId)
  const showImage = Boolean(imageUrl) && failedUrl !== imageUrl
  const initial = tribeName?.[0]?.toUpperCase() || 'T'

  const customDimStyle = pixelSize
    ? {
        width: pixelSize,
        height: pixelSize,
        borderRadius: borderRadius ?? 8,
        fontSize: Math.max(11, Math.round(pixelSize * 0.36)),
      }
    : borderRadius != null
      ? { borderRadius }
      : null

  const resolvedCrownSize = crownSize || (isCompact ? 12 : 16)
  const crownOffset = isCompact ? -3 : -4

  const handleClick = (e) => {
    if (onClick) {
      e.preventDefault()
      e.stopPropagation()
      onClick(tribeId, e)
    }
  }

  return (
    <div
      style={{
        position: 'relative',
        display: 'inline-flex',
        flexShrink: 0,
        cursor: onClick ? 'pointer' : undefined,
      }}
      onClick={onClick ? handleClick : undefined}
    >
      {showImage ? (
        <ImageWithLoader
          src={imageUrl}
          alt={tribeName || 'Tribe'}
          className={pixelSize ? '' : className}
          style={
            pixelSize
              ? { width: '100%', height: '100%', objectFit: 'cover', display: 'block' }
              : undefined
          }
          onError={() => setFailedUrl(imageUrl)}
          spinnerSize="sm"
          spinnerOpacity={0.4}
          wrapperClassName={pixelSize ? '' : className}
          wrapperStyle={{
            padding: 0,
            overflow: 'hidden',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--color-surface-2)',
            boxSizing: 'border-box',
            ...customDimStyle,
            ...frameStyle,
          }}
        />
      ) : (
        <div
          className={pixelSize ? '' : className}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--color-primary-light)',
            color: 'var(--color-primary)',
            fontWeight: 700,
            fontSize: isCompact ? 11 : 16,
            boxSizing: 'border-box',
            flexShrink: 0,
            ...customDimStyle,
            ...frameStyle,
          }}
        >
          {initial}
        </div>
      )}

      {isMyTribe && (
        <span
          style={{
            position: 'absolute',
            top: crownSize ? -(crownSize * 0.25) : crownOffset,
            left: crownSize ? -(crownSize * 0.15) : crownOffset,
            color: 'var(--color-warning)',
            zIndex: 2,
            filter: 'drop-shadow(0px 2px 2px rgba(0,0,0,0.5))',
            transform: 'rotate(-15deg)',
            display: 'flex',
            pointerEvents: 'auto',
          }}
        >
          <Crown size={resolvedCrownSize} strokeWidth={2.5} />
        </span>
      )}
    </div>
  )
}
