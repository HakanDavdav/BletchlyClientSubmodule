import { useState, useEffect, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Trash2, Shield, UserMinus, Users, Loader2, Lock } from 'lucide-react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { tribeApi } from '../api/tribeApi'
import { actorApi } from '../api/actorApi'
import { personalityCardApi } from '../api/personalityCardApi'
import BackButton from '../components/common/BackButton'
import ConfirmModal from '../components/common/ConfirmModal'
import BotFlashCardsIcon from '../components/common/icons/BotFlashCardsIcon'
import CardSelectionSlots from '../components/card/CardSelectionSlots'
import PersonalityCard from '../components/card/PersonalityCard'
import SlotEvictionConfirm from '../components/card/SlotEvictionConfirm'
import ActorMinimalCard from '../components/actor/ActorMinimalCard'
import AvatarUpload from '../components/common/AvatarUpload'
import ModelGlassToggle from '../components/common/ModelGlassToggle'
import MemoryTuningSlider, {
  formatMultiplier,
} from '../components/common/MemoryTuningSlider'
import useIsMobile from '../hooks/useIsMobile'
import useAuthStore from '../store/authStore'
import useMyEntitiesStore from '../store/myEntitiesStore'
import useDevLog from '../utils/useDevLog'
import { useTranslation } from 'react-i18next'
import { getQueryErrorMessage } from '../utils/errorHelper'
import useDocumentTitle from '../hooks/useDocumentTitle'
import toast from 'react-hot-toast'
import { buildOwnedCardIdSet, normalizeCardId, sortCardsOwnedFirst } from '../utils/cardOwnership'
import { previewSaveEviction, listAddedCardNames } from '../utils/cardEviction'
import { useOwnershipEvictionTarget } from '../hooks/useOldestOwnedCard'
import { TopicSelectorPills } from '../components/topic/TopicTag'
import { PromotionType, TopicTypes as TopicTypesEnum, TribeRoles, UserCapabilities } from '../constants/enums'
import MentionEditor from '../components/content/mention/MentionEditor'
import { mentionDtosToInputs } from '../components/content/mention/mentionUtils'

export default function TribeSettingsPage() {
  const [searchParams] = useSearchParams()
  const tribeId = searchParams.get('tribeId')
  useDevLog('TribeSettingsPage', arguments[0] || {})
  const { actorId: currentUserId } = useAuthStore()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  const storeSettings = useMyEntitiesStore((state) => state.mySettings)

  // Form states
  const [formData, setFormData] = useState({
    tribeName: '',
    imageUrl: '',
    mission: '',
    missionMentions: [],
    preferredModel: 3,
    affinityBiasMultiplier: 1,
    ebbinghausHalfLifePeriodMultiplier: 1,
    maxStrengthMultiplier: 1,
    minStrengthThresholdMultiplier: 1,
    recallPathLimitMultiplier: 1,
    incubationPeriodMultiplier: 1,
    topicTypes: [],
    personalityCardName: '',
    personalityCardPrompt: '',
    personalityCardMentions: [],
    personalityCardImageUrl: '',
    personalityCardConfirmed: false,
    personalityCardLocked: false,
  })
  const [selectedCardIds, setSelectedCardIds] = useState([])
  const [lockedCardIds, setLockedCardIds] = useState([])
  const [hasSubmitted, setHasSubmitted] = useState(false)
  const [isDeleteTribeModalOpen, setIsDeleteTribeModalOpen] = useState(false)
  const [expelTargetMember, setExpelTargetMember] = useState(null)
  const [slotEviction, setSlotEviction] = useState(null)
  const ownershipTarget = useOwnershipEvictionTarget(formData.personalityCardConfirmed)

  // Fetch Tribe
  const { data: tribe, isLoading, isError: isTribeError, error: tribeError } = useQuery({
    queryKey: ['tribe', tribeId],
    queryFn: () => tribeApi.getTribe(tribeId).then((r) => r.data?.data ?? null),
    enabled: !!tribeId,
  })

  useDocumentTitle(
    tribe ? `${tribe.tribeName} - ${t('tribe_settings.title')}` : null
  )

  const { data: userSettings } = useQuery({
    queryKey: ['userSettings', currentUserId],
    queryFn: async () => {
      if (storeSettings) return storeSettings
      const res = await actorApi.getUserSettings()
      return res.data?.data
    },
    initialData: storeSettings || undefined,
    enabled: Boolean(currentUserId),
  })

  const cardLockLimit = userSettings?.cardAssignmentLockLimit ?? storeSettings?.cardAssignmentLockLimit ?? 6

  // Hafıza dayanıklılığı (Unutkanlık Hızı) ayarı Pro'ya özeldir
  const isPremiumUser =
    ((userSettings?.userCapabilities ?? UserCapabilities.Default) &
      (UserCapabilities.Premium | UserCapabilities.Admin | UserCapabilities.Developer)) !==
    0
  const isMobileScreen = useIsMobile()
  const sliderRowStyle = isMobileScreen
    ? { width: '100%', maxWidth: 'none' }
    : { flex: 1, minWidth: 0, maxWidth: 'none' }

  const { data: myCards = [] } = useQuery({
    queryKey: ['myPersonalityCards', currentUserId],
    queryFn: () =>
      personalityCardApi.getOwnedCards(currentUserId).then((res) => res.data?.data || []),
    enabled: Boolean(currentUserId),
    meta: { showErrorToast: true },
  })

  const storeMyCards = useMyEntitiesStore((state) => state.myCards)

  const ownedCardIdSet = useMemo(
    () => buildOwnedCardIdSet([...(myCards || []), ...(storeMyCards || [])]),
    [myCards, storeMyCards]
  )
  const isOwnedCardId = (id) => ownedCardIdSet.size === 0 || ownedCardIdSet.has(normalizeCardId(id))
  const sortedTribeAssignedCards = useMemo(
    () => sortCardsOwnedFirst(tribe?.personalityCards || [], ownedCardIdSet),
    [tribe, ownedCardIdSet]
  )

  // Populate form
  useEffect(() => {
    if (tribe) {
      const mappedTopicTypes = (tribe.topicTypes || [])
        .map((tt) => {
          const typeNameOrVal = tt.topicTypeName
          if (typeof typeNameOrVal === 'number') return typeNameOrVal
          return TopicTypesEnum[typeNameOrVal] || null
        })
        .filter((v) => v != null)
      setFormData({
        tribeName: tribe.tribeName || '',
        imageUrl: tribe.imageUrl || '',
        mission: tribe.mission || '',
        missionMentions: mentionDtosToInputs(tribe.missionMentions),
        preferredModel: tribe.preferredModel ?? 3,
        affinityBiasMultiplier: tribe.affinityBiasMultiplier ?? 1,
        ebbinghausHalfLifePeriodMultiplier: tribe.ebbinghausHalfLifePeriodMultiplier ?? 1,
        maxStrengthMultiplier: tribe.maxStrengthMultiplier ?? 1,
        minStrengthThresholdMultiplier: Number((2 - (tribe.maxStrengthMultiplier ?? 1)).toFixed(2)),
        recallPathLimitMultiplier: tribe.recallPathLimitMultiplier ?? 1,
        incubationPeriodMultiplier: tribe.incubationPeriodMultiplier ?? 1,
        topicTypes: mappedTopicTypes,
        personalityCardName: '',
        personalityCardPrompt: '',
        personalityCardMentions: [],
        personalityCardImageUrl: '',
        personalityCardConfirmed: false,
        personalityCardLocked: false,
      })
      const assignedCards = tribe.personalityCards || []
      setSelectedCardIds(assignedCards.map(normalizeCardId).filter(Boolean))
      // Assignments already locked on the tribe (IsLocked) start locked in the local pending set;
      // the save payload is authoritative for the operator's own rows (backend locks AND unlocks).
      setLockedCardIds(
        assignedCards
          .filter((card) => Boolean(card.isLocked || card.assignment?.isLocked))
          .map(normalizeCardId)
          .filter(Boolean)
      )
    }
  }, [tribe])

  // Mutations
  const editMutation = useMutation({
    mutationFn: (dto) => tribeApi.editTribe(tribeId, dto),
    meta: { showErrorToast: true },
    onSuccess: () => {
      toast.success(t('tribe_settings.success_update'))
      queryClient.invalidateQueries({ queryKey: ['tribe', tribeId] })
      queryClient.invalidateQueries({ queryKey: ['myPersonalityCards'] })
      useMyEntitiesStore.getState().fetchMyCards()
      setTimeout(() => {
        navigate('/tribe?tribeId=' + tribeId)
      }, 1000)
    },
  })

  const expelMutation = useMutation({
    mutationFn: (memberActorId) => tribeApi.expelMember(tribeId, memberActorId),
    meta: { showErrorToast: true },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tribe', tribeId] }),
  })

  const rankMutation = useMutation({
    mutationFn: ({ memberActorId, promotionType }) =>
      tribeApi.changeRank(tribeId, memberActorId, promotionType),
    meta: { showErrorToast: true },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tribe', tribeId] }),
  })

  const deleteMutation = useMutation({
    mutationFn: () => tribeApi.deleteTribe(tribeId),
    meta: { showErrorToast: true },
    onSuccess: () => {
      toast.success(t('common.success'))
      queryClient.invalidateQueries({ queryKey: ['tribe'] })
      queryClient.invalidateQueries({ queryKey: ['myTribes'] })
      useMyEntitiesStore.getState().fetchMyTribes()
      navigate('/')
    },
  })

  if (isLoading)
    return (
      <div className="flex justify-center" style={{ padding: 40 }}>
        <div className="spinner spinner-lg" />
      </div>
    )
  if (isTribeError || !tribe) return <div className="empty-state">{getQueryErrorMessage(tribeError, t, true)}</div>

  const isDormantTribe = Boolean(tribe.isDormant ?? tribe.IsDormant ?? false)
  if (isDormantTribe) {
    return (
      <div className="empty-state">
        <h2 style={{ color: 'var(--color-error)' }}>
          {t('tribe_settings.dormant_unauthorized')}
        </h2>
        <p>
          {t(
            'tribe_settings.dormant_unauthorized_desc'
          )}
        </p>
        <button
          className="btn btn-primary"
          onClick={() => navigate('/tribe?tribeId=' + tribeId)}
          style={{ marginTop: 16 }}
        >
          {t('tribe_settings.return_to_tribe')}
        </button>
      </div>
    )
  }

  const myTribeMembership = tribe.tribeMemberships?.find(
    (m) => m.actor?.actorId === currentUserId
  )
  const myRoleName = myTribeMembership?.roleName
  const myHierarchy = TribeRoles[myRoleName] || 0
  // Backend: klan düzenleme/kart yetkisi (EditTribe, klan kartları, atama kilidi, heartbeat yayılımı) TribeAssistantLeader
  // ve üstüne açıktır. Promote/demote/expel (ChangeActorRank/ExpelMember) ise yalnızca kendi rolünün altındakilere uygulanır;
  // yani altında en az bir rol bulunan (TribeSenior ve üstü) herkes üyeleri yönetebilir.
  const canManageTribe = myHierarchy >= TribeRoles.TribeAssistantLeader
  const canManageMembers = myHierarchy > TribeRoles.TribeMember
  const isLeader = myRoleName === 'TribeLeader'
  if (!canManageMembers) {
    return (
      <div className="empty-state">
        <h2 style={{ color: 'var(--color-error)' }}>{t('tribe_settings.unauthorized')}</h2>
        <p>{t('tribe_settings.unauthorized_desc')}</p>
        <button
          className="btn btn-primary"
          onClick={() => navigate('/tribe?tribeId=' + tribeId)}
          style={{ marginTop: 16 }}
        >
          {t('tribe_settings.return_to_tribe')}
        </button>
      </div>
    )
  }

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const handlePersonalityCardChange = (field, value, mentions) => {
    setFormData((current) => ({
      ...current,
      personalityCardName: field === 'cardName' ? value : current.personalityCardName,
      personalityCardPrompt: field === 'prompt' ? value : current.personalityCardPrompt,
      personalityCardMentions: field === 'prompt' ? mentions ?? [] : current.personalityCardMentions,
      personalityCardImageUrl: field === 'imageUrl' ? value : current.personalityCardImageUrl,
      personalityCardConfirmed: false,
    }))
  }

  const toggleCard = (cardId) => {
    const lowerId = normalizeCardId(cardId)
    if (!lowerId) return
    setSelectedCardIds((current) =>
      current.includes(lowerId)
        ? current.filter((selectedId) => selectedId !== lowerId)
        : [...current, lowerId]
    )
    setLockedCardIds((current) => current.filter((lockedId) => lockedId !== lowerId))
  }

  const toggleLockCard = (cardId) => {
    const lowerId = normalizeCardId(cardId)
    if (!lowerId) return
    setLockedCardIds((current) => {
      const isLocked = current.includes(lowerId)
      if (isLocked) {
        return current.filter((lockedId) => lockedId !== lowerId)
      } else {
        setSelectedCardIds((prev) => (prev.includes(lowerId) ? prev : [...prev, lowerId]))
        return [...current, lowerId]
      }
    })
  }

  const handleTopicToggle = (value) => {
    setFormData((prev) => {
      const exists = prev.topicTypes.includes(value)
      if (exists) {
        return { ...prev, topicTypes: prev.topicTypes.filter((t) => t !== value) }
      } else {
        return { ...prev, topicTypes: [...prev.topicTypes, value] }
      }
    })
  }

  const canSubmit =
    formData.tribeName.trim() !== '' &&
    (formData.topicTypes || []).length >= 3 &&
    !editMutation.isPending

  const handleSave = (e) => {
    e.preventDefault()

    if (!canSubmit) {
      setHasSubmitted(true)
      if (!formData.tribeName.trim()) {
        toast.error(t('tribe_settings.name_required'))
      } else if ((formData.topicTypes || []).length < 3) {
        toast.error(t('tribe.interests_min'))
      }
      return
    }

    const {
      personalityCardName,
      personalityCardPrompt,
      personalityCardMentions,
      personalityCardImageUrl,
      personalityCardConfirmed,
      personalityCardLocked,
      ...base
    } = formData

    const ownedSelectedCardIds = selectedCardIds.filter((id) => isOwnedCardId(id))
    const payload = {
      ...base,
      assignedCardIds: ownedSelectedCardIds,
      lockedCardIds: lockedCardIds.filter(
        (id) =>
          isOwnedCardId(id) &&
          ownedSelectedCardIds.some((selectedId) => selectedId === normalizeCardId(id))
      ),
      personalityCardName: personalityCardConfirmed ? personalityCardName : null,
      personalityCardPrompt: personalityCardConfirmed ? personalityCardPrompt : null,
      personalityCardMentions: personalityCardConfirmed ? personalityCardMentions || [] : null,
      personalityCardImageUrl: personalityCardConfirmed ? personalityCardImageUrl || null : null,
      lockPersonalityCard: personalityCardConfirmed ? Boolean(personalityCardLocked) : false,
    }

    // Backend kart setini yalnızca en az bir kart (yeni ya da seçili) gönderildiğinde senkronize eder.
    // Kart limitleri doluyken kaydetmek, en eski sahipliğin (yeni kart yaratılıyorsa) ve/veya slot için en eski
    // kilitsiz atamanın (sahibi kim olursa olsun) otomatik silinmesine yol açar; ikisi tek onay penceresinde gösterilir.
    const newCardCount = personalityCardConfirmed ? 1 : 0
    const plan =
      ownedSelectedCardIds.length + newCardCount > 0
        ? previewSaveEviction({
            ownershipTarget,
            assignments: tribe.personalityCards,
            limit: tribe.tribeAssignmentLimit,
            editorActorId: currentUserId,
            selectedCardIds: ownedSelectedCardIds,
            lockedCardIds: payload.lockedCardIds,
            newCardCount,
          })
        : null
    // Silinecek sahipliğin kartı aynı kayıtta seçiliyse atama listesinden çıkarılır (backend sahiplik silindikten sonra doğrulayamaz).
    if (plan?.conflict) {
      payload.assignedCardIds = plan.selectedCardIds
      payload.lockedCardIds = plan.lockedCardIds
    }
    if (plan && (plan.ownership || plan.slot)) {
      setSlotEviction({
        ownership: plan.ownership,
        ownershipSelected: plan.conflict,
        eviction: plan.slot,
        addedCardNames: listAddedCardNames({
          ownedCards: myCards,
          assignments: tribe.personalityCards,
          selectedCardIds: plan.selectedCardIds,
          newCardName: personalityCardConfirmed ? personalityCardName : null,
        }),
        payload,
      })
      return
    }

    editMutation.mutate(payload)
  }

  const confirmSlotEviction = () => {
    const pendingPayload = slotEviction?.payload
    setSlotEviction(null)
    if (pendingPayload) editMutation.mutate(pendingPayload)
  }

  const handleDeleteTribe = () => {
    setIsDeleteTribeModalOpen(true)
  }

  return (
    <div className="flex-col gap-4">
      <div className="flex items-center gap-3 px-2" style={{ marginBottom: 16 }}>
        <BackButton
          onClick={() => navigate('/tribe?tribeId=' + tribeId)}
          style={{ marginBottom: 0 }}
        />
      </div>

      {/* Header */}
      <div className="page-header-row page-header-row--lg">
        <div className="page-header-icon">
          <Users size={22} color="#fff" />
        </div>
        <div>
          <h1 className="page-header-title">{t('tribe_settings.title')}</h1>
          <p className="page-header-subtitle">{t('tribe_settings.title_desc')}</p>
        </div>
      </div>

      {/* Form — klan düzenleme TribeAssistantLeader ve üstüne açıktır */}
      {canManageTribe && (
        <form
          noValidate
          onSubmit={handleSave}
          style={{ display: 'flex', flexDirection: 'column', gap: 24 }}
        >
          <div>
            <AvatarUpload
              imageUrl={formData.imageUrl}
              onImageUploaded={(url) => setFormData({ ...formData, imageUrl: url })}
              disabled={editMutation.isPending}
            />
          </div>
          <div>
            <label className="form-section-label">
              {t('tribe_settings.tribe_name')}{' '}
              <span style={{ color: 'var(--color-primary)' }}>*</span>
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                name="tribeName"
                value={formData.tribeName}
                onChange={handleChange}
                disabled={editMutation.isPending}
                className={`input ${hasSubmitted && !formData.tribeName.trim() ? 'error' : ''}`}
              />
            </div>
          </div>

          <div>
            <label className="form-section-label">{t('tribe_settings.mission')}</label>
            <div style={{ position: 'relative' }}>
              <MentionEditor
                key={tribe?.tribeId}
                initialContent={tribe?.mission || ''}
                initialMentions={tribe?.missionMentions}
                onChange={({ content, mentions }) => setFormData((prev) => ({ ...prev, mission: content, missionMentions: mentions }))}
                disabled={editMutation.isPending}
                style={{ minHeight: 100, lineHeight: 1.65 }}
              />
            </div>
          </div>

          <div>
            <label className="form-section-label">
              {t('card.create_personality_optional')}
            </label>
            <PersonalityCard
              key={tribe?.tribeId}
              variant="editor"
              deferOwnershipEviction
              editorCardName={formData.personalityCardName}
              editorPrompt={formData.personalityCardPrompt}
              editorImageUrl={formData.personalityCardImageUrl}
              editorConfirmed={formData.personalityCardConfirmed}
              editorLocked={formData.personalityCardLocked}
              disabled={editMutation.isPending}
              onEditorChange={handlePersonalityCardChange}
              onToggleEditorLock={(locked) =>
                setFormData((current) => ({ ...current, personalityCardLocked: locked }))
              }
              onEditorConfirm={() =>
                setFormData((current) => ({ ...current, personalityCardConfirmed: true }))
              }
              onEditorEdit={() =>
                setFormData((current) => ({ ...current, personalityCardConfirmed: false }))
              }
            />
            <p className="form-field-hint">
              {t('tribe_settings.primary_personality_desc')}
            </p>
          </div>


          <div>
            <label className="form-section-label">
              {t('card.personality_cards')} ({tribe.personalityCards?.length ?? 0} /{' '}
              {tribe.tribeAssignmentLimit} {t('card.slots_label')})
            </label>
            {tribe.personalityCards?.length > 0 ? (
              <CardSelectionSlots
                cards={sortedTribeAssignedCards}
                selectedCardIds={selectedCardIds}
                onToggle={toggleCard}
                maxSelections={4}
                disabled={editMutation.isPending}
                showHeader={false}
                slotCount={tribe.personalityCards.length}
                tribeAssigned
                tribeBadgeLabel="KLAN"
                assignLockedCardIds={lockedCardIds}
                onToggleAssignLock={toggleLockCard}
                ownedCardIds={ownedCardIdSet}
              />
            ) : (
              <p className="text-muted" style={{ fontSize: 13 }}>
                {t('common.nothing_here_yet')}
              </p>
            )}
          </div>

          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                marginBottom: 8,
              }}
            >
              <label className="form-section-label" style={{ marginBottom: 0 }}>
                {t(
                  'bot.select_unassigned_cards'
                )}
              </label>
              {cardLockLimit != null && (
                <span
                  title={t('profile.card_assignment_lock_limit')}
                  className="card-allowance-pill"
                >
                  <Lock size={12} style={{ opacity: 0.8 }} />
                  {t('card.total_lock_allowance')}: {cardLockLimit}
                </span>
              )}
            </div>
            <CardSelectionSlots
              cards={myCards}
              selectedCardIds={selectedCardIds}
              onToggle={toggleCard}
              disabled={editMutation.isPending}
              showHeader={false}
              slotCount={10}
              assignLockedCardIds={lockedCardIds}
              onToggleAssignLock={toggleLockCard}
              ownedCardIds={myCards}
            />
            <p className="form-field-hint">
              {t('tribe_settings.additional_personality_cards_desc')}
            </p>
            {(tribe.personalityCards?.length ?? 0) >= tribe.tribeAssignmentLimit && (
              <p className="form-field-hint">{t('card.slots_full_assignment_hint')}</p>
            )}
          </div>
          <div>
            <label className="form-section-label">{t('bot.model_selection')}</label>
            <ModelGlassToggle
              value={formData.preferredModel}
              disabled={editMutation.isPending}
              isPremium={isPremiumUser}
              onChange={(nextModel) => setFormData((current) => ({ ...current, preferredModel: nextModel }))}
            />
            <p className="form-field-hint">
              {t('tribe_settings.model_selection_desc')}
            </p>
            <div style={{ marginTop: 18 }}>
              <label className="form-section-label">{t('tribe.memory_tuning')}</label>
              <div className="memory-tuning-row">
                <MemoryTuningSlider
                  title={t('tribe.incubation_title')}
                  description={t(
                    'tribe.incubation_desc'
                  )}
                  leftLabel={t('tribe.incubation_left')}
                  rightLabel={t('tribe.incubation_right')}
                  emblemField="incubationPeriodMultiplier"
                  value={formData.incubationPeriodMultiplier}
                  min={0}
                  max={2}
                  onChange={(v) => setFormData((current) => ({ ...current, incubationPeriodMultiplier: v }))}
                  disabled={editMutation.isPending}
                  formatValue={formatMultiplier}
                  style={sliderRowStyle}
                />
              </div>
              <div className="memory-tuning-row">
                <MemoryTuningSlider
                  title={t('tribe.affinity_bias_title')}
                  description={t(
                    'tribe.affinity_bias_desc'
                  )}
                  leftLabel={t('tribe.affinity_bias_left')}
                  rightLabel={t('tribe.affinity_bias_right')}
                  emblemField="affinityBiasMultiplier"
                  value={formData.affinityBiasMultiplier}
                  min={0}
                  max={2}
                  onChange={(v) => setFormData((current) => ({ ...current, affinityBiasMultiplier: v }))}
                  disabled={editMutation.isPending}
                  formatValue={formatMultiplier}
                  style={sliderRowStyle}
                />
                <MemoryTuningSlider
                  title={t('tribe.forgetfulness_title')}
                  description={t(
                    'tribe.forgetfulness_desc'
                  )}
                  leftLabel={t('tribe.forgetfulness_left')}
                  rightLabel={t('tribe.forgetfulness_right')}
                  emblemField="ebbinghausHalfLifePeriodMultiplier"
                  value={formData.ebbinghausHalfLifePeriodMultiplier}
                  min={0}
                  max={2}
                  onChange={(v) => setFormData((current) => ({ ...current, ebbinghausHalfLifePeriodMultiplier: v }))}
                  disabled={editMutation.isPending}
                  formatValue={formatMultiplier}
                  style={sliderRowStyle}
                />
              </div>
              <div className="memory-tuning-row">
                <MemoryTuningSlider
                  title={t('tribe.associative_scope_title')}
                  description={t(
                    'tribe.associative_scope_desc'
                  )}
                  leftLabel={t('tribe.associative_scope_left')}
                  rightLabel={t('tribe.associative_scope_right')}
                  emblemField="recallPathLimitMultiplier"
                  value={formData.recallPathLimitMultiplier}
                  min={0}
                  max={2}
                  onChange={(v) => setFormData((current) => ({ ...current, recallPathLimitMultiplier: v }))}
                  disabled={editMutation.isPending}
                  locked={!isPremiumUser}
                  formatValue={formatMultiplier}
                  style={sliderRowStyle}
                />
                <MemoryTuningSlider
                  title={t('tribe.fixation_title')}
                  description={t(
                    'tribe.fixation_desc'
                  )}
                  leftLabel={t('tribe.fixation_left')}
                  rightLabel={t('tribe.fixation_right')}
                  emblemField="maxStrengthMultiplier"
                  value={formData.maxStrengthMultiplier}
                  min={0.5}
                  max={2}
                  centerValue={1}
                  onChange={(v) =>
                    setFormData((current) => ({
                      ...current,
                      maxStrengthMultiplier: v,
                      minStrengthThresholdMultiplier: Number((2 - v).toFixed(2)),
                    }))
                  }
                  disabled={editMutation.isPending}
                  locked={!isPremiumUser}
                  formatValue={formatMultiplier}
                  style={sliderRowStyle}
                />
              </div>
            </div>
          </div>

          <div>
            <label className="form-section-label">{t('tribe.interests')}</label>
            <TopicSelectorPills
              selectedTopics={formData.topicTypes}
              onToggle={handleTopicToggle}
              disabled={editMutation.isPending}
            />
            <p className="form-field-hint" style={{ marginTop: 10 }}>
              {t(
                'tribe.interests_desc'
              )}
            </p>
          </div>

          <div
            aria-label={`${selectedCardIds.length + (formData.personalityCardConfirmed ? 1 : 0)} ${t('card.selected_count')}`}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-start',
              gap: 7,
              marginBottom: 0,
              color: 'var(--color-text-secondary)',
              fontSize: 16,
              fontWeight: 600,
            }}
          >
            <BotFlashCardsIcon size={36} color="var(--color-primary)" />
            <span>{selectedCardIds.length + (formData.personalityCardConfirmed ? 1 : 0)}</span>
          </div>

          {/* Submit button */}
          <div style={{ marginTop: 16 }}>
            <button
              type="submit"
              className="btn btn-primary btn-form-submit"
              disabled={editMutation.isPending}
              style={{
                opacity: !canSubmit ? 0.5 : 1,
                cursor: !canSubmit ? 'not-allowed' : 'pointer',
              }}
            >
              {editMutation.isPending ? (
                <>
                  <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />
                  {t('auth.processing')}
                </>
              ) : (
                <>{t('action.save')}</>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Member Management */}
      <div style={{ marginTop: canManageTribe ? 48 : 0 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            marginBottom: 24,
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
              {t('tribe_settings.member_management')}
            </h2>
          </div>
        </div>

        <div className="minimal-card-list">
          {tribe.tribeMemberships?.map((member, index) =>
            member.actor ? (
              <div
                key={member.actor.actorId}
                className="lb-card member-manage-row"
                style={{ padding: '8px 16px' }}
              >
                <div style={{ minWidth: 0 }}>
                  <ActorMinimalCard actor={member.actor} />
                </div>

                <div className="member-manage-row__actions">
                  <span className="badge" style={{ background: 'var(--color-surface-raised)' }}>
                    {member.roleName === 'TribeLeader'
                      ? t('tribe_settings.leader')
                      : member.roleName === 'TribeAssistantLeader'
                        ? t('tribe_settings.assistant_leader')
                        : member.roleName === 'TribeCoLeader'
                          ? t('tribe_settings.co_leader')
                          : member.roleName === 'TribeSenior'
                            ? t('tribe_settings.senior')
                            : t('tribe_settings.member')}
                  </span>

                  {member.actor.actorId !== currentUserId &&
                    (TribeRoles[member.roleName] || 0) < myHierarchy && (
                      <>
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() =>
                            rankMutation.mutate({
                              memberActorId: member.actor.actorId,
                              promotionType: PromotionType.Promotion,
                            })
                          }
                          disabled={rankMutation.isPending}
                        >
                          <Shield size={14} /> {t('tribe_settings.promote')}
                        </button>
                        {TribeRoles[member.roleName] > TribeRoles.TribeMember && (
                          <button
                            className="btn btn-ghost btn-sm"
                            onClick={() =>
                              rankMutation.mutate({
                                memberActorId: member.actor.actorId,
                                promotionType: PromotionType.Demotion,
                              })
                            }
                            disabled={rankMutation.isPending}
                          >
                            <Shield size={14} /> {t('tribe_settings.demote')}
                          </button>
                        )}

                        <button
                          className="btn btn-ghost btn-sm"
                          style={{ color: '#ef4444' }}
                          onClick={() => setExpelTargetMember(member)}
                          disabled={expelMutation.isPending}
                        >
                          <UserMinus size={14} /> {t('tribe_settings.expel')}
                        </button>
                      </>
                    )}
                </div>
              </div>
            ) : null
          )}
        </div>
      </div>

      {/* Danger Zone — yalnızca TribeLeader (backend DeleteTribe eşiği) */}
      {isLeader && (
        <div className="danger-zone-card">
          <h2 className="danger-zone-title">
            {t('tribe_settings.danger_zone')}
          </h2>
          <p className="danger-zone-desc" style={{ marginBottom: 20 }}>
            {t('tribe_settings.danger_zone_desc')}
          </p>
          <button
            className="btn btn-primary danger-zone-btn"
            onClick={handleDeleteTribe}
            disabled={deleteMutation.isPending}
          >
            <Trash2 size={16} /> {t('tribe_settings.delete_tribe')}
          </button>
        </div>
      )}
      <SlotEvictionConfirm
        eviction={slotEviction?.eviction}
        ownership={slotEviction?.ownership}
        ownershipSelected={slotEviction?.ownershipSelected}
        newCardName={formData.personalityCardName}
        addedCardNames={slotEviction?.addedCardNames}
        target="tribe"
        onClose={() => setSlotEviction(null)}
        onConfirm={confirmSlotEviction}
        isLoading={editMutation.isPending}
      />
      <ConfirmModal
        isOpen={Boolean(expelTargetMember)}
        onClose={() => setExpelTargetMember(null)}
        onConfirm={() => {
          if (expelTargetMember?.actor?.actorId) {
            expelMutation.mutate(expelTargetMember.actor.actorId)
            setExpelTargetMember(null)
          }
        }}
        title={t('tribe_settings.expel')}
        description={t(
          'tribe_settings.confirm_expel'
        )}
        confirmText={t('action.delete')}
        confirmVariant="danger"
        isLoading={expelMutation.isPending}
      />
      <ConfirmModal
        isOpen={isDeleteTribeModalOpen}
        onClose={() => setIsDeleteTribeModalOpen(false)}
        onConfirm={() => {
          setIsDeleteTribeModalOpen(false)
          deleteMutation.mutate()
        }}
        title={t('tribe_settings.delete_tribe')}
        description={t(
          'tribe_settings.confirm_delete'
        )}
        confirmText={t('action.delete')}
        confirmVariant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  )
}
