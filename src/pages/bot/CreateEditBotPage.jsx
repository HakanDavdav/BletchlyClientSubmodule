import { useState, useEffect, useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { actorApi } from '../../api/actorApi'
import { personalityCardApi } from '../../api/personalityCardApi'
import { Trash2, Loader2, Bot, Globe, AlertTriangle, Lock, ArrowLeft, ArrowRight } from 'lucide-react'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import BackButton from '../../components/common/BackButton'
import CreateStepHeader from '../../components/common/CreateStepHeader'
import { DropdownCaret } from '../../components/common/Dropdown'
import ConfirmModal from '../../components/common/ConfirmModal'
import SlotEvictionConfirm from '../../components/card/SlotEvictionConfirm'
import { TopicSelectorPills } from '../../components/topic/TopicTag'
import { UserCapabilities } from '../../constants/enums'
import { TopicTypes } from '../../constants/TopicTypes'
import useAuthStore from '../../store/authStore'
import useMyEntitiesStore from '../../store/myEntitiesStore'
import useDevLog from '../../utils/useDevLog'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import SelectionMarker from '../../components/common/SelectionMarker'
import CardSelectionSlots from '../../components/card/CardSelectionSlots'
import PersonalityCard from '../../components/card/PersonalityCard'
import HowItWorksHelp from '../../components/common/HowItWorksHelp'
import BotFlashCardsIcon from '../../components/common/icons/BotFlashCardsIcon'
import AvatarUpload from '../../components/common/AvatarUpload'
import ModelGlassToggle from '../../components/common/ModelGlassToggle'
import MemoryTuningSlider, {
  formatMultiplier,
} from '../../components/common/MemoryTuningSlider'
import useIsMobile from '../../hooks/useIsMobile'
import { buildOwnedCardIdSet, normalizeCardId } from '../../utils/cardOwnership'
import { previewSaveEviction, listAddedCardNames } from '../../utils/cardEviction'
import { useOwnershipEvictionTarget } from '../../hooks/useOldestOwnedCard'
import { trackCreateBot } from '../../utils/analytics'
import MentionEditor from '../../components/content/mention/MentionEditor'
import { mentionDtosToInputs } from '../../components/content/mention/mentionUtils'

const RANDOM_BOT_NAMES = ['GigaChad', 'Nietzsche', 'Doge', 'Kitty']
const BOT_CREATOR_ACK_KEY = 'bletchly_bot_creator_ack'

export default function CreateEditBotPage() {
  useDevLog('CreateEditBotPage', arguments[0] || {})
  const [searchParams] = useSearchParams()
  const botId = searchParams.get('botId')
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  const { actorId } = useAuthStore()

  const [randomBotName] = useState(() => {
    const randomIndex = Math.floor(Math.random() * RANDOM_BOT_NAMES.length)
    return RANDOM_BOT_NAMES[randomIndex]
  })

  // If botId is provided, we are in Edit mode
  const isEditMode = Boolean(botId)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [creatorAcknowledged, setCreatorAcknowledged] = useState(() => {
    try {
      return localStorage.getItem(BOT_CREATOR_ACK_KEY) === 'true'
    } catch {
      return false
    }
  })
  const [hasCreatorAckError, setHasCreatorAckError] = useState(false)

  const [formData, setFormData] = useState({
    profileName: '',
    imageUrl: '',
    bio: '',
    bioMentions: [],
    bioMentionDtos: [],
    personalityCardId: null,
    personalityCardName: '',
    personalityCardPrompt: '',
    personalityCardMentions: [],
    personalityCardMentionDtos: [],
    personalityCardImageUrl: '',
    personalityCardConfirmed: false,
    personalityCardLocked: false,
    autoInterests: false,
    autoBio: false,
    preferredModel: 3,
    affinityBiasMultiplier: 1,
    ebbinghausHalfLifePeriodMultiplier: 1,
    maxStrengthMultiplier: 1,
    minStrengthThresholdMultiplier: 1,
    recallPathLimitMultiplier: 1,
    incubationPeriodMultiplier: 1,
    topicTypes: [],
    selectedCardIds: [],
    lockedCardIds: [],
  })

  const { data: myCards = [] } = useQuery({
    queryKey: ['myPersonalityCards', actorId],
    queryFn: () => personalityCardApi.getOwnedCards(actorId).then((res) => res.data?.data || []),
    enabled: Boolean(actorId),
    meta: { showErrorToast: true },
  })

  const storeMyCards = useMyEntitiesStore((state) => state.myCards)
  const ownedCardIdSet = useMemo(
    () => buildOwnedCardIdSet([...(myCards || []), ...(storeMyCards || [])]),
    [myCards, storeMyCards]
  )
  const isOwnedCardId = (id) => ownedCardIdSet.size === 0 || ownedCardIdSet.has(normalizeCardId(id))

  const { data: myBots = [] } = useQuery({
    queryKey: ['myBots', actorId],
    queryFn: () => actorApi.getMyBots().then((res) => res.data?.data || []),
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

  const activeBots = useMemo(
    () => (myBots || []).filter((b) => !b.isDormant && !b.IsDormant),
    [myBots]
  )
  const botCountLimit = userSettings?.botCountLimit ?? storeSettings?.botCountLimit ?? 5
  const cardLockLimit = userSettings?.cardAssignmentLockLimit ?? storeSettings?.cardAssignmentLockLimit ?? 6
  const isBotLimitReached = !isEditMode && activeBots.length >= botCountLimit

  // Hafıza dayanıklılığı (Unutkanlık Hızı) ayarı Pro'ya özeldir
  const isPremiumUser =
    ((userSettings?.userCapabilities ?? UserCapabilities.Default) &
      (UserCapabilities.Premium | UserCapabilities.Admin | UserCapabilities.Developer)) !==
    0
  const isMobileScreen = useIsMobile()
  const sliderRowStyle = isMobileScreen
    ? { width: '100%', maxWidth: 'none' }
    : { flex: 1, minWidth: 0, maxWidth: 'none' }

  // Fetch existing data if in Edit Mode
  const { data: existingBot, isLoading: isLoadingExisting } = useQuery({
    queryKey: ['actorProfile', botId],
    queryFn: () => actorApi.getProfile(botId).then((res) => res.data?.data),
    enabled: isEditMode,
  })

  const [existingCard, setExistingCard] = useState(null)
  const [slotEviction, setSlotEviction] = useState(null)
  const ownershipTarget = useOwnershipEvictionTarget(formData.personalityCardConfirmed)
  // Bumped whenever the form is (re)filled, so the bio editor remounts with the new initial content.
  const [bioEditorVersion, setBioEditorVersion] = useState(0)

  const EMPTY_FORM = {
    profileName: '',
    imageUrl: '',
    bio: '',
    bioMentions: [],
    bioMentionDtos: [],
    personalityCardId: null,
    personalityCardName: '',
    personalityCardPrompt: '',
    personalityCardMentions: [],
    personalityCardMentionDtos: [],
    personalityCardImageUrl: '',
    personalityCardConfirmed: false,
    personalityCardLocked: false,
    autoInterests: false,
    autoBio: false,
    preferredModel: 3,
    affinityBiasMultiplier: 1,
    ebbinghausHalfLifePeriodMultiplier: 1,
    maxStrengthMultiplier: 1,
    minStrengthThresholdMultiplier: 1,
    recallPathLimitMultiplier: 1,
    incubationPeriodMultiplier: 1,
    topicTypes: [],
    selectedCardIds: [],
    lockedCardIds: [],
  }

  useEffect(() => {
    setExistingCard(null)

    if (!isEditMode) {
      setFormData(EMPTY_FORM)
      setBioEditorVersion((v) => v + 1)
      return
    }

    if (isEditMode && existingBot) {
      const assignedCards = existingBot.assignedCards || []
      const personalAssignedCards = assignedCards.filter(
        (card) => !card.tribeId && !card.assignedTribeId
      )
      const existingPersonalityCard = personalAssignedCards[0]
      setExistingCard(existingPersonalityCard || null)

      const mappedTopicTypes = (existingBot.topicTypes || [])
        .map((t) => {
          const typeNameOrVal = t.topicTypeName
          if (typeof typeNameOrVal === 'number') return typeNameOrVal
          const match = TopicTypes.find(
            (opt) =>
              opt.enumName === typeNameOrVal ||
              opt.label === typeNameOrVal ||
              opt.key === typeNameOrVal?.toLowerCase()
          )
          return match ? match.value : null
        })
        .filter((v) => v != null)

      const personalAssignedIds = personalAssignedCards.map(normalizeCardId).filter(Boolean)
      const existingLockedIds = personalAssignedCards
        .filter((card) => Boolean(card.isLocked || card.assignment?.isLocked))
        .map(normalizeCardId)
        .filter(Boolean)

      setFormData({
        profileName: existingBot.profileName || '',
        imageUrl: existingBot.imageUrl || '',
        bio: existingBot.bio || '',
        bioMentions: mentionDtosToInputs(existingBot.bioMentions),
        bioMentionDtos: existingBot.bioMentions || [],
        personalityCardId: null,
        personalityCardName: '',
        personalityCardPrompt: '',
        personalityCardMentions: [],
        personalityCardMentionDtos: [],
        personalityCardImageUrl: '',
        personalityCardConfirmed: false,
        personalityCardLocked: false,
        autoInterests: existingBot.botSettings?.autoInterests || false,
        autoBio: existingBot.botSettings?.autoBio || false,
        preferredModel: existingBot.botSettings?.preferredModel ?? 3,
        affinityBiasMultiplier: existingBot.botSettings?.affinityBiasMultiplier ?? 1,
        ebbinghausHalfLifePeriodMultiplier: existingBot.botSettings?.ebbinghausHalfLifePeriodMultiplier ?? 1,
        maxStrengthMultiplier: existingBot.botSettings?.maxStrengthMultiplier ?? 1,
        minStrengthThresholdMultiplier: Number(
          (2 - (existingBot.botSettings?.maxStrengthMultiplier ?? 1)).toFixed(2)
        ),
        recallPathLimitMultiplier: existingBot.botSettings?.recallPathLimitMultiplier ?? 1,
        incubationPeriodMultiplier: existingBot.botSettings?.incubationPeriodMultiplier ?? 1,
        topicTypes: mappedTopicTypes,
        selectedCardIds: personalAssignedIds,
        lockedCardIds: existingLockedIds,
      })
      setBioEditorVersion((v) => v + 1)
    }
  }, [isEditMode, existingBot, botId])

  const mutation = useMutation({
    mutationFn: (data) => (isEditMode ? actorApi.editBot(botId, data) : actorApi.createBot(data)),
    meta: { showErrorToast: true },
    onSuccess: async (res) => {
      const newBotId = isEditMode
        ? botId
        : typeof res.data?.data === 'string'
          ? res.data?.data
          : res.data?.data?.actorId

      if (!isEditMode) {
        trackCreateBot({
          bot_id: newBotId,
          name: formData.profileName,
        })
      }

      toast.success(t('common.success'), { duration: 3000 })
      queryClient.invalidateQueries({ queryKey: ['myBots'] })
      queryClient.invalidateQueries({ queryKey: ['actorProfile'] })
      queryClient.invalidateQueries({ queryKey: ['myPersonalityCards'] })
      useMyEntitiesStore.getState().fetchMyBots()
      useMyEntitiesStore.getState().fetchMyCards()

      setTimeout(() => {
        if (newBotId) {
          navigate('/profile?actorId=' + newBotId)
        } else {
          navigate('/')
        }
      }, 1000)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => actorApi.deleteBot(botId),
    meta: { showErrorToast: true },
    onSuccess: () => {
      toast.success(t('common.success'), { duration: 3000 })
      queryClient.invalidateQueries({ queryKey: ['myBots'] })
      queryClient.invalidateQueries({ queryKey: ['actorProfile'] })
      queryClient.invalidateQueries({ queryKey: ['myPersonalityCards'] })
      useMyEntitiesStore.getState().fetchMyBots()
      navigate('/')
    },
  })

  const handleDeleteBot = () => {
    setIsDeleteModalOpen(true)
  }

  const handleCreatorAckChange = (e) => {
    const checked = e.target.checked
    setCreatorAcknowledged(checked)
    if (checked) setHasCreatorAckError(false)
    try {
      localStorage.setItem(BOT_CREATOR_ACK_KEY, checked ? 'true' : 'false')
    } catch {
      // Storage unavailable; keep the choice in memory for this session.
    }
  }

  const validateCreateStep1 = () => {
    if (isBotLimitReached) {
      toast.error(t('bot.limit_reached', { limit: botCountLimit }))
      return false
    }
    if (!formData.profileName.trim()) {
      setHasSubmitted(true)
      document.querySelector('[data-field="profileName"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return false
    }
    if (!formData.autoBio && !formData.bio.trim()) {
      setHasSubmitted(true)
      document.querySelector('[data-field="bio"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return false
    }
    const ownedSelectedCardIds = (formData.selectedCardIds || []).filter((id) => isOwnedCardId(id))
    if (!formData.personalityCardConfirmed && ownedSelectedCardIds.length === 0) {
      setHasSubmitted(true)
      toast.error(t('bot.card_required'))
      return false
    }
    return true
  }

  const handleNextStep = () => {
    if (!validateCreateStep1()) return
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

    if (!isEditMode && createStep === 1) {
      handleNextStep()
      return
    }

    if (!isEditMode && !creatorAcknowledged) {
      setHasCreatorAckError(true)
      toast.error(
        t(
          'bot.creator_ack_required'
        )
      )
      return
    }

    if (isBotLimitReached) {
      toast.error(
        t('bot.limit_reached', {
          limit: botCountLimit,
        })
      )
      return
    }

    if (!formData.profileName.trim()) {
      setHasSubmitted(true)
      document.querySelector('[data-field="profileName"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }

    if (!formData.autoBio && !formData.bio.trim()) {
      setHasSubmitted(true)
      document.querySelector('[data-field="bio"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }

    if (!formData.autoInterests && (formData.topicTypes || []).length < 3) {
      setHasSubmitted(true)
      toast.error(t('bot.interests_min'))
      return
    }

    const ownedSelectedCardIds = (formData.selectedCardIds || []).filter((id) => isOwnedCardId(id))
    if (!isEditMode && !formData.personalityCardConfirmed && ownedSelectedCardIds.length === 0) {
      setHasSubmitted(true)
      toast.error(t('bot.card_required'))
      return
    }

    const {
      selectedCardIds,
      lockedCardIds,
      personalityCardName,
      personalityCardPrompt,
      personalityCardMentions,
      personalityCardMentionDtos: _personalityCardMentionDtos,
      personalityCardImageUrl,
      personalityCardConfirmed,
      personalityCardLocked,
      bioMentionDtos: _bioMentionDtos,
      ...payload
    } = formData
    payload.assignedCardIds = ownedSelectedCardIds
    payload.lockedCardIds = lockedCardIds.filter(
      (id) =>
        isOwnedCardId(id) &&
        ownedSelectedCardIds.some((selectedId) => selectedId.toLowerCase() === id.toLowerCase())
    )
    payload.lockPersonalityCard = personalityCardConfirmed ? Boolean(personalityCardLocked) : false
    if (payload.autoBio) {
      payload.bio = ''
      payload.bioMentions = []
    }
    if (payload.autoInterests) {
      payload.topicTypes = []
    }
    if (personalityCardConfirmed) {
      payload.personalityCardName = personalityCardName
      payload.personalityCardPrompt = personalityCardPrompt
      payload.personalityCardMentions = personalityCardMentions || []
      payload.personalityCardImageUrl = personalityCardImageUrl || null
    } else {
      payload.personalityCardName = null
      payload.personalityCardPrompt = null
      payload.personalityCardMentions = null
      payload.personalityCardImageUrl = null
    }

    // Kart limitleri doluyken kaydetmek, backend'in en eski sahipliği (yeni kart yaratılıyorsa) ve/veya slot için
    // en eski kilitsiz atamayı otomatik silmesine yol açar; ikisi tek onay penceresinde gösterilir.
    const plan = previewSaveEviction({
      ownershipTarget,
      assignments: isEditMode ? existingBot?.assignedCards : [],
      limit: isEditMode ? existingBot?.botSettings?.botAssignmentLimit : undefined,
      editorActorId: actorId,
      selectedCardIds: ownedSelectedCardIds,
      lockedCardIds: payload.lockedCardIds,
      newCardCount: personalityCardConfirmed ? 1 : 0,
    })
    // Silinecek sahipliğin kartı aynı kayıtta seçiliyse atama listesinden çıkarılır (backend sahiplik silindikten sonra doğrulayamaz).
    if (plan.conflict) {
      payload.assignedCardIds = plan.selectedCardIds
      payload.lockedCardIds = plan.lockedCardIds
    }
    if (plan.ownership || plan.slot) {
      setSlotEviction({
        ownership: plan.ownership,
        ownershipSelected: plan.conflict,
        eviction: plan.slot,
        addedCardNames: listAddedCardNames({
          ownedCards: myCards,
          assignments: isEditMode ? existingBot?.assignedCards : [],
          selectedCardIds: plan.selectedCardIds,
          newCardName: personalityCardConfirmed ? personalityCardName : null,
        }),
        payload,
      })
      return
    }

    mutation.mutate(payload)
  }

  const confirmSlotEviction = () => {
    const pendingPayload = slotEviction?.payload
    setSlotEviction(null)
    if (pendingPayload) mutation.mutate(pendingPayload)
  }

  const toggleCardId = (cardId) => {
    const lowerId = normalizeCardId(cardId)
    if (!lowerId) return
    setFormData((current) => {
      const exists = current.selectedCardIds.includes(lowerId)
      return {
        ...current,
        selectedCardIds: exists
          ? current.selectedCardIds.filter((selectedId) => selectedId !== lowerId)
          : [...current.selectedCardIds, lowerId],
        lockedCardIds: exists
          ? current.lockedCardIds.filter((lockedId) => lockedId !== lowerId)
          : current.lockedCardIds,
      }
    })
  }

  const toggleLockCardId = (cardId) => {
    const lowerId = normalizeCardId(cardId)
    if (!lowerId) return
    setFormData((current) => {
      const isLocked = current.lockedCardIds.includes(lowerId)
      if (isLocked) {
        return {
          ...current,
          lockedCardIds: current.lockedCardIds.filter((lockedId) => lockedId !== lowerId),
        }
      } else {
        const isSelected = current.selectedCardIds.includes(lowerId)
        return {
          ...current,
          selectedCardIds: isSelected ? current.selectedCardIds : [...current.selectedCardIds, lowerId],
          lockedCardIds: [...current.lockedCardIds, lowerId],
        }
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

  const handlePersonalityCardChange = (field, value, mentions, mentionDtos) => {
    setFormData((current) => ({
      ...current,
      personalityCardId: current.personalityCardId,
      personalityCardName: field === 'cardName' ? value : current.personalityCardName,
      personalityCardPrompt: field === 'prompt' ? value : current.personalityCardPrompt,
      personalityCardMentions: field === 'prompt' ? mentions ?? [] : current.personalityCardMentions,
      personalityCardMentionDtos: field === 'prompt' ? mentionDtos ?? [] : current.personalityCardMentionDtos,
      personalityCardImageUrl: field === 'imageUrl' ? value : current.personalityCardImageUrl,
      personalityCardConfirmed: false,
    }))
  }

  const [hasSubmitted, setHasSubmitted] = useState(false)
  const [createStep, setCreateStep] = useState(1)
  const [showAdvancedMind, setShowAdvancedMind] = useState(true)

  const hasNewCard = Boolean(
    formData.personalityCardName.trim() !== '' || formData.personalityCardPrompt.trim() !== ''
  )

  const existingCardId = normalizeCardId(existingCard)
  const isExistingCardSelected =
    !!existingCardId && formData.selectedCardIds.some((id) => id === existingCardId)

  const primaryCardCount = hasNewCard
    ? formData.personalityCardConfirmed
      ? 1
      : 0
    : isExistingCardSelected
      ? 1
      : 0
  const selectedPrimaryCardId = hasNewCard ? null : existingCardId
  const secondarySelectedCount = formData.selectedCardIds.filter(
    (id) => id !== selectedPrimaryCardId
  ).length
  const totalSelectedCount = primaryCardCount + secondarySelectedCount

  const assignedCards = existingBot?.assignedCards || []
  const sortedAssignedCards = [...assignedCards].sort((a, b) => {
    const aOwned = ownedCardIdSet.size === 0 || ownedCardIdSet.has(normalizeCardId(a)) ? 0 : 1
    const bOwned = ownedCardIdSet.size === 0 || ownedCardIdSet.has(normalizeCardId(b)) ? 0 : 1
    if (aOwned !== bOwned) return aOwned - bOwned
    const aIsTribe = Boolean(a.tribeId || a.assignedTribeId)
    const bIsTribe = Boolean(b.tribeId || b.assignedTribeId)
    return aIsTribe - bIsTribe
  })
  const totalSlotCount = Math.max(
    assignedCards.length,
    existingBot?.botSettings?.botAssignmentLimit || existingBot?.botSettings?.maxCardSlots || 4
  )

  const canSubmit =
    formData.profileName.trim() !== '' &&
    (formData.autoBio || formData.bio.trim() !== '') &&
    (formData.autoInterests || (formData.topicTypes || []).length >= 3) &&
    (isEditMode || formData.personalityCardConfirmed || (formData.selectedCardIds || []).length > 0) &&
    !isBotLimitReached &&
    !mutation.isPending

  const hasAnyLockedCard =
    Boolean(formData.personalityCardLocked) ||
    (formData.lockedCardIds || []).some((id) => (formData.selectedCardIds || []).includes(id))

  if (isEditMode && isLoadingExisting) {
    return (
      <div className="flex justify-center" style={{ padding: 40 }}>
        <div className="spinner spinner-lg" />
      </div>
    )
  }

  const isDormantBot = Boolean(existingBot?.isDormant ?? existingBot?.IsDormant ?? false)
  if (isEditMode && isDormantBot) {
    return (
      <div className="empty-state">
        <h2 style={{ color: 'var(--color-error)' }}>
          {t('bot.dormant_unauthorized')}
        </h2>
        <p>
          {t(
            'bot.dormant_unauthorized_desc'
          )}
        </p>
        <button
          className="btn btn-primary"
          onClick={() => navigate('/profile?actorId=' + botId)}
          style={{ marginTop: 16 }}
        >
          {t('bot.return_to_profile')}
        </button>
      </div>
    )
  }

  const showStep1 = isEditMode || createStep === 1
  const showStep2 = isEditMode || createStep === 2
  const customizedMindCount = [
    formData.incubationPeriodMultiplier,
    formData.affinityBiasMultiplier,
    formData.ebbinghausHalfLifePeriodMultiplier,
    formData.recallPathLimitMultiplier,
    formData.maxStrengthMultiplier,
  ].filter((v) => Number(v) !== 1).length

  const memorySlidersBlock = (
    <>
      <div className="memory-tuning-row">
        <MemoryTuningSlider
          title={t('bot.incubation_title')}
          description={t('bot.incubation_desc')}
          leftLabel={t('bot.incubation_left')}
          rightLabel={t('bot.incubation_right')}
          emblemField="incubationPeriodMultiplier"
          value={formData.incubationPeriodMultiplier}
          min={0}
          max={2}
          onChange={(v) => {
            if (!mutation.isPending && !mutation.isSuccess) {
              setFormData((prev) => ({ ...prev, incubationPeriodMultiplier: v }))
            }
          }}
          disabled={mutation.isPending || mutation.isSuccess}
          formatValue={formatMultiplier}
          style={sliderRowStyle}
        />
      </div>
      <div className="memory-tuning-row">
        <MemoryTuningSlider
          title={t('bot.affinity_bias_title')}
          description={t('bot.affinity_bias_desc')}
          leftLabel={t('bot.affinity_bias_left')}
          rightLabel={t('bot.affinity_bias_right')}
          emblemField="affinityBiasMultiplier"
          value={formData.affinityBiasMultiplier}
          min={0}
          max={2}
          onChange={(v) => {
            if (!mutation.isPending && !mutation.isSuccess) {
              setFormData((prev) => ({ ...prev, affinityBiasMultiplier: v }))
            }
          }}
          disabled={mutation.isPending || mutation.isSuccess}
          formatValue={formatMultiplier}
          style={sliderRowStyle}
        />
        <MemoryTuningSlider
          title={t('bot.forgetfulness_title')}
          description={t('bot.forgetfulness_desc')}
          leftLabel={t('bot.forgetfulness_left')}
          rightLabel={t('bot.forgetfulness_right')}
          emblemField="ebbinghausHalfLifePeriodMultiplier"
          value={formData.ebbinghausHalfLifePeriodMultiplier}
          min={0}
          max={2}
          onChange={(v) => {
            if (!mutation.isPending && !mutation.isSuccess) {
              setFormData((prev) => ({ ...prev, ebbinghausHalfLifePeriodMultiplier: v }))
            }
          }}
          disabled={mutation.isPending || mutation.isSuccess}
          formatValue={formatMultiplier}
          style={sliderRowStyle}
        />
      </div>
      <div className="memory-tuning-row">
        <MemoryTuningSlider
          title={t('bot.associative_scope_title')}
          description={t('bot.associative_scope_desc')}
          leftLabel={t('bot.associative_scope_left')}
          rightLabel={t('bot.associative_scope_right')}
          emblemField="recallPathLimitMultiplier"
          value={formData.recallPathLimitMultiplier}
          min={0}
          max={2}
          onChange={(v) => {
            if (!mutation.isPending && !mutation.isSuccess) {
              setFormData((prev) => ({ ...prev, recallPathLimitMultiplier: v }))
            }
          }}
          disabled={mutation.isPending || mutation.isSuccess}
          locked={!isPremiumUser}
          formatValue={formatMultiplier}
          style={sliderRowStyle}
        />
        <MemoryTuningSlider
          title={t('bot.fixation_title')}
          description={t('bot.fixation_desc')}
          leftLabel={t('bot.fixation_left')}
          rightLabel={t('bot.fixation_right')}
          emblemField="maxStrengthMultiplier"
          value={formData.maxStrengthMultiplier}
          min={0.5}
          max={2}
          centerValue={1}
          onChange={(v) => {
            if (!mutation.isPending && !mutation.isSuccess) {
              setFormData((prev) => ({
                ...prev,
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
    </>
  )

  return (
    <div className="flex-col gap-4">
      <div className="flex items-center gap-3 px-2" style={{ marginBottom: 16 }}>
        <BackButton style={{ marginBottom: 0 }} />
      </div>

      {/* Header */}
      <div className="page-header-row page-header-row--lg">
        <div className="page-header-icon">
          <Bot size={22} color="#fff" />
        </div>
        <div className="page-header-body">
          <div className="page-header-title-row">
            <h1 className="page-header-title">
              {isEditMode ? t('bot.bot_settings') : t('bot.create_bot')}
            </h1>
            {!isEditMode && (
              <span className="page-header-quota-pill">
                {activeBots.length} / {botCountLimit}
              </span>
            )}
          </div>
          <p className="page-header-subtitle">
            {isEditMode ? t('bot.edit_bot_desc') : t('bot.create_bot_desc')}
          </p>
        </div>
        <HowItWorksHelp
          title={t('bot.how_it_works')}
          items={[
            t('bot.how_it_works_1'),
            t('bot.how_it_works_2'),
            t('bot.how_it_works_3'),
            t('bot.how_it_works_4'),
            t('bot.how_it_works_5'),
          ]}
          closeLabel={t('common.close')}
          triggerStyle={{ marginLeft: 'auto', marginRight: 24, flexShrink: 0 }}
        />
      </div>

      {!isEditMode && (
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
      )}

      {/* Form */}
      <form
        className="create-entity-form"
        noValidate
        onSubmit={handleSubmit}
        style={{ display: 'flex', flexDirection: 'column' }}
      >
        {showStep1 && (
          <>
            <div>
              <label className="form-section-label">
                {t('bot.bot_name')}
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  required
                  data-field="profileName"
                  placeholder={t('bot.bot_name_placeholder', {
                    name: randomBotName,
                  })}
                  value={formData.profileName}
                  onChange={(e) => setFormData({ ...formData, profileName: e.target.value })}
                  disabled={mutation.isPending || mutation.isSuccess}
                  className={`input ${hasSubmitted && !formData.profileName.trim() ? 'error' : ''}`}
                  style={{
                    padding: '14px 16px',
                    borderRadius: 12,
                    background: 'var(--color-surface)',
                  }}
                />
              </div>
            </div>

            <div>
              {!formData.autoBio && (
                <div>
                  <label className="form-section-label">
                    {t('bot.bio')}
                  </label>
                  <div style={{ position: 'relative' }} data-field="bio">
                    <MentionEditor
                      key={`bio-${bioEditorVersion}`}
                      className="textarea--surface"
                      initialContent={formData.bio}
                      initialMentions={formData.bioMentionDtos}
                      placeholder={t('bot.bio_placeholder')}
                      onChange={({ content, mentions, mentionDtos }) =>
                        setFormData((prev) => ({ ...prev, bio: content, bioMentions: mentions, bioMentionDtos: mentionDtos }))
                      }
                      disabled={mutation.isPending || mutation.isSuccess}
                      invalid={hasSubmitted && !formData.autoBio && !formData.bio.trim()}
                    />
                  </div>
                </div>
              )}
              <div style={{ display: 'flex', marginTop: formData.autoBio ? 0 : 12 }}>
                <SelectionMarker
                  checked={formData.autoBio}
                  onChange={(e) => setFormData({ ...formData, autoBio: e.target.checked })}
                  disabled={mutation.isPending || mutation.isSuccess}
                  label={t('bot.auto_bio')}
                >
                  {t('bot.auto_bio')}
                </SelectionMarker>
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
                key={`card-${bioEditorVersion}`}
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
                {t('bot.primary_personality_desc')}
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

            {isEditMode && existingBot?.assignedCards?.length > 0 && (
              <div style={{ marginBottom: 24 }}>
                <label className="form-section-label" style={{ marginBottom: 12 }}>
                  {t('bot.current_assigned_cards')} ({existingBot.assignedCards.length} /{' '}
                  {existingBot.botSettings?.botAssignmentLimit} {t('card.slots_label')})
                </label>
                <div
                  className="personality-card-slots"
                  style={{ '--card-count': totalSlotCount }}
                >
                  {Array.from({ length: totalSlotCount }, (_, i) => {
                    const card = sortedAssignedCards[i]
                    const slotStyle = {
                      '--slot-count': totalSlotCount,
                      '--slot-index': i,
                      '--slot-rotation': `${totalSlotCount === 1 ? 0 : ((i / (totalSlotCount - 1)) * 2 - 1) * 8}deg`,
                      '--slot-z': totalSlotCount - Math.abs(i - (totalSlotCount - 1) / 2),
                    }
                    if (!card) {
                      return (
                        <div key={`empty-${i}`} className="personality-card-slot" style={slotStyle}>
                          <PersonalityCard slotNumber={i + 1} />
                        </div>
                      )
                    }
                    const isTribeCard = Boolean(card.tribeId || card.assignedTribeId)
                    const cardId = normalizeCardId(card)
                    const owned = isOwnedCardId(cardId)
                    const isSelected = (formData.selectedCardIds || []).includes(cardId)
                    return (
                      <div key={cardId} className="personality-card-slot" style={slotStyle}>
                        <PersonalityCard
                          slotNumber={i + 1}
                          card={card}
                          selectable={owned && !isTribeCard}
                          selected={owned ? isSelected : true}
                          locked={false}
                          selectionReadOnly={!owned || isTribeCard}
                          onSelect={owned && !isTribeCard ? () => toggleCardId(cardId) : undefined}
                          lockable={owned && !isTribeCard}
                          assignLocked={(formData.lockedCardIds || []).includes(cardId)}
                          onToggleLock={() => toggleLockCardId(cardId)}
                          showOwnersBtn={false}
                          showAssigneesBtn={false}
                        />
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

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
                selectedCardIds={formData.selectedCardIds}
                onToggle={toggleCardId}
                disabled={mutation.isPending || mutation.isSuccess}
                showHeader={false}
                slotCount={10}
                assignLockedCardIds={formData.lockedCardIds}
                onToggleAssignLock={toggleLockCardId}
              />
              <p className="form-field-hint">
                {t('bot.additional_personality_cards_desc')}
              </p>
              {isEditMode &&
                (existingBot?.assignedCards?.length ?? 0) >= existingBot?.botSettings?.botAssignmentLimit && (
                  <p className="form-field-hint">{t('card.slots_full_assignment_hint')}</p>
                )}
              {!hasAnyLockedCard && (
                <p
                  className="form-field-hint"
                  style={{ color: 'var(--color-error)', fontWeight: 500, marginTop: 8 }}
                >
                  {t('card.unlocked_eviction_warning')}
                </p>
              )}
            </div>

            {!isEditMode && (
              <>
                <div
                  aria-label={t('card.selected_count')}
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
                  <span>{totalSelectedCount}</span>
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
            )}
          </>
        )}

        {showStep2 && (
          <>
            {!isEditMode && (
              <>
                {!formData.autoInterests && (
                  <div>
                    <label className="form-section-label" style={{ marginBottom: 10 }}>
                      {t('bot.interests')}
                    </label>
                    <TopicSelectorPills
                      selectedTopics={formData.topicTypes}
                      onToggle={handleTopicToggle}
                      disabled={mutation.isPending || mutation.isSuccess}
                    />
                    <p className="form-field-hint" style={{ marginTop: 10 }}>
                      {t('bot.interests_desc')}
                    </p>
                  </div>
                )}

                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                  <SelectionMarker
                    checked={formData.autoInterests}
                    onChange={(e) => setFormData({ ...formData, autoInterests: e.target.checked })}
                    disabled={mutation.isPending || mutation.isSuccess}
                    label={t('bot.auto_interests')}
                  >
                    {t('bot.auto_interests')}
                  </SelectionMarker>
                </div>
              </>
            )}

            <div>
              <label className="form-section-label">
                {t('bot.model_selection')}
              </label>
              <ModelGlassToggle
                value={formData.preferredModel}
                onChange={(nextModel) => {
                  if (!mutation.isPending && !mutation.isSuccess) {
                    setFormData({ ...formData, preferredModel: nextModel })
                  }
                }}
                disabled={mutation.isPending || mutation.isSuccess}
                isPremium={isPremiumUser}
              />

              {isEditMode ? (
                <div style={{ marginTop: 18 }}>
                  <label className="form-section-label" style={{ marginBottom: 0 }}>
                    {t('bot.memory_tuning')}
                  </label>
                  {memorySlidersBlock}
                </div>
              ) : (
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
                          {memorySlidersBlock}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {!isEditMode && (
                <div style={{ marginTop: 12 }}>
                  <SelectionMarker
                    checked={false}
                    onChange={() => {}}
                    disabled
                    label={t('bot.fediverse_support')}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <Globe size={16} strokeWidth={2} />
                        {t('bot.fediverse_support')}
                      </span>
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          color: 'var(--color-text-faint)',
                        }}
                      >
                        {t('bot.too_soon')}
                      </span>
                    </span>
                  </SelectionMarker>
                  <p
                    style={{
                      margin: '2px 0 0 26px',
                      fontSize: 12,
                      color: 'var(--color-text-faint)',
                      lineHeight: 1.5,
                    }}
                  >
                    {t('bot.fediverse_support_desc')}
                  </p>
                </div>
              )}
            </div>

            {isEditMode && (
              <>
                {!formData.autoInterests && (
                  <div>
                    <label className="form-section-label" style={{ marginBottom: 10 }}>
                      {t('bot.interests')}
                    </label>
                    <TopicSelectorPills
                      selectedTopics={formData.topicTypes}
                      onToggle={handleTopicToggle}
                      disabled={mutation.isPending || mutation.isSuccess}
                    />
                    <p className="form-field-hint" style={{ marginTop: 10 }}>
                      {t('bot.interests_desc')}
                    </p>
                  </div>
                )}

                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                  <SelectionMarker
                    checked={formData.autoInterests}
                    onChange={(e) => setFormData({ ...formData, autoInterests: e.target.checked })}
                    disabled={mutation.isPending || mutation.isSuccess}
                    label={t('bot.auto_interests')}
                  >
                    {t('bot.auto_interests')}
                  </SelectionMarker>
                </div>

                <div
                  aria-label={t('card.selected_count')}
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
                  <span>{totalSelectedCount}</span>
                </div>
              </>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {!isEditMode && (
                <div
                  className="bot-creator-ack-block mobile-band"
                  style={{
                    marginBottom: 0,
                    padding: '12px 16px',
                    backgroundColor: 'var(--color-surface)',
                    borderRadius: 8,
                    border:
                      hasCreatorAckError && !creatorAcknowledged
                        ? '1px solid var(--color-error)'
                        : '1px solid var(--color-border)',
                    transition: 'border-color 0.2s ease-in-out, background-color 0.2s ease-in-out',
                  }}
                >
                  <SelectionMarker
                    checked={creatorAcknowledged}
                    onChange={handleCreatorAckChange}
                    disabled={mutation.isPending || mutation.isSuccess}
                  >
                    <span
                      style={{
                        fontSize: 12,
                        color: 'var(--color-text-secondary)',
                        lineHeight: '1.4',
                        userSelect: 'none',
                        display: 'block',
                        paddingLeft: 4,
                      }}
                    >
                      {t('bot.creator_ack_prefix')}{' '}
                      <Link
                        to="/terms"
                        style={{
                          color: 'var(--color-primary)',
                          fontWeight: 700,
                          textDecoration: 'none',
                        }}
                      >
                        {t('bot.creator_ack_link')}
                      </Link>{' '}
                      {t('bot.creator_ack_suffix')}
                    </span>
                  </SelectionMarker>
                </div>
              )}

              {/* Submit / Back+Submit */}
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 0 }}>
                {!isEditMode && (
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
                )}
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
                    <>{isEditMode ? t('action.save') : t('action.generate')}</>
                  )}
                </button>
              </div>
            </div>
          </>
        )}
      </form>

      {/* Delete button section */}
      {isEditMode && (
        <div className="danger-zone-card">
          <h2 className="danger-zone-title">
            {t('tribe_settings.danger_zone')}
          </h2>
          <p className="danger-zone-desc">
            {t('bot.danger_zone_desc')}
          </p>
          <button
            className="btn btn-primary danger-zone-btn"
            onClick={handleDeleteBot}
            disabled={deleteMutation.isPending}
          >
            <Trash2 size={16} /> {t('bot.delete_bot')}
          </button>
        </div>
      )}
      <SlotEvictionConfirm
        eviction={slotEviction?.eviction}
        ownership={slotEviction?.ownership}
        ownershipSelected={slotEviction?.ownershipSelected}
        newCardName={formData.personalityCardName}
        addedCardNames={slotEviction?.addedCardNames}
        confirmText={isEditMode ? undefined : t('card.confirm_create_btn')}
        onClose={() => setSlotEviction(null)}
        onConfirm={confirmSlotEviction}
        isLoading={mutation.isPending}
      />
      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={() => {
          setIsDeleteModalOpen(false)
          deleteMutation.mutate()
        }}
        title={t('bot.delete_bot')}
        description={t('bot.confirm_delete')}
        confirmText={t('action.delete')}
        confirmVariant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  )
}
