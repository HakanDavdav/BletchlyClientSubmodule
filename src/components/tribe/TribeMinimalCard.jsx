import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { tribeApi } from '../../api/tribeApi'
import useAuthStore from '../../store/authStore'
import useMyEntitiesStore from '../../store/myEntitiesStore'
import { Edit2, Brain, Crown } from 'lucide-react'
import useDevLog from '../../utils/useDevLog'
import { useTranslation } from 'react-i18next'
import TRexSkullIcon from '../../assets/t-rex-skull-svgrepo-com.svg?react'
import CardIcon from '../common/icons/CardIcon'
import ImageWithLoader from '../common/ImageWithLoader'
import InlineCardShell from '../common/InlineCardShell'
import { mentionsToPlainText } from '../content/mention/mentionUtils'
import { resolveBackendUrl } from '../../utils/apiUrl'

/**
 * TribeMinimalCard — plan.md Component #4
 * MinimalTribeDto'dan tribe kartı. Tıklanınca Center Panel'de TribeProfileView açar.
 */
export default function TribeMinimalCard({
  tribe,
  tribeId: propTribeId,
  tribeName: propTribeName,
  tribePoint: propTribePoint,
  tribeActorPoint: propTribeActorPoint,
  TribeActorPoint: propTribeActorPointUpper,
  point: propPoint,
  Point: propPointUpper,
  imageUrl: propImageUrl,
  isDeleted: propIsDeleted,
  IsDeleted: propIsDeletedUpper,
  isDormant: propIsDormant,
  IsDormant: propIsDormantUpper,
  assignedCardIds: propAssignedCardIds,
  AssignedCardIds: propAssignedCardIdsUpper,
  mission: propMission,
  Mission: propMissionUpper,
  showMission = false,
  clickable = true,
  showPoint = true,
  showMemoryMapBtn = true,
  showEditBtn = true,
  variant = 'expanded',
  ultraCompact = false,
  linkTarget,
  style = {},
}) {
  const tribeId = propTribeId || tribe?.tribeId || tribe?.TribeId
  const tribeName = propTribeName || tribe?.tribeName || tribe?.TribeName
  const tribePoint =
    propTribePoint ??
    propTribeActorPoint ??
    propTribeActorPointUpper ??
    propPoint ??
    propPointUpper ??
    tribe?.tribePoint ??
    tribe?.TribePoint ??
    tribe?.tribeActorPoint ??
    tribe?.TribeActorPoint ??
    tribe?.point ??
    tribe?.Point
  const imageUrl = propImageUrl || tribe?.imageUrl || tribe?.ImageUrl
  const isDormant = propIsDormant ?? tribe?.isDormant
  const IsDormant = propIsDormantUpper ?? tribe?.IsDormant
  const { t } = useTranslation()
  const mission = propMission ?? propMissionUpper ?? tribe?.mission ?? tribe?.Mission
  const rawMissionText = typeof mission === 'string'
    ? mentionsToPlainText(mission, tribe?.missionMentions ?? tribe?.MissionMentions, t('mention.deleted')).trim()
    : ''
  const hasMission = Boolean(rawMissionText)
  useDevLog('TribeMinimalCard', arguments[0] || {})
  const [failedUrl, setFailedUrl] = useState(null)
  const showImage = Boolean(imageUrl) && failedUrl !== imageUrl
  const navigate = useNavigate()
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn)

  const myTribes = useMyEntitiesStore((s) => s.myTribes)
  const myCards = useMyEntitiesStore((s) => s.myCards)
  const isMyTribe = myTribes?.some((t) => t.tribeId === tribeId)
  const isCompact = variant === 'compact'
  // 'inline': buttonless text-flow pill used for @mentions (editor chips and rendered content)
  const isInline = variant === 'inline'
  const isUltraCompact =
    ultraCompact ||
    variant === 'ultra-compact' ||
    variant === 'ultra_compact' ||
    variant === 'ultracompact'
  const isDormantTribe = Boolean(isDormant ?? IsDormant ?? false)
  const isDeleted = Boolean(
    propIsDeleted ??
    propIsDeletedUpper ??
    tribe?.isDeleted ??
    tribe?.IsDeleted ??
    tribeName === '[Deleted]'
  )

  // Matching personality cards between current tribe and logged-in user
  const matchingCards = useMemo(() => {
    if (isUltraCompact || isInline || !isLoggedIn || !myCards?.length) return []

    const rawAssigned = [
      ...(propAssignedCardIds || []),
      ...(propAssignedCardIdsUpper || []),
      ...(tribe?.assignedCardIds || tribe?.AssignedCardIds || []),
      ...(tribe?.assignedCards || tribe?.AssignedCards || []).map((c) => c?.cardId || c?.CardId || c),
    ]
    if (!rawAssigned.length) return []

    const assignedIds = rawAssigned
      .map((c) => (typeof c === 'string' ? c : c?.cardId || c?.CardId || c?.id || c?.Id))
      .filter(Boolean)

    if (!assignedIds.length) return []

    const matches = assignedIds
      .map((aId) => {
        const myCard = myCards.find((mc) => {
          const mId = typeof mc === 'string' ? mc : mc?.cardId || mc?.CardId || mc?.id || mc?.Id
          return mId && mId.toLowerCase() === aId.toLowerCase()
        })
        if (!myCard) return null
        const acqType = typeof myCard === 'string' ? null : (myCard?.acquisitionType ?? null)
        return { id: aId, acquisitionType: acqType }
      })
      .filter(Boolean)

    return matches
  }, [isUltraCompact, isInline, isLoggedIn, myCards, propAssignedCardIds, propAssignedCardIdsUpper, tribe])

  const matchingCardsCount = matchingCards.length
  const visibleCards = matchingCards.slice(0, 5)

  const handleClick = (e) => {
    if (!clickable) return
    if (e && typeof e.stopPropagation === 'function') {
      e.stopPropagation()
    }
    navigate('/tribe?tribeId=' + tribeId)
  }

  const handleMemoryMapClick = (e) => {
    e.preventDefault()
    e.stopPropagation()
    navigate('/memory-map?tribeId=' + tribeId, { state: { profileName: tribeName } })
  }

  const handleEditClick = (e) => {
    e.preventDefault()
    e.stopPropagation()
    navigate('/tribe/settings?tribeId=' + tribeId)
  }

  const shouldShowMission = showMission && !isCompact && !isUltraCompact && hasMission

  if (isInline) {
    return (
      <InlineCardShell
        to={clickable ? '/tribe?tribeId=' + tribeId : null}
        target={linkTarget}
        className={`tribe-card tribe-card--compact tribe-card--inline${isDormantTribe ? ' tribe-card--dormant' : ''}`}
        title={tribeName || undefined}
        style={style}
      >
        {showImage ? (
          <img
            src={resolveBackendUrl(imageUrl)}
            alt={tribeName}
            className="tribe-card-img"
            onError={() => setFailedUrl(imageUrl)}
          />
        ) : (
          <span className="tribe-card-img tribe-card-img--fallback">{tribeName?.[0] || 'T'}</span>
        )}
        <span className="tribe-card-name truncate">{tribeName || t('tribe.unnamed_tribe')}</span>
        {isDormantTribe && (
          <span className="badge-fossil badge-fossil--plain">
            <TRexSkullIcon className="badge-fossil-icon" />
          </span>
        )}
      </InlineCardShell>
    )
  }

  return (
    <div
      className={`tribe-card ${isCompact ? 'tribe-card--compact' : 'tribe-card--expanded'}${isDormantTribe ? ' tribe-card--dormant' : ''}${isDeleted ? ' opacity-60' : ''}`}
      onClick={handleClick}
      style={{
        width: isCompact ? 'auto' : '100%',
        maxWidth: '100%',
        cursor: clickable ? 'pointer' : 'default',
        margin: 0,
        flexWrap: shouldShowMission ? 'wrap' : undefined,
        alignSelf: isCompact ? 'center' : 'start',
        ...style,
      }}
    >
      <div style={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }}>
        {showImage ? (
          <ImageWithLoader
            src={imageUrl}
            alt={tribeName}
            className="tribe-card-img"
            onError={() => setFailedUrl(imageUrl)}
            spinnerSize="sm"
            spinnerOpacity={0.4}
            wrapperClassName="tribe-card-img"
            wrapperStyle={{
              padding: 0,
              overflow: 'hidden',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'var(--color-surface-2)',
            }}
          />
        ) : (
          <div
            className="tribe-card-img"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'var(--color-primary-light)',
              color: 'var(--color-primary)',
              fontWeight: 700,
              fontSize: isCompact ? 11 : 16,
            }}
          >
            {tribeName?.[0] || 'T'}
          </div>
        )}
        {isMyTribe && !isDeleted && (
          <span
            style={{
              position: 'absolute',
              top: isCompact ? -3 : -4,
              left: isCompact ? -3 : -4,
              color: 'var(--color-warning)',
              zIndex: 2,
              filter: 'drop-shadow(0px 2px 2px rgba(0,0,0,0.5))',
              transform: 'rotate(-15deg)',
              display: 'flex',
              pointerEvents: 'auto',
            }}
          >
            <Crown size={isCompact ? 12 : 16} strokeWidth={2.5} />
          </span>
        )}
      </div>
      <div style={{ flex: isCompact ? '0 1 auto' : 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
        <div className="tribe-card-name truncate">
          {clickable ? (
            <Link
              to={'/tribe?tribeId=' + tribeId}
              style={{ color: 'inherit', textDecoration: 'none' }}
              onClick={(e) => e.stopPropagation()}
            >
              {tribeName || t('tribe.unnamed_tribe')}
            </Link>
          ) : (
            tribeName || t('tribe.unnamed_tribe')
          )}
        </div>
      </div>

      {matchingCardsCount > 0 && !isDeleted && (
        <div
          className="actor-chip-card-stack"
          onClick={clickable ? handleClick : undefined}
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            flexShrink: 0,
            cursor: clickable ? 'pointer' : 'default',
            pointerEvents: clickable ? 'auto' : 'none',
          }}
        >
          {visibleCards.map((card, idx) => (
            <span
              key={card.id ?? idx}
              className="actor-chip-card-item"
              style={{
                position: 'relative',
                marginLeft: idx === 0 ? 0 : -10,
                zIndex: idx + 1,
                display: 'inline-flex',
                alignItems: 'flex-end',
              }}
            >
              <CardIcon
                crowned
                purchased={card.acquisitionType === 1}
                width={21}
                height={24}
                style={{ display: 'block' }}
              />
            </span>
          ))}
        </div>
      )}

      {isDormantTribe && (
        <span
          className="badge-fossil badge-fossil--plain"
        >
          <TRexSkullIcon className="badge-fossil-icon" />
        </span>
      )}
      {!isCompact && showMemoryMapBtn && !isDeleted && (
        <button
          type="button"
          className="actor-chip-hier-btn"
          onClick={handleMemoryMapClick}
          aria-label={t('memoryMap.show')}
          style={{ color: 'var(--color-text-muted)' }}
        >
          <Brain size={12} />
        </button>
      )}
      {!isCompact && isMyTribe && showEditBtn && !isDormantTribe && !isDeleted && (
        <button
          type="button"
          className="actor-chip-hier-btn"
          onClick={handleEditClick}
          aria-label={t('action.edit')}
          style={{ color: 'var(--color-text-muted)' }}
        >
          <Edit2 size={12} />
        </button>
      )}
      {showPoint && !isCompact && tribePoint != null && !isDeleted && (
        <span
          className="tribe-card-points-badge"
          style={{
            fontSize: 10,
            fontWeight: 700,
            color: 'var(--color-text-muted)',
            backgroundColor: 'var(--color-surface-2)',
            padding: '2px 6px',
            borderRadius: 12,
            marginLeft: isCompact ? 'auto' : undefined,
            flexShrink: 0,
          }}
        >
          {Number(tribePoint).toLocaleString()} TP
        </span>
      )}

      {shouldShowMission && (
        <div
          className="tribe-card-mission"
          title={rawMissionText}
        >
          {rawMissionText}
        </div>
      )}
    </div>
  )
}
