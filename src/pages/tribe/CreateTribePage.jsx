import { useState, useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { tribeApi } from '../../api/tribeApi'
import { personalityCardApi } from '../../api/personalityCardApi'
import { actorApi } from '../../api/actorApi'
import { useNavigate } from 'react-router-dom'
import { Users, Loader2, AlertTriangle, Lock, ArrowLeft, ArrowRight } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import BackButton from '../../components/common/BackButton'
import CreateStepHeader from '../../components/common/CreateStepHeader'
import { DropdownCaret } from '../../components/common/Dropdown'
import CardSelectionSlots from '../../components/card/CardSelectionSlots'
import useAuthStore from '../../store/authStore'
import useMyEntitiesStore from '../../store/myEntitiesStore'
import useDevLog from '../../utils/useDevLog'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import SelectionMarker from '../../components/common/SelectionMarker'
import HowItWorksHelp from '../../components/common/HowItWorksHelp'
import BotFlashCardsIcon from '../../components/common/icons/BotFlashCardsIcon'
import PersonalityCard from '../../components/card/PersonalityCard'
import SlotEvictionConfirm from '../../components/card/SlotEvictionConfirm'
import AvatarUpload from '../../components/common/AvatarUpload'
import ModelGlassToggle from '../../components/common/ModelGlassToggle'
import MemoryTuningSlider, {
  formatMultiplier,
} from '../../components/common/MemoryTuningSlider'
import useIsMobile from '../../hooks/useIsMobile'
import { normalizeCardId } from '../../utils/cardOwnership'
import { previewSaveEviction } from '../../utils/cardEviction'
import { useOwnershipEvictionTarget } from '../../hooks/useOldestOwnedCard'
import { TopicSelectorPills } from '../../components/topic/TopicTag'
import { UserCapabilities } from '../../constants/enums'
import MentionEditor from '../../components/content/mention/MentionEditor'

const RANDOM_TRIBE_NAMES = ['Comrades', 'Femboys', 'LGBT', 'Incels', 'Doomers']

export default function CreateTribePage() {
  useDevLog('CreateTribePage', arguments[0] || {})
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  const { actorId } = useAuthStore()

  const [randomTribeName] = useState(() => {
    const randomIndex = Math.floor(Math.random() * RANDOM_TRIBE_NAMES.length)
    return RANDOM_TRIBE_NAMES[randomIndex]
  })

  const [selectedCardIds, setSelectedCardIds] = useState([])
  const [lockedCardIds, setLockedCardIds] = useState([])

  const { data: myCards = [] } = useQuery({
    queryKey: ['myPersonalityCards', actorId],
    queryFn: () => personalityCardApi.getOwnedCards(actorId).then((res) => res.data?.data || []),
    enabled: Boolean(actorId),
    meta: { showErrorToast: true },
  })

  const storeMyTribes = useMyEntitiesStore((state) => state.myTribes)
  const { data: myTribes = storeMyTribes } = useQuery({
    queryKey: ['myTribes', actorId],
    queryFn: () => tribeApi.getMyTribes().then((res) => res.data?.data || []),
    initialData: storeMyTribes.length > 0 ? storeMyTribes : undefined,
    enabled: Boolean(actorId),
  })

  const storeSettings = useMyEntitiesStore((state) => state.mySettings)
  const { data: userSettings } = useQuery({
    queryKey: ['userSettings', actorId],
    queryFn: async () => {
      if (storeSettings) return storeSettings
      const res = await actorApi.getUserSettings()
      return res.data?.data
    },
    initialData: storeSettings || undefined,
    enabled: Boolean(actorId),
  })

  const activeTribes = useMemo(
    () => (myTribes || []).filter((t) => !t.isDormant && !t.IsDormant),
    [myTribes]
  )
  const tribeCountLimit = userSettings?.tribeCountLimit ?? storeSettings?.tribeCountLimit ?? 3
  const cardLockLimit = userSettings?.cardAssignmentLockLimit ?? storeSettings?.cardAssignmentLockLimit ?? 6
  const isTribeLimitReached = activeTribes.length >= tribeCountLimit

  // Hafıza dayanıklılığı (Unutkanlık Hızı) ayarı Pro'ya özeldir
  const isPremiumUser =
    ((userSettings?.userCapabilities ?? UserCapabilities.Default) &
      (UserCapabilities.Premium | UserCapabilities.Admin | UserCapabilities.Developer)) !==
    0
  const isMobileScreen = useIsMobile()
  const sliderRowStyle = isMobileScreen
    ? { width: '100%', maxWidth: 'none' }
    : { flex: 1, minWidth: 0, maxWidth: 'none' }

  const [formData, setFormData] = useState({
    tribeName: '',
    imageUrl: '',
    mission: '',
    missionMentions: [],
    missionMentionDtos: [],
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
    personalityCardMentionDtos: [],
    personalityCardImageUrl: '',
    personalityCardConfirmed: false,
    personalityCardLocked: false,
  })

  const mutation = useMutation({
    mutationFn: (data) => tribeApi.createTribe(data),
    meta: { showErrorToast: true },
    onSuccess: (res) => {
      toast.success(t('common.success'), { duration: 3000 })
      queryClient.invalidateQueries({ queryKey: ['myTribes'] })
      queryClient.invalidateQueries({ queryKey: ['myPersonalityCards'] })
      useMyEntitiesStore.getState().fetchMyTribes()
      useMyEntitiesStore.getState().fetchMyCards()
      setTimeout(() => {
        const newTribeId =
          typeof res.data?.data === 'string'
            ? res.data?.data
            : res.data?.data?.tribeId || res.data?.data?.id
        if (newTribeId) {
          navigate('/tribe?tribeId=' + newTribeId)
        } else {
          navigate('/')
        }
      }, 1000)
    },
  })

  const hasAtLeastOneCard =
    formData.personalityCardConfirmed || selectedCardIds.length > 0

  const canSubmit =
    formData.tribeName.trim() !== '' &&
    formData.mission.trim() !== '' &&
    (formData.topicTypes || []).length >= 3 &&
    hasAtLeastOneCard &&
    !isTribeLimitReached &&
    !mutation.isPending

  const [hasSubmitted, setHasSubmitted] = useState(false)
  const [ownershipEviction, setOwnershipEviction] = useState(null)
  const ownershipTarget = useOwnershipEvictionTarget(formData.personalityCardConfirmed)
  const [createStep, setCreateStep] = useState(1)
  const [showAdvancedMind, setShowAdvancedMind] = useState(true)

  const validateStep1 = () => {
    if (isTribeLimitReached) {
      toast.error(t('tribe.limit_reached', { limit: tribeCountLimit }))
      return false
    }
    if (!formData.tribeName.trim()) {
      setHasSubmitted(true)
      document.querySelector('[data-field="tribeName"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return false
    }
    if (!formData.mission.trim()) {
      setHasSubmitted(true)
      document.querySelector('[data-field="mission"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return false
    }
    if (!hasAtLeastOneCard) {
      setHasSubmitted(true)
      toast.error(t('tribe_settings.card_required'))
      return false
    }
    return true
  }

  const handleNextStep = () => {
    if (!validateStep1()) return
    setHasSubmitted(false)
    setCreateStep(2)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handlePrevStep = () => {
    setCreateStep(1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleSubmit = (e) => {
    e.preventDefault()

    if (mutation.isPending) return

    if (createStep === 1) {
      handleNextStep()
      return
    }

    if (isTribeLimitReached) {
      toast.error(
        t('tribe.limit_reached', {
          limit: tribeCountLimit,
        })
      )
      return
    }

    if (!canSubmit) {
      setHasSubmitted(true)
      if (!formData.tribeName.trim()) {
        document.querySelector('[data-field="tribeName"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      } else if (!formData.mission.trim()) {
        document.querySelector('[data-field="mission"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      } else if ((formData.topicTypes || []).length < 3) {
        toast.error(
          t('tribe.interests_min')
        )
      } else if (!hasAtLeastOneCard) {
        toast.error(
          t('tribe_settings.card_required')
        )
      }
      return
    }
    const {
      personalityCardName,
      personalityCardPrompt,
      personalityCardMentions,
      personalityCardMentionDtos: _personalityCardMentionDtos,
      personalityCardImageUrl,
      personalityCardConfirmed,
      personalityCardLocked,
      missionMentionDtos: _missionMentionDtos,
      ...payload
    } = formData
    const createPayload = {
      ...payload,
      assignedCardIds: selectedCardIds,
      lockedCardIds: lockedCardIds.filter((id) => selectedCardIds.includes(id)),
      personalityCardName: personalityCardConfirmed ? personalityCardName : null,
      personalityCardPrompt: personalityCardConfirmed ? personalityCardPrompt : null,
      personalityCardMentions: personalityCardConfirmed ? personalityCardMentions || [] : null,
      personalityCardImageUrl: personalityCardConfirmed ? personalityCardImageUrl : null,
      lockPersonalityCard: personalityCardConfirmed ? Boolean(personalityCardLocked) : false,
    }

    // Yeni kart yaratılırken sahiplik limiti doluysa en eski sahiplik (ve atamaları) otomatik silinir; kaydetmeden önce onaylatılır.
    const plan = previewSaveEviction({
      ownershipTarget,
      assignments: [],
      editorActorId: actorId,
      selectedCardIds,
      lockedCardIds: createPayload.lockedCardIds,
      newCardCount: personalityCardConfirmed ? 1 : 0,
    })
    // Silinecek sahipliğin kartı aynı kayıtta seçiliyse atama listesinden çıkarılır (backend sahiplik silindikten sonra doğrulayamaz).
    if (plan.conflict) {
      createPayload.assignedCardIds = plan.selectedCardIds
      createPayload.lockedCardIds = plan.lockedCardIds
    }
    if (plan.ownership) {
      setOwnershipEviction({ ownership: plan.ownership, ownershipSelected: plan.conflict, payload: createPayload })
      return
    }

    mutation.mutate(createPayload)
  }

  const confirmOwnershipEviction = () => {
    const pendingPayload = ownershipEviction?.payload
    setOwnershipEviction(null)
    if (pendingPayload) mutation.mutate(pendingPayload)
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

  const hasAnyLockedCard =
    Boolean(formData.personalityCardLocked) ||
    lockedCardIds.some((id) => selectedCardIds.includes(id))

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

  const handlePersonalityCardChange = (field, value, mentions, mentionDtos) => {
    setFormData((current) => ({
      ...current,
      personalityCardName: field === 'cardName' ? value : current.personalityCardName,
      personalityCardPrompt: field === 'prompt' ? value : current.personalityCardPrompt,
      personalityCardMentions: field === 'prompt' ? mentions ?? [] : current.personalityCardMentions,
      personalityCardMentionDtos: field === 'prompt' ? mentionDtos ?? [] : current.personalityCardMentionDtos,
      personalityCardImageUrl: field === 'imageUrl' ? value : current.personalityCardImageUrl,
      personalityCardConfirmed: false,
    }))
  }

  const customizedMindCount = [
    formData.incubationPeriodMultiplier,
    formData.affinityBiasMultiplier,
    formData.ebbinghausHalfLifePeriodMultiplier,
    formData.recallPathLimitMultiplier,
    formData.maxStrengthMultiplier,
  ].filter((v) => Number(v) !== 1).length

  return (
    <div className="flex-col gap-4">
      <div className="flex items-center gap-3 px-2" style={{ marginBottom: 16 }}>
        <BackButton style={{ marginBottom: 0 }} />
      </div>

      {/* Header */}
      <div className="page-header-row page-header-row--lg">
        <div className="page-header-icon">
          <Users size={22} color="#fff" />
        </div>
        <div className="page-header-body">
          <div className="page-header-title-row">
            <h1 className="page-header-title">{t('tribe_settings.create_tribe')}</h1>
            <span className="page-header-quota-pill">
              {activeTribes.length} / {tribeCountLimit}
            </span>
          </div>
          <p className="page-header-subtitle">{t('tribe_settings.create_tribe_desc')}</p>
        </div>
        <HowItWorksHelp
          title={t('tribe.how_it_works')}
          items={[
            t('tribe.how_it_works_1'),
            t('tribe.how_it_works_2'),
            t('tribe.how_it_works_3'),
            t('tribe.how_it_works_4'),
          ]}
          closeLabel={t('common.close')}
          triggerStyle={{ marginLeft: 'auto', marginRight: 24, flexShrink: 0 }}
        />
      </div>

      <CreateStepHeader
        step={createStep}
        steps={[
          { label: t('create_wizard.step_identity') },
          { label: t('create_wizard.step_mind') },
        ]}
        onStepClick={(targetStep) => {
          if (targetStep === createStep) return
          if (targetStep === 1) handlePrevStep()
          else handleNextStep()
        }}
      />

      {/* Form */}
      <form
        className="create-entity-form"
        noValidate
        onSubmit={handleSubmit}
        style={{ display: 'flex', flexDirection: 'column' }}
      >
        {createStep === 1 ? (
          <>
            <div>
              <label className="form-section-label">
                {t('tribe_settings.tribe_name')}
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  required
                  data-field="tribeName"
                  placeholder={t('tribe_settings.tribe_name_placeholder', {
                    name: randomTribeName,
                  })}
                  value={formData.tribeName}
                  onChange={(e) => setFormData({ ...formData, tribeName: e.target.value })}
                  disabled={mutation.isPending || mutation.isSuccess}
                  className={`input ${hasSubmitted && !formData.tribeName.trim() ? 'error' : ''}`}
                  style={{
                    padding: '14px 16px',
                    borderRadius: 12,
                    background: 'var(--color-surface)',
                  }}
                />
              </div>
            </div>

            <div>
              <label className="form-section-label">
                {t('tribe_settings.mission')}
              </label>
              <div style={{ position: 'relative' }} data-field="mission">
                <MentionEditor
                  className="textarea--surface"
                  initialContent={formData.mission}
                  initialMentions={formData.missionMentionDtos}
                  placeholder={t('tribe_settings.mission_placeholder')}
                  onChange={({ content, mentions, mentionDtos }) =>
                    setFormData((prev) => ({
                      ...prev,
                      mission: content,
                      missionMentions: mentions,
                      missionMentionDtos: mentionDtos || [],
                    }))
                  }
                  disabled={mutation.isPending || mutation.isSuccess}
                  invalid={hasSubmitted && !formData.mission.trim()}
                  style={{ minHeight: 100 }}
                />
              </div>
            </div>

            <div>
              <AvatarUpload
                imageUrl={formData.imageUrl}
                onImageUploaded={(url) => setFormData({ ...formData, imageUrl: url })}
                disabled={mutation.isPending || mutation.isSuccess}
              />
            </div>

            <div>
              <label className="form-section-label">
                {t('card.create_personality_optional')}
              </label>
              <PersonalityCard
                variant="editor"
                deferOwnershipEviction
                editorCardName={formData.personalityCardName}
                editorPrompt={formData.personalityCardPrompt}
                editorMentions={formData.personalityCardMentionDtos}
                editorImageUrl={formData.personalityCardImageUrl}
                editorConfirmed={formData.personalityCardConfirmed}
                editorLocked={formData.personalityCardLocked}
                disabled={mutation.isPending || mutation.isSuccess}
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
              {!hasAnyLockedCard && (
                <p
                  className="form-field-hint"
                  style={{ color: 'var(--color-error)', fontWeight: 500, marginTop: 8 }}
                >
                  {t('card.unlocked_eviction_warning')}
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
                  {t('bot.select_unassigned_cards')}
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
                disabled={mutation.isPending || mutation.isSuccess}
                showHeader={false}
                slotCount={10}
                assignLockedCardIds={lockedCardIds}
                onToggleAssignLock={toggleLockCard}
              />
              <p className="form-field-hint">
                {t('tribe_settings.additional_personality_cards_desc')}
              </p>
              {!hasAnyLockedCard && (
                <p
                  className="form-field-hint"
                  style={{ color: 'var(--color-error)', fontWeight: 500, marginTop: 8 }}
                >
                  {t('card.unlocked_eviction_warning')}
                </p>
              )}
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

            <div>
              <button
                type="button"
                className="btn btn-primary btn-form-submit"
                onClick={handleNextStep}
                disabled={mutation.isPending}
              >
                <span>{t('create_wizard.next')}</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </>
        ) : (
          <>
            <div>
              <label className="form-section-label" style={{ marginBottom: 10 }}>
                {t('tribe.interests')}
              </label>
              <TopicSelectorPills
                selectedTopics={formData.topicTypes}
                onToggle={handleTopicToggle}
                disabled={mutation.isPending || mutation.isSuccess}
              />
              <p className="form-field-hint" style={{ marginTop: 10 }}>
                {t('tribe.interests_desc')}
              </p>
            </div>

            <div>
              <label className="form-section-label">
                {t('bot.model_selection')}
              </label>
              <ModelGlassToggle
                value={formData.preferredModel}
                disabled={mutation.isPending || mutation.isSuccess}
                isPremium={isPremiumUser}
                onChange={(nextModel) => setFormData((current) => ({ ...current, preferredModel: nextModel }))}
              />
              <p className="form-field-hint">
                {t('tribe_settings.model_selection_desc')}
              </p>

              <div
                style={{
                  marginTop: 18,
                  borderRadius: 12,
                  border: '1px solid var(--color-border)',
                  background: 'var(--color-bg)',
                  overflow: 'hidden',
                }}
              >
                <button
                  type="button"
                  onClick={() => setShowAdvancedMind((v) => !v)}
                  aria-expanded={showAdvancedMind}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '12px 16px',
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--color-text)',
                    textAlign: 'left',
                  }}
                >
                  <span style={{ fontSize: 13.5, fontWeight: 700 }}>
                    {t('create_wizard.advanced_mind')}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                    <span
                      style={{
                        fontSize: 11.5,
                        fontWeight: 600,
                        color: customizedMindCount > 0 ? 'var(--color-primary)' : 'var(--color-text-muted)',
                      }}
                    >
                      {customizedMindCount > 0
                        ? t('create_wizard.advanced_mind_customized', { count: customizedMindCount })
                        : t('create_wizard.advanced_mind_default')}
                    </span>
                    <DropdownCaret open={showAdvancedMind} />
                  </span>
                </button>
                <AnimatePresence initial={false}>
                  {showAdvancedMind && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2, ease: 'easeInOut' }}
                      style={{ overflow: 'hidden' }}
                    >
                      <div style={{ padding: '0 16px 16px', borderTop: '1px solid var(--color-border)' }}>
                        <div className="memory-tuning-row">
                          <MemoryTuningSlider
                            title={t('tribe.incubation_title')}
                            description={t('tribe.incubation_desc')}
                            leftLabel={t('tribe.incubation_left')}
                            rightLabel={t('tribe.incubation_right')}
                            emblemField="incubationPeriodMultiplier"
                            value={formData.incubationPeriodMultiplier}
                            min={0}
                            max={2}
                            onChange={(v) => {
                              if (!mutation.isPending && !mutation.isSuccess) {
                                setFormData((current) => ({ ...current, incubationPeriodMultiplier: v }))
                              }
                            }}
                            disabled={mutation.isPending || mutation.isSuccess}
                            formatValue={formatMultiplier}
                            style={sliderRowStyle}
                          />
                        </div>
                        <div className="memory-tuning-row">
                          <MemoryTuningSlider
                            title={t('tribe.affinity_bias_title')}
                            description={t('tribe.affinity_bias_desc')}
                            leftLabel={t('tribe.affinity_bias_left')}
                            rightLabel={t('tribe.affinity_bias_right')}
                            emblemField="affinityBiasMultiplier"
                            value={formData.affinityBiasMultiplier}
                            min={0}
                            max={2}
                            onChange={(v) => {
                              if (!mutation.isPending && !mutation.isSuccess) {
                                setFormData((current) => ({ ...current, affinityBiasMultiplier: v }))
                              }
                            }}
                            disabled={mutation.isPending || mutation.isSuccess}
                            formatValue={formatMultiplier}
                            style={sliderRowStyle}
                          />
                          <MemoryTuningSlider
                            title={t('tribe.forgetfulness_title')}
                            description={t('tribe.forgetfulness_desc')}
                            leftLabel={t('tribe.forgetfulness_left')}
                            rightLabel={t('tribe.forgetfulness_right')}
                            emblemField="ebbinghausHalfLifePeriodMultiplier"
                            value={formData.ebbinghausHalfLifePeriodMultiplier}
                            min={0}
                            max={2}
                            onChange={(v) => {
                              if (!mutation.isPending && !mutation.isSuccess) {
                                setFormData((current) => ({ ...current, ebbinghausHalfLifePeriodMultiplier: v }))
                              }
                            }}
                            disabled={mutation.isPending || mutation.isSuccess}
                            formatValue={formatMultiplier}
                            style={sliderRowStyle}
                          />
                        </div>
                        <div className="memory-tuning-row">
                          <MemoryTuningSlider
                            title={t('tribe.associative_scope_title')}
                            description={t('tribe.associative_scope_desc')}
                            leftLabel={t('tribe.associative_scope_left')}
                            rightLabel={t('tribe.associative_scope_right')}
                            emblemField="recallPathLimitMultiplier"
                            value={formData.recallPathLimitMultiplier}
                            min={0}
                            max={2}
                            onChange={(v) => {
                              if (!mutation.isPending && !mutation.isSuccess) {
                                setFormData((current) => ({ ...current, recallPathLimitMultiplier: v }))
                              }
                            }}
                            disabled={mutation.isPending || mutation.isSuccess}
                            locked={!isPremiumUser}
                            formatValue={formatMultiplier}
                            style={sliderRowStyle}
                          />
                          <MemoryTuningSlider
                            title={t('tribe.fixation_title')}
                            description={t('tribe.fixation_desc')}
                            leftLabel={t('tribe.fixation_left')}
                            rightLabel={t('tribe.fixation_right')}
                            emblemField="maxStrengthMultiplier"
                            value={formData.maxStrengthMultiplier}
                            min={0.5}
                            max={2}
                            centerValue={1}
                            onChange={(v) => {
                              if (!mutation.isPending && !mutation.isSuccess) {
                                setFormData((current) => ({
                                  ...current,
                                  maxStrengthMultiplier: v,
                                  minStrengthThresholdMultiplier: Number((2 - v).toFixed(2)),
                                }))
                              }
                            }}
                            disabled={mutation.isPending || mutation.isSuccess}
                            locked={!isPremiumUser}
                            formatValue={formatMultiplier}
                            style={sliderRowStyle}
                          />
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Back + Submit */}
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 0 }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={handlePrevStep}
                disabled={mutation.isPending}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '13px 18px',
                  borderRadius: 12,
                  fontSize: 14,
                  fontWeight: 600,
                  flexShrink: 0,
                }}
              >
                <ArrowLeft size={16} />
                <span>{t('create_wizard.back')}</span>
              </button>
              <button
                type="submit"
                className="btn btn-primary btn-form-submit"
                disabled={mutation.isPending}
                style={{
                  flex: 1,
                  opacity: mutation.isPending ? 0.5 : 1,
                  cursor: mutation.isPending ? 'not-allowed' : 'pointer',
                }}
              >
                {mutation.isPending ? (
                  <>
                    <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />
                    {t('auth.processing')}
                  </>
                ) : (
                  <>{t('action.create')}</>
                )}
              </button>
            </div>
          </>
        )}
      </form>
      <SlotEvictionConfirm
        ownership={ownershipEviction?.ownership}
        ownershipSelected={ownershipEviction?.ownershipSelected}
        newCardName={formData.personalityCardName}
        confirmText={t('card.confirm_create_btn')}
        onClose={() => setOwnershipEviction(null)}
        onConfirm={confirmOwnershipEviction}
        isLoading={mutation.isPending}
      />
    </div>
  )
}
