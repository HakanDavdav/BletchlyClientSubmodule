import { useState, useMemo, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LogOut,
  UserPlus,
  Edit2,
  ChevronLeft,
  ChevronRight,
  Brain,
  CalendarFold,
  Users,
  Crown,
  Sliders,
  ShieldCheck,
  CirclePlus,
} from 'lucide-react'
import BotFlashCardsIcon from '../components/common/icons/BotFlashCardsIcon'
import { PaginationBar } from '../components/common/PaginationSelect'
import CardContingencyIcon from '../components/common/icons/CardContingencyIcon'
import CardContingencyModifierIcon from '../components/common/icons/CardContingencyModifierIcon'
import FossilIcon from '../components/common/icons/FossilIcon'
import TRexSkullIcon from '../assets/t-rex-skull-svgrepo-com.svg?react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { tribeApi } from '../api/tribeApi'
import BackButton from '../components/common/BackButton'
import { PageTopDockRow } from '../components/layout/PageTopDock'
import { TopicTagList } from '../components/topic/TopicTag'
import { TopicTypes } from '../constants/TopicTypes'
import { TribeRoles } from '../constants/enums'
import ImageWithLoader from '../components/common/ImageWithLoader'
import ImagePreviewModal from '../components/common/ImagePreviewModal'
import ActorMinimalCard from '../components/actor/ActorMinimalCard'
import InfiniteScrollStatus from '../components/common/InfiniteScrollStatus'
import FossilTogglePill from '../components/common/FossilTogglePill'
import PostCard from '../components/content/PostCard'
import CardSlots from '../components/card/CardSlots'
import ProfileModifiersModal from '../components/profile/ProfileModifiersModal'
import PoliticalCompassCard from '../components/profile/PoliticalCompassCard'
import MemoryTraitsDropdown from '../components/common/MemoryTraitsDropdown'
import useIsMobile from '../hooks/useIsMobile'
import useCollapsibleHeader from '../hooks/useCollapsibleHeader'
import useAuthStore from '../store/authStore'
import useMyEntitiesStore from '../store/myEntitiesStore'
import useUIStore from '../store/uiStore'
import useDevLog from '../utils/useDevLog'
import { useTranslation } from 'react-i18next'
import TribeRoomCard from '../components/room/TribeRoomCard'
import TribeChat from '../components/room/TribeChat'
import useDocumentTitle from '../hooks/useDocumentTitle'
import { getQueryErrorMessage } from '../utils/errorHelper'
import { formatDate } from '../utils/formatDate'
import { buildOwnedCardIdSet, sortCardsOwnedFirst } from '../utils/cardOwnership'
import { getMemoryEmblems } from '../components/common/MemoryEmblems'
import MentionText from '../components/content/mention/MentionText'

export default function TribePage({ tribeId: propTribeId = null, embedded = false }) {
  const [searchParams] = useSearchParams()
  const tribeId = propTribeId || searchParams.get('tribeId')
  const [postsPage, setPostsPage] = useState(1)
  const inferredPerPage = 5
  useDevLog('TribePage', arguments[0] || {})
  const { actorId: currentUserId, isLoggedIn } = useAuthStore()
  const myCards = useMyEntitiesStore((state) => state.myCards)
  const myTribes = useMyEntitiesStore((state) => state.myTribes)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  const [isBouncing, setIsBouncing] = useState(false)
  const [modifiersModalOpen, setModifiersModalOpen] = useState(false)
  const [tribeImgFailed, setTribeImgFailed] = useState(false)
  const [isImagePreviewOpen, setIsImagePreviewOpen] = useState(false)
  const [imagePreviewOrigin, setImagePreviewOrigin] = useState(null)
  // Fosil (dormant) üyeler varsayılan olarak gizli.
  const [showFossilMembers, setShowFossilMembers] = useState(false)
  const isMobile = useIsMobile()
  const headerCollapse = useCollapsibleHeader(isMobile)
  const isHeaderCollapsed = headerCollapse.isCollapsed
  // Limitler & Miras paneli açma/kapama durumu (ProfilePage ile ORTAK global state)
  const { isLimitsExpanded, toggleLimits } = useUIStore()

  // Ekstra yüklenen klan üyeleri
  const [extraMembers, setExtraMembers] = useState([])
  const [membersPage, setMembersPage] = useState(1)
  const [hasMoreMembers, setHasMoreMembers] = useState(true)
  const [isLoadingMoreMembers, setIsLoadingMoreMembers] = useState(false)

  useEffect(() => {
    setPostsPage(1)
    setTribeImgFailed(false)
    setIsImagePreviewOpen(false)
    setModifiersModalOpen(false)
    setShowFossilMembers(false)
    setExtraMembers([])
    setMembersPage(1)
    setHasMoreMembers(true)
    setIsLoadingMoreMembers(false)
  }, [tribeId])

  const { data: tribe, isLoading, isError: isTribeError, error: tribeError } = useQuery({
    queryKey: ['tribe', tribeId],
    queryFn: () => tribeApi.getTribe(tribeId).then((r) => r.data?.data ?? null),
    enabled: !!tribeId,
  })

  useDocumentTitle(embedded ? '' : tribe?.tribeName)

  // Birleştirilmiş üyeler listesi (default gelen ilk 10 + sonradan loadMore ile çekilenler)
  const allMembers = useMemo(() => {
    const base = tribe?.tribeMemberships || []
    if (extraMembers.length === 0) return base
    const seen = new Set(base.map((m) => m.actor?.actorId).filter(Boolean))
    const uniqueExtras = extraMembers.filter(
      (m) => m.actor?.actorId && !seen.has(m.actor.actorId)
    )
    return [...base, ...uniqueExtras]
  }, [tribe?.tribeMemberships, extraMembers])

  const sortedTribeCards = useMemo(
    () => sortCardsOwnedFirst(tribe?.personalityCards || [], buildOwnedCardIdSet(myCards || [])),
    [tribe, myCards]
  )

  const isDormantMember = (member) =>
    Boolean(member?.actor?.isDormant ?? member?.actor?.IsDormant ?? false)

  const visibleMembers = useMemo(() => {
    if (!showFossilMembers) {
      return allMembers.filter((m) => !isDormantMember(m))
    }
    return [...allMembers].sort((a, b) => (isDormantMember(a) ? 1 : 0) - (isDormantMember(b) ? 1 : 0))
  }, [allMembers, showFossilMembers])

  const fossilMemberCount = useMemo(
    () => allMembers.filter((m) => isDormantMember(m)).length,
    [allMembers]
  )

  const handleLoadMoreMembers = async () => {
    if (isLoadingMoreMembers || !hasMoreMembers) return
    setIsLoadingMoreMembers(true)
    const nextPage = membersPage + 1
    try {
      const res = await tribeApi.getTribeMemberships(tribeId, nextPage)
      const data = res.data?.data || []
      if (data.length < 10) {
        setHasMoreMembers(false)
      }
      if (data.length > 0) {
        setExtraMembers((prev) => [...prev, ...data])
        setMembersPage(nextPage)
      } else {
        setHasMoreMembers(false)
      }
    } catch {
      setHasMoreMembers(false)
    } finally {
      setIsLoadingMoreMembers(false)
    }
  }

  const canLoadMoreMembers = hasMoreMembers && (tribe?.memberCount ?? 0) > allMembers.length

  const { data: postsData, isLoading: isPostsLoading } = useQuery({
    queryKey: ['tribe-posts', tribeId, postsPage],
    queryFn: () => tribeApi.getTribePosts(tribeId, postsPage).then((res) => res.data?.data),
    enabled: !!tribeId,
  })

  const joinMutation = useMutation({
    mutationFn: () => tribeApi.joinTribe(tribeId),
    meta: { showErrorToast: true },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tribe', tribeId] })
      useMyEntitiesStore.getState().fetchMyTribes()
    },
  })

  const leaveMutation = useMutation({
    mutationFn: () => tribeApi.leaveTribe(tribeId),
    meta: { showErrorToast: true },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tribe', tribeId] })
      useMyEntitiesStore.getState().fetchMyTribes()
    },
  })

  if (isLoading)
    return (
      <div className="flex justify-center" style={{ padding: 40 }}>
        <div className="spinner spinner-lg" />
      </div>
    )
  if (isTribeError || !tribe) return <div className="empty-state">{getQueryErrorMessage(tribeError, t, true)}</div>

  const totalPages = Math.max(1, Math.ceil((tribe.postCount || 0) / inferredPerPage))

  const isDormant = Boolean(tribe.isDormant ?? tribe.IsDormant ?? false)
  const isDeleted = Boolean(tribe.isDeleted ?? tribe.IsDeleted ?? (tribe.tribeName === '[Deleted]'))
  const isMember =
    tribe.tribeMemberships?.some((m) => m.actor?.actorId === currentUserId) ||
    myTribes?.some((t) => t.tribeId === tribeId)
  // Klan ayarları sayfası, altında en az bir rol bulunan herkese (TribeSenior ve üstü) üye yönetimi için açılır;
  // klanı düzenleme/kart bölümleri ise sayfa içinde TribeAssistantLeader ve üstüne ayrılır (bkz. TribeSettingsPage).
  const myTribeRoleName = tribe.tribeMemberships?.find(
    (m) => m.actor?.actorId === currentUserId
  )?.roleName
  const canManageMembers = (TribeRoles[myTribeRoleName] || 0) > TribeRoles.TribeMember
  const isMyTribe = myTribes?.some((t) => t.tribeId === tribeId)

  const rawGrade = tribe.tribeGrade
  const gradeMap = {
    0: 'A',
    1: 'B',
    2: 'C',
    3: 'D',
    4: 'F',
    A: 'A',
    B: 'B',
    C: 'C',
    D: 'D',
    F: 'F',
  }
  const tribeGradeLabel =
    rawGrade !== null && rawGrade !== undefined
      ? gradeMap[rawGrade] || (typeof rawGrade === 'string' ? rawGrade : 'F')
      : 'F'
  const gradeColorMap = {
    A: '#22C55E',
    B: '#84CC16',
    C: '#F59E0B',
    D: '#F97316',
    F: '#EF4444',
  }
  const tribeGradeColor = gradeColorMap[tribeGradeLabel] || '#EF4444'

  const capabilityEmblems = [
    {
      key: 'default',
      label: t('tribe.capability_default'),
      description: `${t('tribe.capability_default')}: ${t('tribe.capability_default_desc')}`,
      Icon: ShieldCheck,
      tone: 'default',
      size: 25,
    },
    ...(isDormant
      ? [
          {
            key: 'fossil',
            label: t(
              'common.fossil_tribe_desc'
            ),
            description: t(
              'common.fossil_tribe_desc'
            ),
            Icon: FossilIcon,
            tone: 'fossil',
            size: 24,
          },
        ]
      : []),
  ]
  const memoryEmblems = getMemoryEmblems(tribe, t)

  const collapseHeaderButton = (
    <button
      type="button"
      className="btn-icon page-back-button"
      onClick={headerCollapse.toggle}
      title={isHeaderCollapsed ? t('common.expand') : t('common.collapse')}
      aria-label={isHeaderCollapsed ? t('common.expand') : t('common.collapse')}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 32,
        height: 32,
        padding: 0,
        cursor: 'pointer',
      }}
    >
      <span
        aria-hidden="true"
        style={{
          fontSize: 13,
          lineHeight: 1,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          transform: isHeaderCollapsed ? 'none' : 'rotate(180deg)',
          transformOrigin: '50% 50%',
          transition: 'transform 0.2s ease',
        }}
      >
        ▼
      </span>
    </button>
  )

  return (
    <div className={`flex-col gap-4${embedded ? ' tribe-page-embedded' : ''}`}>
      {embedded ? (
        <div className="flex items-center gap-3 px-2" style={{ marginBottom: 8 }}>
          {collapseHeaderButton}
        </div>
      ) : (
        <PageTopDockRow
          left={
            <>
              <BackButton style={{ marginBottom: 0 }} />
              {collapseHeaderButton}
            </>
          }
          style={{ marginBottom: 8 }}
        />
      )}

      {/* ─── Mobile Compact Bar When Collapsed ─── */}
      {isHeaderCollapsed && !isMobile && (
        <div
          className="mobile-collapsed-identity-bar card"
          style={{
            display: 'none',
            alignItems: 'center',
            gap: 10,
            padding: '8px 12px',
          }}
        >
          <button
            type="button"
            className="btn-icon mobile-collapse-toggle"
            onClick={headerCollapse.expand}
            title={t('common.expand')}
            aria-label={t('common.expand')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 30,
              height: 30,
              padding: 0,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <span aria-hidden="true" style={{ fontSize: 12, lineHeight: 1 }}>▼</span>
          </button>
          <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--color-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {tribe.tribeName}
          </span>
        </div>
      )}

      {/* ─── Collapsible Tribe Header & Members Block ─── */}
      <AnimatePresence initial={false}>
        {(!isHeaderCollapsed || isMobile) && (
          <motion.div
            key="tribe-header-collapsible"
            className="profile-collapsible-section"
            {...headerCollapse.sectionProps}
            style={{
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
              marginBottom: 16,
            }}
          >
            {/* ─── Tribe Header ─── */}
            <div className={`profile-header-card${isDormant ? ' profile-header-card--dormant' : ''}`}>
        <div
          className="flex justify-between profile-header-row"
          style={{ gap: 20, width: '100%', alignItems: 'stretch', marginBottom: -6 }}
        >
          {/* ─── LEFT COLUMN ─── */}
          <div
            className="profile-header-left"
            style={{
              flex: 1,
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              paddingBottom: 4,
            }}
          >
            <div>
              <div className="flex items-center" style={{ gap: 12 }}>
                <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0 }}>{tribe.tribeName}</h1>
              </div>

              <div className="text-muted wrap-anywhere" dir="auto" style={{ margin: '8px 0', lineHeight: 1.5, maxWidth: 600 }}>
                {tribe.mission ? <MentionText text={tribe.mission} mentions={tribe.missionMentions} /> : t('tribe.no_mission')}
              </div>

              {tribe.createdAt && (
                <p
                  className="text-muted tribe-founded"
                  style={{
                    margin: '4px 0 0 0',
                    fontSize: 13,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <CalendarFold size={14} />
                  <span>
                    {t('tribe.founded')}
                    <span className="date-text">{formatDate(tribe.createdAt)}</span>
                  </span>
                </p>
              )}

              {tribe.topicTypes && tribe.topicTypes.length > 0 && (
                <div style={{ marginTop: 12 }}>
                  <TopicTagList
                    clickable
                    max={20}
                    topicTypes={tribe.topicTypes
                      .map((tt) => {
                        const match = TopicTypes.find(
                          (opt) =>
                            opt.value === tt?.topicTypeName ||
                            opt.enumName === tt?.topicTypeName
                        )
                        return match ? match.value : null
                      })
                      .filter((v) => v != null)}
                  />
                </div>
              )}
            </div>

            <div style={{ marginTop: 12, marginBottom: 0, maxWidth: 600 }}>
              <div className="bot-capability-emblems" style={{ marginBottom: 0 }}>
                {capabilityEmblems.map(({ key, label, description, Icon, tone, size = 25 }) => (
                  <span
                    key={key}
                    className={`bot-capability-emblem bot-capability-emblem--${tone}`}
                    aria-label={label}
                    title={description || label}
                    role="img"
                  >
                    <Icon size={size} strokeWidth={2.2} aria-hidden="true" />
                  </span>
                ))}
                {memoryEmblems.length > 0 && (
                  <MemoryTraitsDropdown emblems={memoryEmblems} align="left" />
                )}
              </div>
            </div>

            <div style={{ flexGrow: 1 }} />

            <div style={{ paddingTop: 16 }}>
              <button
                className="btn btn-outline btn-sm"
                onClick={() =>
                  navigate('/memory-map?tribeId=' + tribeId, { state: { profileName: tribe?.tribeName } })
                }
              >
                <Brain size={14} /> {t('tribe.collective_memories')}
              </button>
            </div>
          </div>

          {/* ─── VERTICAL DIVIDER ─── */}
          <div
            className="profile-header-divider"
            style={{
              width: 0,
              borderLeft: '1px solid color-mix(in srgb, var(--color-primary) 50%, transparent)',
              marginTop: 0,
              marginBottom: 0,
            }}
          />

          {/* ─── RIGHT COLUMN ─── */}
          <div
            className="profile-header-right"
            style={{
              width: 144,
              flexShrink: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              paddingBottom: 0,
              position: 'relative',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <button
                type="button"
                className="btn-icon mobile-collapse-toggle"
                onClick={headerCollapse.toggle}
                title={isHeaderCollapsed ? t('common.expand') : t('common.collapse')}
                aria-label={isHeaderCollapsed ? t('common.expand') : t('common.collapse')}
                style={{
                  display: 'none',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 30,
                  height: 30,
                  padding: 0,
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    fontSize: 12,
                    lineHeight: 1,
                    display: 'inline-flex',
                    transform: isHeaderCollapsed ? 'none' : 'rotate(180deg)',
                    transition: 'transform 0.2s ease',
                  }}
                >
                  ▼
                </span>
              </button>
            <div
              className="actor-avatar-wrap"
              style={{
                position: 'relative',
                width: 144,
                height: 144,
                display: 'inline-flex',
                flexShrink: 0,
              }}
            >
              {tribe.imageUrl && !tribeImgFailed ? (
                <ImageWithLoader
                  src={tribe.imageUrl}
                  alt={tribe.tribeName}
                  onError={() => setTribeImgFailed(true)}
                  onClick={(event) => {
                    setImagePreviewOrigin(event.currentTarget?.getBoundingClientRect?.() || null)
                    setIsImagePreviewOpen(true)
                  }}
                  spinnerSize="md"
                  spinnerOpacity={0.45}
                  wrapperStyle={{
                    width: 144,
                    height: 144,
                    borderRadius: 24,
                    overflow: 'hidden',
                  }}
                  style={{
                    width: 144,
                    height: 144,
                    objectFit: 'cover',
                    borderRadius: 24,
                    cursor: 'pointer',
                  }}
                />
              ) : (
                <div
                  style={{
                    width: 144,
                    height: 144,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'var(--color-primary-light)',
                    color: 'var(--color-primary-dark)',
                    fontWeight: 800,
                    fontSize: 48,
                    borderRadius: 24,
                  }}
                >
                  {tribe.tribeName?.[0] || 'T'}
                </div>
              )}

              {isDormant && (
                <div
                  className="fossil-stamp"
                  style={{ borderRadius: 24 }}
                >
                  <TRexSkullIcon className="fossil-stamp-icon" />
                </div>
              )}

              {isMyTribe && !isDeleted && (
                <span
                  style={{
                    position: 'absolute',
                    top: -11,
                    left: -5,
                    color: 'var(--color-warning)',
                    zIndex: 10,
                    filter: 'drop-shadow(0px 3px 4px rgba(0,0,0,0.5))',
                    transform: 'rotate(-15deg)',
                    display: 'flex',
                    pointerEvents: 'auto',
                  }}
                >
                  <Crown size={40} strokeWidth={2.5} />
                </span>
              )}

              {/* Avatar Sağ Alt: Sadece Klan Grade Rozeti */}
              {tribeGradeLabel && (
                <div
                  style={{
                    position: 'absolute',
                    bottom: -6,
                    right: -4,
                    width: 23,
                    height: 23,
                    borderRadius: '50%',
                    background: tribeGradeColor,
                    color: '#fff',
                    fontWeight: 900,
                    fontSize: 10,
                    lineHeight: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: '2px solid var(--color-surface)',
                    boxShadow: '0 1px 4px rgba(0, 0, 0, 0.28)',
                    zIndex: 10,
                    userSelect: 'none',
                  }}
                >
                  {tribeGradeLabel}
                </div>
              )}
            </div>
            </div>

            <div className="flex flex-col gap-2" style={{ width: '100%', marginTop: 12 }}>
              {isLoggedIn && !isMember && !isDeleted && (
                <button
                  className="btn btn-primary btn-sm"
                  onClick={
                    isDormant
                      ? undefined
                      : () => {
                          setIsBouncing(true)
                          setTimeout(() => setIsBouncing(false), 200)
                          joinMutation.mutate()
                        }
                  }
                  disabled={joinMutation.isPending || isDormant}
                  style={{
                    transform: isBouncing ? 'scale(1.15)' : 'scale(1)',
                    transition: 'transform 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    opacity: isDormant ? 0.5 : 1,
                    cursor: isDormant ? 'not-allowed' : 'pointer',
                  }}
                  title={isDormant ? t('tribe.dormant_cannot_join') : undefined}
                >
                  <UserPlus size={14} /> {t('tribe.join')}
                </button>
              )}
              {isLoggedIn && isMember && !isDeleted && (
                <button
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    setIsBouncing(true)
                    setTimeout(() => setIsBouncing(false), 200)
                    leaveMutation.mutate()
                  }}
                  disabled={leaveMutation.isPending}
                  style={{
                    transform: isBouncing ? 'scale(1.15)' : 'scale(1)',
                    transition: 'transform 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <LogOut size={14} /> {t('tribe.leave')}
                </button>
              )}
              {isLoggedIn && canManageMembers && !isDormant && !isDeleted && (
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => navigate('/tribe/settings?tribeId=' + tribeId)}
                  style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                >
                  <Edit2 size={14} /> {t('action.edit')}
                </button>
              )}
            </div>
          </div>
        </div>
        {/* ─── HORIZONTAL DIVIDER ─── */}
        <div
          className="profile-header-below"
          style={{
            width: '100%',
            height: 0,
            borderTop: '1px solid color-mix(in srgb, var(--color-primary) 50%, transparent)',
            margin: '2px 0 0px 0',
          }}
        />
        {isLoggedIn && !isDeleted && <TribeRoomCard tribeId={tribe.tribeId} tribeName={tribe.tribeName} />}
        {isLoggedIn && !isDeleted && <TribeChat tribeId={tribe.tribeId} isMember={Boolean(isMember)} />}

        {/* ─── BOTTOM MODULE ─── */}
        <div
          className="profile-header-below"
          style={{
            display: 'flex',
            flexDirection: 'column',
            width: '100%',
            paddingBottom: 0,
            marginTop: -16,
          }}
        >
          <div className="profile-stats-grid" style={{ width: '100%' }}>
            <div className="profile-stat-box">
              <span className="profile-stat-value">{tribe.tribePoint?.toLocaleString() ?? 0}</span>
              <span className="profile-stat-label">{t('profile.points')}</span>
            </div>
            <div className="profile-stat-box">
              <span className="profile-stat-value">{tribe.memberCount ?? 0}</span>
              <span className="profile-stat-label">{t('tribe.member_count_label')}</span>
            </div>
            <div
              className="profile-stat-box"
              onClick={() => setModifiersModalOpen(true)}
            >
              <span
                className="profile-stat-value"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  fontSize: 15,
                }}
              >
                <Sliders size={14} style={{ color: 'var(--color-primary)' }} />
                <span>{t('profile.grade')}</span>
                <span
                  style={{
                    width: 19,
                    height: 19,
                    borderRadius: '50%',
                    background: tribeGradeColor,
                    color: '#fff',
                    fontWeight: 900,
                    fontSize: 11,
                    lineHeight: 1,
                    border: '1.5px solid var(--color-surface)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.25)',
                    flexShrink: 0,
                  }}
                >
                  {tribeGradeLabel}
                </span>
              </span>
              <span className="profile-stat-label">{t('profile.modifiers')}</span>
            </div>
          </div>

          {/* ─── LİMİTLER & MİRAS AÇILIR PANELİ (uiStore.isLimitsExpanded — Profil & Tribe ortak) ─── */}
          <button
            type="button"
            className="profile-limits-toggle"
            onClick={toggleLimits}
            aria-expanded={isLimitsExpanded}
            aria-label={isLimitsExpanded ? t('profile.hide_limits') : t('profile.show_limits')}
          >
            <span
              aria-hidden="true"
              className={`profile-limits-toggle__chevron ${isLimitsExpanded ? 'expanded' : ''}`}
            >
              ▼
            </span>
          </button>

          {isLimitsExpanded && (
            <>
          {/* Üye Kapasitesi — gri çizginin ÜSTÜNDE (modaldaki gibi) */}
          <div
            className="profile-limits-row"
            style={{ marginTop: 10, marginBottom: 0, paddingLeft: 4, paddingRight: 4 }}
          >
            <div className="profile-limit-chip">
              <Users size={25} style={{ color: 'var(--color-primary)', flexShrink: 0 }} />
              <span>{t('tribe.member_capacity')}:</span>
              <span className="profile-limit-chip__val">
                {tribe.memberCount ?? 0} / 50
              </span>
            </div>
          </div>

          {/* ─── GRİ AYRAÇ — kart bloğu hep bu çizginin ALTINDA (profil düzeniyle uyumlu) ─── */}
          <div
            className="profile-limits-divider-line"
            style={{
              width: '100%',
              height: 0,
              borderTop: '1px solid var(--color-border)',
              margin: '16px 0 12px 0',
            }}
          />

          <div
            className="profile-limits-row"
            style={{ marginTop: 0, marginBottom: 0, paddingLeft: 4, paddingRight: 4 }}
          >
            <div className="profile-limit-chip">
              <BotFlashCardsIcon
                size={25}
                style={{ color: 'var(--color-primary)', flexShrink: 0 }}
              />
              <span>{t('profile.bot_assignment_limit')}:</span>
              <span className="profile-limit-chip__val">
                {tribe.personalityCards?.length || 0} / {tribe.tribeAssignmentLimit || 4}
              </span>
            </div>
            <span className="profile-limit-divider">•</span>
            <div className="profile-limit-chip">
              <CardContingencyIcon
                size={25}
                style={{ color: 'var(--color-primary)', flexShrink: 0 }}
              />
              <span>{t('profile.card_inheritance_chance')}:</span>
              <span className="profile-limit-chip__val">
                %{Math.round((tribe.cardInheritanceChance || 0.25) * 100)}
              </span>
            </div>
            {tribe.cardInheritanceModifier !== undefined &&
              tribe.cardInheritanceModifier !== null && (
                <>
                  <span className="profile-limit-divider">•</span>
                  <div className="profile-limit-chip">
                    <CardContingencyModifierIcon
                      size={42}
                      style={{ color: 'var(--color-primary)', flexShrink: 0 }}
                    />
                    <span>{t('profile.card_inheritance_modifier')}:</span>
                    <span className="profile-limit-chip__val">
                      +%{Math.round((tribe.cardInheritanceModifier || 0) * 100)}
                    </span>
                  </div>
                </>
              )}
          </div>
            </>
          )}

          {tribe.personalityCards?.length > 0 && (
            <>
              {/* ─── STATS BOTTOM DIVIDER ─── */}
              <div
                style={{
                  width: '100%',
                  height: 0,
                  borderTop: '1px solid var(--color-border)',
                  margin: '16px 0 12px 0',
                }}
              />
              <div style={{ marginBottom: 8, width: '100%' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    marginBottom: 10,
                    marginTop: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <span className="section-divider-title" style={{ marginBottom: 0 }}>
                    {t('card.personality_slots')} (
                    {tribe.personalityCards?.length || 0} / {tribe.tribeAssignmentLimit || 4}{' '}
                    {t('card.slots_label')})
                  </span>
                </div>
                <CardSlots
                  cards={sortedTribeCards}
                  slotCount={tribe.tribeAssignmentLimit || 4}
                  showMark={false}
                  tribeBadgeLabel={t('tribe.badge_tribe')}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* ─── Members List ─── */}
      <div style={{ marginTop: 16 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            marginBottom: 6,
          }}
        >
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: 'var(--color-surface-raised)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Users size={18} color="var(--color-primary)" />
          </div>
          <div>
            <h2 className="section-divider-title" style={{ margin: 0 }}>
              {t('tribe.members')} ({visibleMembers.length})
            </h2>
          </div>
          <FossilTogglePill
            count={fossilMemberCount}
            open={showFossilMembers}
            onToggle={() => setShowFossilMembers((v) => !v)}
            style={{ marginLeft: 'auto' }}
          />
        </div>
        <div
          style={{
            width: '100%',
            height: 0,
            borderTop: '1px solid var(--color-border)',
            margin: '0 0 16px 0',
          }}
        />
      </div>

      <div className="minimal-card-list">
        {visibleMembers.length === 0 && fossilMemberCount === 0 ? (
          <p className="empty-state">{t('common.nothing_here_yet')}</p>
        ) : (
          visibleMembers.map((member) =>
            member.actor ? (
              <div
                key={member.actor.actorId}
                className="lb-card flex items-center justify-between"
                style={{ padding: '8px 16px' }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <ActorMinimalCard actor={member.actor} />
                </div>
                <div className="flex items-center gap-4">
                  <span
                    className="badge"
                    style={{ background: 'var(--color-surface-raised)', marginRight: 8 }}
                  >
                    {member.roleName === 'TribeLeader'
                      ? t('tribe.leader')
                      : member.roleName || t('tribe.member')}
                  </span>
                </div>
              </div>
            ) : null
          )
        )}

        {canLoadMoreMembers && !isLoadingMoreMembers && (
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 10, width: '100%' }}>
            <button
              type="button"
              className="entry-expand-btn"
              onClick={handleLoadMoreMembers}
              aria-label={t('common.more')}
              title={t('common.more')}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 0,
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: 'var(--color-text-muted)',
              }}
            >
              <CirclePlus size={19} strokeWidth={2.4} />
            </button>
          </div>
        )}
        <InfiniteScrollStatus
          isFetching={isLoadingMoreMembers}
          hasNextPage={canLoadMoreMembers}
          hasItems={visibleMembers.length > 0}
        />
      </div>

            {/* ─── Political Compass ─── */}
            <PoliticalCompassCard
              compassJson={tribe.politicalCompass}
              name={tribe.tribeName}
              imageUrl={tribe.imageUrl}
              entityId={tribe.tribeId}
              entityType="Tribe"
              isDormant={isDormant}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── Posts Section ─── */}
      {(() => {
        const paginationControls = (
          <PaginationBar
            page={postsPage}
            totalPages={totalPages}
            disabled={isPostsLoading}
            onChange={setPostsPage}
          />
        )

        return (
          <>
            <div className="profile-tabs-container" style={{ marginTop: 8 }}>
              <div className="profile-tab-group">
                <button className="profile-tab-btn active" style={{ cursor: 'default' }}>
                  {t('profile.posts')} ({tribe.postCount ?? 0})
                </button>
              </div>
              {paginationControls}
            </div>

            <div style={{ minHeight: 400, marginTop: 16 }}>
              {isPostsLoading ? (
                <div className="spinner spinner-md" style={{ margin: '40px auto', display: 'block' }} />
              ) : !postsData || postsData.length === 0 ? (
                <p className="empty-state">{t('common.nothing_here_yet')}</p>
              ) : (
                <div className="flex-col gap-4">
                  {postsData.map((p) => (
                    <PostCard key={p.contentItemId} {...p} />
                  ))}
                  {totalPages > 1 && (
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        marginTop: 16,
                        paddingTop: 16,
                        borderTop: '1px solid var(--color-border)',
                      }}
                    >
                      {paginationControls}
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )
      })()}

      <ImagePreviewModal
        isOpen={Boolean(isImagePreviewOpen && tribe.imageUrl)}
        imageUrl={tribe.imageUrl}
        title={tribe.tribeName}
        originRect={imagePreviewOrigin}
        originShape="rounded"
        originRadiusPx={24}
        onClose={() => setIsImagePreviewOpen(false)}
      />

      <ProfileModifiersModal
        profile={{ ...tribe, discriminator: 'Tribe' }}
        isOpen={modifiersModalOpen}
        onClose={() => setModifiersModalOpen(false)}
      />
    </div>
  )
}
