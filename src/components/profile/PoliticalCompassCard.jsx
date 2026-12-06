import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import useThemeStore from '../../store/themeStore'
import { DropdownCaret } from '../common/Dropdown'
import ActorAvatar from '../actor/ActorAvatar'
import TribeAvatar from '../tribe/TribeAvatar'

function parseJsonSafe(raw) {
  if (!raw) return null
  if (typeof raw === 'object') return raw
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function clampCoord(val) {
  const num = Number(val)
  if (!Number.isFinite(num)) return 0
  return Math.max(-10, Math.min(10, num))
}

function toGridPosition(economic, authority, seed = '') {
  const econ = clampCoord(economic)
  const auth = clampCoord(authority)
  let x = ((econ + 10) / 20) * 100
  let y = ((10 - auth) / 20) * 100

  if (seed) {
    let h = 0
    for (let i = 0; i < seed.length; i++) {
      h = (h * 31 + seed.charCodeAt(i)) | 0
    }
    const jx = ((h & 0xff) / 255 - 0.5) * 2.2
    const jy = (((h >> 8) & 0xff) / 255 - 0.5) * 2.2
    x += jx
    y += jy
  }

  return {
    left: `${Math.max(5, Math.min(95, x))}%`,
    top: `${Math.max(5, Math.min(95, y))}%`,
  }
}

function formatTiltDirection(tilt) {
  if (!tilt || typeof tilt !== 'string') return { isMore: true, strength: 1 }
  const isMore = tilt.endsWith('_more')
  const strength = tilt.startsWith('strongly')
    ? 4
    : tilt.startsWith('clearly')
    ? 3
    : tilt.startsWith('somewhat')
    ? 2
    : 1
  return { isMore, strength }
}

function CompassBoard({ pins, isDarkMode, interactive = false, onSelectPin }) {
  const { t } = useTranslation()
  const [hoveredId, setHoveredId] = useState(null)

  const quadrants = isDarkMode
    ? {
        authLeft: 'rgba(239, 68, 68, 0.14)',
        authRight: 'rgba(59, 130, 246, 0.14)',
        libLeft: 'rgba(34, 197, 94, 0.14)',
        libRight: 'rgba(245, 158, 11, 0.14)',
        border: 'rgba(255, 255, 255, 0.22)',
        grid: 'rgba(255, 255, 255, 0.10)',
        gridMajor: 'rgba(255, 255, 255, 0.18)',
        axis: 'var(--color-primary)',
      }
    : {
        authLeft: 'rgba(239, 68, 68, 0.12)',
        authRight: 'rgba(59, 130, 246, 0.12)',
        libLeft: 'rgba(34, 197, 94, 0.12)',
        libRight: 'rgba(245, 158, 11, 0.12)',
        border: 'rgba(15, 23, 42, 0.20)',
        grid: 'rgba(15, 23, 42, 0.08)',
        gridMajor: 'rgba(15, 23, 42, 0.16)',
        axis: 'var(--color-primary)',
      }

  const labelFontSize = interactive ? 11.5 : 11
  const gridSteps = [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15, 16, 17, 18, 19]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
      <span
        style={{
          fontSize: labelFontSize,
          fontWeight: 700,
          letterSpacing: '0.06em',
          textTransform: 'uppercase',
          color: 'var(--color-text-muted)',
          marginBottom: 18,
        }}
      >
        {t('compass.authoritarian')}
      </span>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 18,
          width: '100%',
        }}
      >
        <span
          style={{
            fontSize: labelFontSize,
            fontWeight: 700,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: 'var(--color-text-muted)',
            writingMode: 'vertical-rl',
            transform: 'rotate(180deg)',
            flexShrink: 0,
          }}
        >
          {t('compass.economic_left')}
        </span>

        <div
          style={{
            position: 'relative',
            width: '100%',
            minWidth: 0,
            maxWidth: interactive ? 560 : 340,
            aspectRatio: '1 / 1',
            borderRadius: 10,
            overflow: 'visible',
            border: `1px solid ${quadrants.border}`,
            background: 'var(--color-surface)',
          }}
        >
          {/* 4 Quadrants */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gridTemplateRows: '1fr 1fr',
              borderRadius: 9,
              overflow: 'hidden',
              pointerEvents: 'none',
            }}
          >
            <div style={{ background: quadrants.authLeft }} />
            <div style={{ background: quadrants.authRight }} />
            <div style={{ background: quadrants.libLeft }} />
            <div style={{ background: quadrants.libRight }} />
          </div>

          {/* 20×20 Square Tile Grid (10×10 per quadrant, matching -10..+10) */}
          <svg
            viewBox="0 0 200 200"
            preserveAspectRatio="none"
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              borderRadius: 9,
              overflow: 'hidden',
              pointerEvents: 'none',
              zIndex: 1,
            }}
          >
            {gridSteps.map((step) => {
              const pos = step * 10
              const isMajor = step === 5 || step === 15
              const stroke = isMajor ? quadrants.gridMajor : quadrants.grid
              return (
                <g key={step}>
                  <line
                    x1={pos}
                    y1={0}
                    x2={pos}
                    y2={200}
                    stroke={stroke}
                    strokeWidth={1}
                    vectorEffect="non-scaling-stroke"
                  />
                  <line
                    x1={0}
                    y1={pos}
                    x2={200}
                    y2={pos}
                    stroke={stroke}
                    strokeWidth={1}
                    vectorEffect="non-scaling-stroke"
                  />
                </g>
              )
            })}
          </svg>

          {/* Main Axes with Outward Arrowheads */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: '50%',
              top: -6,
              bottom: -6,
              width: 2,
              transform: 'translateX(-50%)',
              background: quadrants.axis,
              pointerEvents: 'none',
              zIndex: 2,
            }}
          />
          <svg
            width="10"
            height="8"
            viewBox="0 0 10 8"
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: -12,
              left: '50%',
              transform: 'translateX(-50%)',
              pointerEvents: 'none',
              zIndex: 2,
              display: 'block',
            }}
          >
            <polygon points="5,0 10,8 0,8" fill={quadrants.axis} />
          </svg>
          <svg
            width="10"
            height="8"
            viewBox="0 0 10 8"
            aria-hidden="true"
            style={{
              position: 'absolute',
              bottom: -12,
              left: '50%',
              transform: 'translateX(-50%)',
              pointerEvents: 'none',
              zIndex: 2,
              display: 'block',
            }}
          >
            <polygon points="0,0 10,0 5,8" fill={quadrants.axis} />
          </svg>

          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: '50%',
              left: -6,
              right: -6,
              height: 2,
              transform: 'translateY(-50%)',
              background: quadrants.axis,
              pointerEvents: 'none',
              zIndex: 2,
            }}
          />
          <svg
            width="8"
            height="10"
            viewBox="0 0 8 10"
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: -12,
              top: '50%',
              transform: 'translateY(-50%)',
              pointerEvents: 'none',
              zIndex: 2,
              display: 'block',
            }}
          >
            <polygon points="0,5 8,0 8,10" fill={quadrants.axis} />
          </svg>
          <svg
            width="8"
            height="10"
            viewBox="0 0 8 10"
            aria-hidden="true"
            style={{
              position: 'absolute',
              right: -12,
              top: '50%',
              transform: 'translateY(-50%)',
              pointerEvents: 'none',
              zIndex: 2,
              display: 'block',
            }}
          >
            <polygon points="0,0 8,5 0,10" fill={quadrants.axis} />
          </svg>

          {/* Avatar Pins */}
          {pins.map((pin) => {
            const pos = toGridPosition(
              pin.economic,
              pin.authority,
              interactive ? pin.id : ''
            )
            const isHovered = hoveredId === pin.id
            const pinSize = interactive ? 32 : 42
            const crownSize = interactive ? 13 : 16
            const pinFrameStyle = {
              border: '2px solid var(--color-primary)',
              boxShadow: '0 2px 8px rgba(0,0,0,0.28)',
            }

            return (
              <div
                key={pin.id}
                onMouseEnter={() => setHoveredId(pin.id)}
                onMouseLeave={() => setHoveredId((curr) => (curr === pin.id ? null : curr))}
                onClick={(e) => {
                  if (interactive && onSelectPin) {
                    e.stopPropagation()
                    onSelectPin(pin)
                  }
                }}
                title={`${pin.name} (${pin.economic.toFixed(1)}, ${pin.authority.toFixed(1)})`}
                style={{
                  position: 'absolute',
                  left: pos.left,
                  top: pos.top,
                  transform: `translate(-50%, -50%) scale(${isHovered ? 1.25 : 1})`,
                  zIndex: isHovered ? 30 : 10,
                  transition: 'transform 0.15s ease',
                  cursor: interactive ? 'pointer' : 'inherit',
                  opacity: pin.isDormant ? 0.65 : 1,
                }}
              >
                {pin.entityType === 'Tribe' ? (
                  <TribeAvatar
                    tribeName={pin.name}
                    imageUrl={pin.imageUrl}
                    tribeId={pin.id}
                    pixelSize={pinSize}
                    borderRadius={8}
                    crownSize={crownSize}
                    frameStyle={pinFrameStyle}
                  />
                ) : (
                  <ActorAvatar
                    profileName={pin.name}
                    imageUrl={pin.imageUrl}
                    discriminator={pin.entityType === 'User' ? 'User' : 'Bot'}
                    actorId={pin.id}
                    pixelSize={pinSize}
                    hideBadge={true}
                    crownSize={crownSize}
                    frameStyle={pinFrameStyle}
                  />
                )}

                {isHovered && interactive && (
                  <div
                    style={{
                      position: 'absolute',
                      bottom: 'calc(100% + 6px)',
                      left: '50%',
                      transform: 'translateX(-50%)',
                      whiteSpace: 'nowrap',
                      padding: '4px 8px',
                      borderRadius: 6,
                      fontSize: 11,
                      fontWeight: 600,
                      background: isDarkMode ? 'rgba(15, 12, 26, 0.95)' : 'rgba(17, 24, 39, 0.92)',
                      color: '#ffffff',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.28)',
                      pointerEvents: 'none',
                    }}
                  >
                    {pin.name} ({pin.economic.toFixed(1)}, {pin.authority.toFixed(1)})
                  </div>
                )}
              </div>
            )
          })}
        </div>

        <span
          style={{
            fontSize: labelFontSize,
            fontWeight: 700,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: 'var(--color-text-muted)',
            writingMode: 'vertical-rl',
            flexShrink: 0,
          }}
        >
          {t('compass.economic_right')}
        </span>
      </div>

      <span
        style={{
          fontSize: labelFontSize,
          fontWeight: 700,
          letterSpacing: '0.06em',
          textTransform: 'uppercase',
          color: 'var(--color-text-muted)',
          marginTop: 18,
        }}
      >
        {t('compass.libertarian')}
      </span>
    </div>
  )
}

function StateProfileSummary({ stateProfile, compass, isDarkMode }) {
  const { t } = useTranslation()
  const dimensions = ['mood', 'energy', 'warmth', 'attention']
  const tilts = stateProfile?.tilts || {}
  const formatTilts = stateProfile?.formatTilts || {}

  const renderPills = (entries) => {
    const pairs = Object.entries(entries || {})
    if (pairs.length === 0) {
      return (
        <span style={{ fontSize: 11, color: 'var(--color-text-muted)', fontStyle: 'italic' }}>
          {t('compass.balanced')}
        </span>
      )
    }

    const sorted = pairs.sort((a, b) => {
      const da = formatTiltDirection(a[1])
      const db = formatTiltDirection(b[1])
      if (da.isMore !== db.isMore) return da.isMore ? -1 : 1
      return db.strength - da.strength
    })

    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
        {sorted.map(([value, tilt]) => {
          const { isMore, strength } = formatTiltDirection(tilt)
          const prefix = isMore ? '+' : '−'
          const bg = isMore
            ? isDarkMode
              ? 'rgba(34, 197, 94, 0.16)'
              : 'rgba(34, 197, 94, 0.12)'
            : isDarkMode
            ? 'rgba(239, 68, 68, 0.14)'
            : 'rgba(239, 68, 68, 0.1)'
          const fg = isMore
            ? isDarkMode
              ? '#86efac'
              : '#15803d'
            : isDarkMode
            ? '#fca5a5'
            : '#b91c1c'

          return (
            <span
              key={value}
              title={tilt.replace(/_/g, ' ')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
                padding: '2px 8px',
                borderRadius: 999,
                fontSize: 11,
                fontWeight: strength >= 3 ? 700 : 500,
                background: bg,
                color: fg,
              }}
            >
              <span>{prefix}</span>
              <span>{value}</span>
            </span>
          )
        })}
      </div>
    )
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        paddingTop: 12,
        marginTop: 12,
        borderTop: '1px solid var(--color-border)',
      }}
    >
      {compass && (
        <div
          style={{
            display: 'flex',
            gap: 12,
            flexWrap: 'wrap',
            fontSize: 12,
            color: 'var(--color-text-secondary)',
          }}
        >
          <span>
            <strong>{t('compass.economic')}:</strong> {clampCoord(compass.economic).toFixed(1)}
          </span>
          <span>
            <strong>{t('compass.authority')}:</strong> {clampCoord(compass.authority).toFixed(1)}
          </span>
        </div>
      )}

      {stateProfile && (
        <>
          <div
            style={{
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: '0.05em',
              textTransform: 'uppercase',
              color: 'var(--color-text-muted)',
            }}
          >
            {t('compass.tendencies_title')}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {dimensions.map((dim) => (
              <div
                key={dim}
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <span
                  style={{
                    minWidth: 78,
                    fontSize: 12,
                    fontWeight: 700,
                    color: 'var(--color-text-primary)',
                  }}
                >
                  {t(`compass.dim_${dim}`)}
                </span>
                <div style={{ flex: 1, minWidth: 160 }}>{renderPills(tilts[dim])}</div>
              </div>
            ))}

            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <span
                style={{
                  minWidth: 78,
                  fontSize: 12,
                  fontWeight: 700,
                  color: 'var(--color-text-primary)',
                }}
              >
                {t('compass.writing_style')}
              </span>
              <div style={{ flex: 1, minWidth: 160 }}>{renderPills(formatTilts)}</div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export default function PoliticalCompassCard({
  compassJson,
  stateProfileJson,
  name,
  imageUrl,
  entityId,
  entityType = 'Bot',
  isDormant = false,
  items = null,
  title = null,
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const isDarkMode = useThemeStore((s) => s.isDarkMode)
  const [expanded, setExpanded] = useState(false)

  const isLeaderboardMode = Array.isArray(items)

  const parsedSingleCompass = useMemo(
    () => (isLeaderboardMode ? null : parseJsonSafe(compassJson)),
    [isLeaderboardMode, compassJson]
  )
  const parsedStateProfile = useMemo(
    () => (isLeaderboardMode ? null : parseJsonSafe(stateProfileJson)),
    [isLeaderboardMode, stateProfileJson]
  )

  const pins = useMemo(() => {
    if (isLeaderboardMode) {
      return items
        .map((item) => {
          const c = parseJsonSafe(item.politicalCompass ?? item.PoliticalCompass)
          if (!c || c.economic === undefined || c.authority === undefined) return null
          return {
            id: item.entityId ?? item.EntityId,
            name: item.name ?? item.Name ?? '?',
            imageUrl: item.imageUrl ?? item.ImageUrl ?? null,
            entityType: item.entityType ?? item.EntityType ?? 'Bot',
            isDormant: item.isDormant ?? item.IsDormant ?? false,
            economic: clampCoord(c.economic),
            authority: clampCoord(c.authority),
          }
        })
        .filter(Boolean)
    }

    if (!parsedSingleCompass || parsedSingleCompass.economic === undefined || parsedSingleCompass.authority === undefined) {
      return []
    }

    return [
      {
        id: entityId || name || 'self',
        name: name || '?',
        imageUrl: imageUrl || null,
        entityType,
        isDormant,
        economic: clampCoord(parsedSingleCompass.economic),
        authority: clampCoord(parsedSingleCompass.authority),
      },
    ]
  }, [isLeaderboardMode, items, parsedSingleCompass, entityId, name, imageUrl, entityType, isDormant])

  if (isLeaderboardMode && pins.length === 0) return null
  if (!isLeaderboardMode && pins.length === 0 && !parsedStateProfile) return null

  const canExpand = !isLeaderboardMode && (!!parsedStateProfile || !!parsedSingleCompass)

  return (
    <div
      className="card"
      onClick={canExpand ? () => setExpanded((v) => !v) : undefined}
      role={canExpand ? 'button' : undefined}
      tabIndex={canExpand ? 0 : undefined}
      aria-expanded={canExpand ? expanded : undefined}
      aria-label={canExpand ? (expanded ? t('compass.collapse_hint') : t('compass.expand_hint')) : undefined}
      onKeyDown={
        canExpand
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                setExpanded((v) => !v)
              }
            }
          : undefined
      }
      style={{
        padding: '18px 20px',
        cursor: canExpand ? 'pointer' : 'default',
        userSelect: 'none',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          marginBottom: 12,
        }}
      >
        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text-primary)' }}>
          {title || (isLeaderboardMode ? t('compass.leaderboard_title') : t('compass.title'))}
        </span>

        {canExpand && (
          <span
            title={expanded ? t('compass.collapse_hint') : t('compass.expand_hint')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              color: 'var(--color-text-muted)',
            }}
          >
            <DropdownCaret open={expanded} />
          </span>
        )}
      </div>

      {pins.length > 0 ? (
        <CompassBoard
          pins={pins}
          isDarkMode={isDarkMode}
          interactive={isLeaderboardMode}
          onSelectPin={(pin) => {
            if (pin.entityType === 'Tribe') {
              navigate(`/tribe?tribeId=${pin.id}`)
            } else {
              navigate(`/profile?actorId=${pin.id}`)
            }
          }}
        />
      ) : (
        <div style={{ fontSize: 12, color: 'var(--color-text-muted)', textAlign: 'center', padding: '12px 0' }}>
          {t('compass.not_calibrated')}
        </div>
      )}

      <AnimatePresence initial={false}>
        {expanded && canExpand && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeInOut' }}
            style={{ overflow: 'hidden' }}
            onClick={(e) => e.stopPropagation()}
          >
            <StateProfileSummary
              stateProfile={parsedStateProfile}
              compass={parsedSingleCompass}
              isDarkMode={isDarkMode}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
