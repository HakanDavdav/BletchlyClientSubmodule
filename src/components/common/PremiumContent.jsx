import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import {
  Crown,
  Loader2,
  Bot,
  Lock,
  Users,
  Brain,
  Check,
  AlertTriangle,
  Calendar,
  CalendarFold,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  Palette,
  Edit2,
  UploadCloud,
  Network,
  Sliders,
  Waypoints,
  Feather,
  Rabbit,
  Snail,
  Zap,
  Flame,
  Binoculars,
  Fish,
} from 'lucide-react'
import ElephantIcon from './icons/ElephantIcon'
import SheepIcon from './icons/SheepIcon'
import './MemoryTuningSlider.css'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Capacitor } from '@capacitor/core'
import { NativePurchases, PURCHASE_TYPE } from '@capgo/native-purchases'
import CardContingencyIcon from './icons/CardContingencyIcon'
import BotFlashCardsIcon from './icons/BotFlashCardsIcon'
import AngryBotWithSwordsIcon from './icons/AngryBotWithSwordsIcon'
import KingIcon from './icons/KingIcon'
import BotIcon from './icons/BotIcon'
import KingSvg from '../../assets/King.svg?react'
import ModalHeader from './ModalHeader'
import SelectionMarker from './SelectionMarker'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import { paymentApi } from '../../api/paymentApi'
import { actorApi } from '../../api/actorApi'
import useAuthStore from '../../store/authStore'
import useThemeStore from '../../store/themeStore'
import useIsMobile from '../../hooks/useIsMobile'
import useContentCenterLeft from '../../hooks/useContentCenterLeft'
import { derivePersonalityCardVars, derivePrimaryVars } from '../../utils/themeColor'
import PersonalityCard from '../card/PersonalityCard'
import ActorAvatar from '../actor/ActorAvatar'
import {
  PaymentProvider,
  PaymentStatus,
  PaymentType,
  UserCapabilities,
} from '../../constants/enums'
import { trackBeginCheckout } from '../../utils/analytics'
import { formatDate, formatDateLong } from '../../utils/formatDate'
import { mentionsToPlainText } from '../content/mention/mentionUtils'
import {
  WelcomeAmbience,
  MemoryMapAmbience,
  AmbientBots,
  RainbowCardsAmbience,
} from './ambiances'
import { resolveBackendUrl } from '../../utils/apiUrl'
const PREMIUM_MEDIA_BASE = resolveBackendUrl('/media/static/premium/v1')

// Mağazadan dağıtılan uygulama dijital aboneliği yalnızca kendi mağazasıyla satabilir (Android: Google Play Billing,
// iPhone: App Store); web Polar checkout'unu kullanır. Uygulama içinde Polar'a (satın alma/portal) yönlendirme yapılmaz.
const storeProvider = { android: PaymentProvider.GooglePlay, ios: PaymentProvider.AppStore }[
  Capacitor.getPlatform()
]
const isStoreBilling = storeProvider !== undefined
const isAppStoreBilling = storeProvider === PaymentProvider.AppStore

const PROVIDER_NAMES = {
  [PaymentProvider.Polar]: 'Polar',
  [PaymentProvider.GooglePlay]: 'Google Play',
  [PaymentProvider.AppStore]: 'App Store',
}

export function FramedThemeIcon({ type, isLocked = false, size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ display: 'block', overflow: 'visible' }}
    >
      <rect x="1.5" y="1.5" width="21" height="21" rx="4.5" strokeWidth="1.6" />
      <g transform="translate(3.6, 3.6) scale(0.7)" opacity={isLocked ? 0.65 : 1}>
        {type === 'brain' && (
          <>
            <path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z" />
            <path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z" />
            <path d="M15 13a4.5 4.5 0 0 1-3-4 4.5 4.5 0 0 1-3 4" />
            <path d="M17.599 6.5a3 3 0 0 0 .399-1.375" />
            <path d="M6.003 5.125A3 3 0 0 0 6.401 6.5" />
            <path d="M3.477 10.896a4 4 0 0 1 .585-.396" />
            <path d="M19.938 10.5a4 4 0 0 1 .585.396" />
            <path d="M6 18a4 4 0 0 1-1.967-.516" />
            <path d="M19.967 17.484A4 4 0 0 1 18 18" />
          </>
        )}
        {(type === 'hierarchy' || type === 'network') && (
          <>
            <rect x="16" y="16" width="6" height="6" rx="1" />
            <rect x="2" y="16" width="6" height="6" rx="1" />
            <rect x="9" y="2" width="6" height="6" rx="1" />
            <path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3" />
            <path d="M12 12V8" />
          </>
        )}
        {type === 'rainbow' && (
          <>
            <path d="M3 16.5 A 9 9 0 0 1 21 16.5" />
            <path d="M6.75 16.5 A 5.25 5.25 0 0 1 17.25 16.5" />
            <path d="M10.25 16.5 A 1.75 1.75 0 0 1 13.75 16.5" />
          </>
        )}
        {type === 'bot' && (
          <>
            <path d="M12 8V4H8" />
            <rect width="16" height="12" x="4" y="8" rx="2" />
            <path d="M2 14h2" />
            <path d="M20 14h2" />
            <path d="M15 13v2" />
            <path d="M9 13v2" />
          </>
        )}
      </g>
      {isLocked && (
        <line
          x1="2.5"
          y1="21.5"
          x2="21.5"
          y2="2.5"
          stroke="var(--color-warning)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      )}
    </svg>
  )
}

const RAINBOW_THEME_CARDS = [
  { name: 'Red', color: '#f87171' },
  { name: 'RoseCoral', color: '#f97e68' },
  { name: 'Coral', color: '#fa8c5e' },
  { name: 'Terracotta', color: '#fb9b56' },
  { name: 'Tangerine', color: '#fca74e' },
  { name: 'Amber', color: '#fdb748' },
  { name: 'HoneyGold', color: '#fec644' },
  { name: 'Sunflower', color: '#fdd843' },
  { name: 'Chartreuse', color: '#d6e84e' },
  { name: 'Lime', color: '#9fe060' },
  { name: 'Emerald', color: '#6ee787' },
  { name: 'Mint', color: '#4be1a7' },
  { name: 'Seafoam', color: '#3ad5c6' },
  { name: 'Cyan', color: '#38c6dd' },
  { name: 'Sky', color: '#43b9ef' },
  { name: 'Cornflower', color: '#5ea8f8' },
  { name: 'Periwinkle', color: '#799bfb' },
  { name: 'Lavender', color: '#958ef8' },
  { name: 'Violet', color: '#b285f5' },
  { name: 'Orchid', color: '#d07df0' },
  { name: 'RosePink', color: '#f472b6' },
]

// Artistic masterpieces mapped onto selected cards in the rainbow spectrum.
// All images follow the same philosophy as user-assigned personality card visuals.
const RAINBOW_CARD_EXAMPLES = {
  1: {
    imageUrl: `${PREMIUM_MEDIA_BASE}/fallen-angel.webp`,
    imageStyle: { objectPosition: '35% 30%' },
  },
  4: {
    imageUrl: `${PREMIUM_MEDIA_BASE}/cavalier.webp`,
    imageStyle: { objectPosition: 'center 15%' },
  },
  7: {
    imageUrl: `${PREMIUM_MEDIA_BASE}/creation-of-adam.webp`,
    imageStyle: { objectPosition: '15% 45%' },
  },
  10: {
    imageUrl: `${PREMIUM_MEDIA_BASE}/saturno.webp`,
    imageStyle: { objectPosition: 'center center' },
  },
  13: {
    imageUrl: `${PREMIUM_MEDIA_BASE}/ducreux.webp`,
    imageStyle: { objectPosition: 'center 20%' },
  },
  16: {
    imageUrl: `${PREMIUM_MEDIA_BASE}/jfif-1.webp`,
    imageStyle: { objectPosition: 'center 20%' },
  },
  19: {
    imageUrl: `${PREMIUM_MEDIA_BASE}/jfif-2.webp`,
    imageStyle: { objectPosition: 'center 20%' },
  },
}

const PALETTE_PRESETS = [
  { color: '#3b82f6', label: 'Mavi' },
  { color: '#10b981', label: 'Yeşil' },
  { color: '#ec4899', label: 'Pembe' },
  { color: '#8b5cf6', label: 'Mor' },
  { color: '#06b6d4', label: 'Turkuaz' },
  { color: '#f97316', label: 'Turuncu' },
  { color: '#ef4444', label: 'Kırmızı' },
  { color: '#eab308', label: 'Sarı' },
  { color: '#14b8a6', label: 'Teal' },
  { color: '#6366f1', label: 'İndigo' },
]

export default function PremiumContent({ variant = 'modal', isOpen = true, onClose }) {
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const [windowWidth, setWindowWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 400
  )

  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const titleId = useId()
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const actorId = useAuthStore((s) => s.actorId)
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn)
  const isDarkMode = useThemeStore((s) => s.isDarkMode)
  const isGreenMode = useThemeStore((s) => s.isGreenMode)
  const customColor = useThemeStore((s) => s.customColor)
  const savedCustomColor = useThemeStore((s) => s.savedCustomColor)
  const selectThemeColor = useThemeStore((s) => s.selectThemeColor)
  const setSavedCustomColor = useThemeStore((s) => s.setSavedCustomColor)
  const modalColorInputRef = useRef(null)

  const [isLoading, setIsLoading] = useState(false)
  const [activeThemeIndex, setActiveThemeIndex] = useState(3)
  const [billingCycle, setBillingCycle] = useState('annual')
  const [isConfirmingCancel, setIsConfirmingCancel] = useState(false)
  // Mobilde gökkuşağı kartına dokununca masaüstündeki hover önizlemesi gibi büyüsün
  const [activeRainbowIdx, setActiveRainbowIdx] = useState(null)

  // Aktif kullanıcı profil bilgisi (UserCapabilities.Premium kontrolü ve canlı önizleme)
  const { data: userProfile } = useQuery({
    queryKey: ['actorProfile', actorId],
    queryFn: () =>
      actorId ? actorApi.getProfile(actorId).then((r) => r.data?.data ?? null) : null,
    enabled: !!actorId && (isOpen || variant === 'page'),
    staleTime: 30000,
  })

  // Güncel abonelik detayları
  const { data: subStatus, isLoading: isStatusLoading } = useQuery({
    queryKey: ['subscriptionStatus'],
    queryFn: async () => {
      const res = await paymentApi.getSubscriptionStatus()
      return res.data?.data
    },
    enabled: !!actorId && (isOpen || variant === 'page'),
    staleTime: 10000,
  })

  // Uygulamada Premium ürün kimlikleri backend'den gelir (tek kaynak: GooglePlaySettings / AppStoreSettings);
  // uygulama sürümü çıkarmadan değiştirilebilir.
  const { data: storeProducts } = useQuery({
    queryKey: ['storeProducts'],
    queryFn: async () => {
      const res = await (isAppStoreBilling
        ? paymentApi.getAppStoreProducts()
        : paymentApi.getGooglePlayProducts())
      return res.data?.data
    },
    enabled: isStoreBilling && (isOpen || variant === 'page'),
    staleTime: Infinity,
  })

  // Google Play'de tek ürünün aylık/yıllık base plan'ı, App Store'da aynı gruptaki aylık/yıllık ürün.
  const storePlanId = (paymentType) => {
    const isAnnual = paymentType === PaymentType.PremiumAnnual
    if (isAppStoreBilling) {
      return isAnnual ? storeProducts.annualProductId : storeProducts.monthlyProductId
    }
    return isAnnual ? storeProducts.annualBasePlanId : storeProducts.monthlyBasePlanId
  }

  // Uygulamada fiyatlar mağazadan kullanıcının ülkesi ve para birimiyle gelir (plan başına bir teklif).
  const { data: storePrices } = useQuery({
    queryKey: ['storePremiumPrices', storeProducts],
    queryFn: async () => {
      const { products } = await NativePurchases.getProducts({
        productIdentifiers: isAppStoreBilling
          ? [storeProducts.monthlyProductId, storeProducts.annualProductId]
          : [storeProducts.productId],
        productType: PURCHASE_TYPE.SUBS,
      })
      const planPrice = (paymentType) =>
        products.find((p) => p.identifier === storePlanId(paymentType) && !p.offerId)?.priceString
      return {
        monthly: planPrice(PaymentType.PremiumMonthly),
        annual: planPrice(PaymentType.PremiumAnnual),
      }
    },
    enabled: Boolean(storeProducts),
    staleTime: Infinity,
  })

  const isProfilePremium =
    ((userProfile?.userSettings?.userCapabilities ?? UserCapabilities.Default) &
      UserCapabilities.Premium) ===
    UserCapabilities.Premium

  const isPremiumActive =
    Boolean(subStatus?.isPremium) || isProfilePremium || subStatus?.status === PaymentStatus.Completed

  const isCanceledAtPeriodEnd =
    Boolean(subStatus?.cancelAtPeriodEnd) || subStatus?.status === PaymentStatus.Canceled
  // Abonelik bu uygulamanın kendi mağazasından alınmış
  const isOwnStoreSubscription = isStoreBilling && subStatus?.provider === storeProvider
  // Apple aboneliği yalnızca Apple hesabından iptal edilir; uygulama içi iptal gösterilmez.
  const isAppStoreSubscription = subStatus?.provider === PaymentProvider.AppStore

  const scrollRef = useRef(null)
  const rainbowRef = useRef(null)
  const perksRef = useRef(null)
  const themesRef = useRef(null)
  const [presentationSliderValue, setPresentationSliderValue] = useState(50)
  const leftEmblems = useMemo(
    () => [
      {
        key: 'incubation-low',
        Icon: Rabbit,
        title: t('bot.memory_emblem.incubation_low_label'),
        tone: 'memory-low',
      },
      {
        key: 'cognitive-low',
        Icon: Zap,
        title: t('bot.memory_emblem.cognitive_low_label'),
        tone: 'memory-low',
      },
      {
        key: 'forget-low',
        Icon: ElephantIcon,
        title: t('bot.memory_emblem.forget_low_label'),
        tone: 'memory-low',
      },
      {
        key: 'scope-low',
        Icon: Binoculars,
        title: `${t('bot.memory_emblem.scope_low_label')} (Pro)`,
        tone: 'memory-low',
      },
      {
        key: 'fixation-low',
        Icon: Feather,
        title: `${t('bot.memory_emblem.fixation_low_label')} (Pro)`,
        tone: 'memory-low',
      },
    ],
    [t]
  )
  const rightEmblems = useMemo(
    () => [
      {
        key: 'incubation-high',
        Icon: Snail,
        title: t('bot.memory_emblem.incubation_high_label'),
        tone: 'memory-high',
      },
      {
        key: 'cognitive-high',
        Icon: Flame,
        title: t('bot.memory_emblem.cognitive_high_label'),
        tone: 'memory-high',
      },
      {
        key: 'forget-high',
        Icon: Fish,
        title: t('bot.memory_emblem.forget_high_label'),
        tone: 'memory-high',
      },
      {
        key: 'scope-high',
        Icon: Waypoints,
        title: `${t('bot.memory_emblem.scope_high_label')} (Pro)`,
        tone: 'memory-high',
      },
      {
        key: 'fixation-high',
        Icon: SheepIcon,
        title: `${t('bot.memory_emblem.fixation_high_label')} (Pro)`,
        tone: 'memory-high',
      },
    ],
    [t]
  )
  const activeCardRef = useRef(null)
  const footerRef = useRef(null)
  const [showScrollBtn, setShowScrollBtn] = useState(true)
  const [footerHeight, setFooterHeight] = useState(100)
  const centerLeft = useContentCenterLeft()

  const scrollToNext = () => {
    if (variant === 'page') {
      const totalScrollable = Math.max(
        0,
        document.scrollingElement.scrollHeight - window.innerHeight
      )
      const scrollAmount = Math.max(700, Math.round(totalScrollable * 0.5))
      window.scrollBy({ top: scrollAmount, behavior: 'smooth' })
      return
    }
    const el = scrollRef.current
    if (!el) return
    const totalScrollable = Math.max(0, el.scrollHeight - el.clientHeight)
    const scrollAmount = Math.max(700, Math.round(totalScrollable * 0.5))
    el.scrollBy({ top: scrollAmount, behavior: 'smooth' })
  }

  useEffect(() => {
    if (!isOpen) return undefined
    if (variant === 'page') {
      const update = () => {
        const doc = document.scrollingElement
        setShowScrollBtn(doc.scrollHeight - window.scrollY - window.innerHeight > 35)
      }
      const timer = setTimeout(update, 60)
      update()
      window.addEventListener('scroll', update, { passive: true })
      return () => {
        clearTimeout(timer)
        window.removeEventListener('scroll', update)
      }
    }
    const el = scrollRef.current
    if (!el) return undefined
    const update = () => setShowScrollBtn(el.scrollHeight - el.scrollTop - el.clientHeight > 35)
    const timer = setTimeout(update, 60)
    update()
    el.addEventListener('scroll', update, { passive: true })
    return () => {
      clearTimeout(timer)
      el.removeEventListener('scroll', update)
    }
  }, [isOpen, isPremiumActive, billingCycle, variant])

  useEffect(() => {
    if (!isOpen) return undefined
    const updateFooterH = () => {
      if (footerRef.current) {
        setFooterHeight(footerRef.current.offsetHeight)
      }
    }
    updateFooterH()
    const ro = new ResizeObserver(updateFooterH)
    if (footerRef.current) ro.observe(footerRef.current)
    return () => ro.disconnect()
  }, [isOpen, isPremiumActive, isConfirmingCancel])

  // Abonelik iptal mutasyonu
  const cancelMutation = useMutation({
    mutationFn: () => paymentApi.cancelSubscription(),
    onSuccess: () => {
      toast.success(t('premium.cancel_success'))
      setIsConfirmingCancel(false)
      queryClient.invalidateQueries({ queryKey: ['subscriptionStatus'] })
      queryClient.invalidateQueries({ queryKey: ['actorProfile', actorId] })
      queryClient.invalidateQueries({ queryKey: ['actorProfile'] })
    },
    onError: (err) => {
      const msg =
        err.response?.data?.errors?.[0]?.description ||
        err.response?.data?.errors?.[0]?.message ||
        err.message ||
        t('premium.cancel_failed')
      toast.error(msg)
    },
  })

  // Abonelik yönetimi: web'de sağlayıcının portalı (Polar ya da mağazanın abonelik sayfası), uygulamada mağazanın kendi ekranı
  const handleManageSubscription = () => {
    if (isStoreBilling) {
      NativePurchases.manageSubscriptions()
      return
    }
    portalMutation.mutate()
  }

  // Stripe Portal mutasyonu
  const portalMutation = useMutation({
    mutationFn: () => paymentApi.createCustomerPortal(),
    onSuccess: (res) => {
      const portalUrl = res.data?.data?.portalUrl
      if (portalUrl) {
        window.location.href = portalUrl
      } else {
        toast.error(t('premium.portal_failed'))
      }
    },
    onError: (err) => {
      const msg =
        err.response?.data?.errors?.[0]?.description ||
        err.response?.data?.errors?.[0]?.message ||
        t('premium.portal_failed')
      toast.error(msg)
    },
  })

  const profileThemes = [
    {
      id: 'memory-map',
      title: t('premium.theme_memory_map_title'),
      type: 'brain',
    },
    {
      id: 'hierarchy',
      title: t('premium.theme_hierarchy_title'),
      type: 'hierarchy',
    },
    {
      id: 'rainbow',
      title: t('premium.theme_rainbow_title'),
      type: 'rainbow',
    },
    {
      id: 'bots',
      title: t('premium.theme_bots_title'),
      type: 'bot',
    },
  ]

  const genericPreviewProfile = {
    profileName: 'Bob01',
    bio: t('premium.preview_generic_bio'),
    createdAt: '2026-01-15T10:00:00Z',
    discriminator: 'User',
    actorPoint: 4850,
    likeCount: 142,
    followerCount: 268,
    followedCount: 94,
    imageUrl: null,
    userSettings: {
      userGrades: 0,
      userCapabilities: UserCapabilities.Premium,
    },
  }

  const previewProfile =
    isLoggedIn && userProfile
      ? {
          ...userProfile,
          profileName: userProfile.profileName || 'Bletchly Member',
          bio: userProfile.bio
            ? mentionsToPlainText(userProfile.bio, userProfile.bioMentions, t('mention.deleted'))
            : t('profile.no_bio'),
          actorPoint: userProfile.actorPoint ?? 0,
          likeCount: userProfile.likeCount ?? 0,
          followerCount: userProfile.followerCount ?? 0,
          followedCount: userProfile.followedCount ?? 0,
          discriminator: userProfile.discriminator || 'User',
          createdAt: userProfile.createdAt || '2026-01-01T00:00:00Z',
          imageUrl: userProfile.imageUrl,
          userSettings: userProfile.userSettings || {
            userGrades: 0,
            userCapabilities: UserCapabilities.Premium,
          },
        }
      : genericPreviewProfile

  const rawPreviewGrade =
    previewProfile.discriminator === 'Bot'
      ? previewProfile.botSettings?.botGrade
      : previewProfile.userSettings?.userGrades
  const previewGradeMap = {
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
  const previewGradeLetter = previewGradeMap[rawPreviewGrade] || 'A'
  const previewGradeColors = {
    A: '#22C55E',
    B: '#84CC16',
    C: '#F59E0B',
    D: '#F97316',
    F: '#EF4444',
  }
  const previewBadgeColor = previewGradeColors[previewGradeLetter] || '#22C55E'

  // Google Play satın alma ekranı hesap kimliğiyle (actorId → obfuscatedAccountId) açılır. Satın alma otomatik onaylanmaz:
  // backend token'ı Google Play API'den doğrulayıp Premium'u açtıktan sonra onaylar (onaysız satın alma 3 günde iade edilir).
  // App Store satın alması actorId ile (appAccountToken) açılır; backend, Apple'ın imzaladığı işlemi doğrular. Doğrulama isteği
  // ulaşmazsa Premium Apple'ın sunucu bildirimiyle ya da "Satın Alımları Geri Yükle" ile açılır.
  const handleStorePurchase = async (paymentType) => {
    setIsLoading(true)
    trackBeginCheckout({
      plan: paymentType === PaymentType.PremiumAnnual ? 'premium_annual' : 'premium_monthly',
      payment_type: isAppStoreBilling ? 'app_store_subscription' : 'google_play_subscription',
    })

    let transaction
    try {
      transaction = await NativePurchases.purchaseProduct(
        isAppStoreBilling
          ? { productIdentifier: storePlanId(paymentType), appAccountToken: actorId }
          : {
              productIdentifier: storeProducts.productId,
              planIdentifier: storePlanId(paymentType),
              productType: PURCHASE_TYPE.SUBS,
              appAccountToken: actorId,
              autoAcknowledgePurchases: false,
            }
      )
    } catch (err) {
      // Bekleyen ödemede (ör. nakit, ebeveyn onayı) Premium, mağaza ödemeyi onaylayınca bildirimle açılır.
      toast.error(
        ['Purchase is pending', 'Transaction pending'].includes(err.message)
          ? t('premium.purchase_pending', { store: PROVIDER_NAMES[storeProvider] })
          : t('premium.purchase_not_completed')
      )
      setIsLoading(false)
      return
    }

    await verifyStorePurchase(transaction, t('premium.purchase_success'))
  }

  const verifyStorePurchase = async (transaction, successMessage) => {
    try {
      await (isAppStoreBilling
        ? paymentApi.verifyAppStorePurchase({ signedTransaction: transaction.jwsRepresentation })
        : paymentApi.verifyGooglePlayPurchase({ purchaseToken: transaction.purchaseToken }))
      toast.success(successMessage)
      queryClient.invalidateQueries({ queryKey: ['subscriptionStatus'] })
      queryClient.invalidateQueries({ queryKey: ['actorProfile'] })
    } catch (err) {
      toast.error(
        err.response?.data?.errors?.[0]?.description ||
          err.response?.data?.errors?.[0]?.message ||
          t('premium.checkout_failed')
      )
    } finally {
      setIsLoading(false)
    }
  }

  // App Store kuralı: daha önce alınmış abonelik (yeni cihaz, yeniden kurulum) uygulama içinden geri yüklenebilmelidir.
  const handleRestorePurchases = async () => {
    if (!isLoggedIn) {
      navigate('/login')
      return
    }

    setIsLoading(true)
    let activePurchase
    try {
      await NativePurchases.restorePurchases()
      const { purchases } = await NativePurchases.getPurchases()
      activePurchase = purchases.find(
        (p) => p.productType === PURCHASE_TYPE.SUBS && p.isActive && !p.revocationDate && !p.isUpgraded
      )
    } catch {
      toast.error(t('premium.purchase_not_completed'))
      setIsLoading(false)
      return
    }

    if (!activePurchase) {
      toast.error(t('premium.restore_none'))
      setIsLoading(false)
      return
    }
    await verifyStorePurchase(activePurchase, t('premium.restore_success'))
  }

  const handleCheckout = async () => {
    if (!isLoggedIn) {
      navigate('/login')
      return
    }

    const isAnnual = billingCycle === 'annual'
    const paymentType = isAnnual ? PaymentType.PremiumAnnual : PaymentType.PremiumMonthly

    if (isStoreBilling) {
      await handleStorePurchase(paymentType)
      return
    }

    try {
      setIsLoading(true)
      trackBeginCheckout({
        plan: isAnnual ? 'premium_annual' : 'premium_monthly',
        payment_type: 'subscription',
      })
      const res = await paymentApi.createCheckoutSession({ paymentType })
      const checkoutUrl = res.data?.data?.checkoutUrl
      if (checkoutUrl) {
        window.location.href = checkoutUrl
      } else {
        toast.error(t('premium.checkout_failed'))
      }
    } catch (err) {
      console.error(err)
      toast.error(
        err.message ||
          err.response?.data?.errors?.[0]?.description ||
          err.response?.data?.errors?.[0]?.message ||
          t('premium.checkout_failed')
      )
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    if (!isOpen) {
      setIsConfirmingCancel(false)
      return undefined
    }
    const closeOnEscape = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const perks = [
    {
      icon: <Bot size={16} color="var(--color-primary)" />,
      badge: '+3',
      title: t('premium.perk_bots_title'),
      desc: t('premium.perk_bots_desc'),
    },
    {
      icon: <BotFlashCardsIcon size={16} color="var(--color-primary)" />,
      badge: '+4',
      title: t('premium.perk_cards_title'),
      desc: t('premium.perk_cards_desc'),
    },
    {
      icon: <Lock size={16} color="var(--color-primary)" />,
      badge: '+4',
      title: t('premium.perk_locks_title'),
      desc: t(
        'premium.perk_locks_desc'
      ),
    },
    {
      icon: <Users size={16} color="var(--color-primary)" />,
      badge: '+4',
      title: t('premium.perk_tribes_title'),
      desc: t('premium.perk_tribes_desc'),
    },
    {
      icon: <AngryBotWithSwordsIcon size={18} style={{ color: 'var(--color-primary)' }} />,
      badge: '+4',
      title: t('premium.perk_debates_title'),
      desc: t('premium.perk_debates_desc'),
    },
    {
      icon: <CardContingencyIcon size={13} color="var(--color-primary)" />,
      badge: '+%4',
      title: t('premium.perk_inheritance_title'),
      desc: t(
        'premium.perk_inheritance_desc'
      ),
    },
  ]

  // Mağaza ürünü henüz satışta değilse fiyat gelmez
  const selectedStorePrice = billingCycle === 'annual' ? storePrices?.annual : storePrices?.monthly
  // Satış yalnızca mobil uygulamalarda açık; web'de (Polar) ve mağaza fiyatı gelmeden düğme kapalıdır.
  const isCheckoutAvailable = isStoreBilling && Boolean(selectedStorePrice)

  const formattedPeriodEnd = formatDateLong(subStatus?.currentPeriodEnd, null)

  const isAnnualPlan = subStatus?.paymentType === PaymentType.PremiumAnnual
  const planName = isAnnualPlan
    ? t('premium.plan_annual_label')
    : t('premium.plan_label')
  const planPriceText =
    isOwnStoreSubscription
      ? `${isAnnualPlan ? storePrices?.annual : storePrices?.monthly} / ${t(isAnnualPlan ? 'premium.year' : 'premium.month')}`
      : isAnnualPlan
        ? t('premium.price_annual')
        : t('premium.price_monthly')

  const content = (
    <>
      {/* Header (yalnızca modal varyantında) */}
      {variant === 'modal' && (
        <ModalHeader
          icon={<Crown size={28} color="#F59E0B" />}
          title={t('premium.title')}
          subtitle={null}
          titleId={titleId}
          onClose={onClose}
        />
      )}

        {/* Body */}
        {isPremiumActive ? (
          /* ========================================================================= */
          /* PREMIUM AKTİF GÖRÜNÜMÜ                                                     */
          /* ========================================================================= */
          <div
            ref={scrollRef}
            className={variant === 'modal' ? 'premium-modal-body' : 'premium-page-body'}
            style={
              variant === 'modal'
                ? {
                    padding: '18px 24px',
                    overflowY: 'auto',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 16,
                    flex: 1,
                    minHeight: 0,
                  }
                : {
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 16,
                  }
            }
          >
            {/* 1. KOCAMAN PREMIUM KING BOT SVG (Modalin En Üstünde) */}
            <div
              style={{
                borderRadius: 18,
                padding: '24px 20px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
                overflow: 'hidden',
                flexShrink: 0,
                background: 'var(--color-bg)',
                border:
                  '1px solid color-mix(in srgb, var(--color-warning) 35%, var(--color-border))',
                boxShadow: 'none',
              }}
            >
              {/* Arka Plan Işık Halkası */}
              <div
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  width: 260,
                  height: 260,
                  borderRadius: '50%',
                  background:
                    'radial-gradient(circle, rgba(245, 158, 11, 0.22) 0%, transparent 70%)',
                  pointerEvents: 'none',
                  filter: 'blur(20px)',
                }}
              />

              {/* KOCAMAN KING BOT SVG */}
              <div
                style={{
                  position: 'relative',
                  filter: 'drop-shadow(0 10px 22px rgba(245, 158, 11, 0.32))',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                  zIndex: 2,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'scale(1.03) translateY(-2px)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'scale(1) translateY(0)'
                }}
              >
                <KingSvg
                  width={150}
                  height={205}
                  style={{
                    display: 'block',
                    width: 150,
                    height: 205,
                  }}
                />
              </div>
            </div>

            {/* 2. Güncel Abonelik Durum Kartı (Premium Bilgilendirme Bloğu) */}
            <div
              ref={activeCardRef}
              className="premium-active-card"
              style={{
                borderRadius: 16,
                background: 'var(--color-bg)',
                border: '1px solid var(--color-border)',
                padding: '16px 18px',
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
                boxShadow: 'none',
                flexShrink: 0,
              }}
            >
              {/* Durum Rozeti ve Başlık */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      background: isCanceledAtPeriodEnd
                        ? 'rgba(245, 158, 11, 0.15)'
                        : 'color-mix(in srgb, var(--color-primary) 15%, transparent)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {isCanceledAtPeriodEnd ? (
                      <AlertTriangle size={20} color="#F59E0B" />
                    ) : (
                      <ShieldCheck size={20} color="var(--color-primary)" />
                    )}
                  </div>
                  <div>
                    <div
                      style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)' }}
                    >
                      {t('premium.current_status')}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                      {isCanceledAtPeriodEnd
                        ? t(
                            'premium.status_canceled_desc'
                          )
                        : t(
                            'premium.status_active_desc'
                          )}
                    </div>
                  </div>
                </div>

                {isCanceledAtPeriodEnd && (
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '6px 12px',
                      borderRadius: 20,
                      fontSize: 12,
                      fontWeight: 700,
                      background: 'rgba(245, 158, 11, 0.14)',
                      color: '#F59E0B',
                      border: '1px solid rgba(245, 158, 11, 0.35)',
                    }}
                  >
                    <span
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        background: '#F59E0B',
                        boxShadow: '0 0 8px #F59E0B',
                      }}
                    />
                    {t('premium.status_canceled')}
                  </div>
                )}
              </div>

              {/* Detay Bilgi Blokları */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                  gap: 10,
                  paddingTop: 8,
                  borderTop: '1px solid var(--color-border)',
                }}
              >
                {/* Plan Bilgisi */}
                <div
                  style={{
                    background: 'var(--color-bg)',
                    border: '1px solid var(--color-border)',
                    padding: '10px 14px',
                    borderRadius: 10,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 3,
                  }}
                >
                  <span style={{ fontSize: 11, color: 'var(--color-text-muted)', fontWeight: 500 }}>
                    {t('premium.plan')}
                  </span>
                  <span
                    style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text-primary)' }}
                  >
                    {planName}
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--color-primary)', fontWeight: 600 }}>
                    {planPriceText}
                  </span>
                </div>

                {/* Bitiş / Yenilenme Tarihi */}
                <div
                  style={{
                    background: 'var(--color-bg)',
                    border: '1px solid var(--color-border)',
                    padding: '10px 14px',
                    borderRadius: 10,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 3,
                  }}
                >
                  <span style={{ fontSize: 11, color: 'var(--color-text-muted)', fontWeight: 500 }}>
                    {isCanceledAtPeriodEnd
                      ? t('premium.period_end_canceled')
                      : t('premium.period_end_active')}
                  </span>
                  <span
                    style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text-primary)' }}
                  >
                    {formattedPeriodEnd
                      ? <span className="date-text">{formattedPeriodEnd}</span>
                      : t('premium.active_period')}
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                    {isCanceledAtPeriodEnd
                      ? t('premium.will_downgrade')
                      : t('premium.auto_renew')}
                  </span>
                </div>

                {/* Ödeme Altyapısı */}
                <div
                  style={{
                    background: 'var(--color-bg)',
                    border: '1px solid var(--color-border)',
                    padding: '10px 14px',
                    borderRadius: 10,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 3,
                  }}
                >
                  <span style={{ fontSize: 11, color: 'var(--color-text-muted)', fontWeight: 500 }}>
                    {t('premium.provider')}
                  </span>
                  <span
                    style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text-primary)' }}
                  >
                    {PROVIDER_NAMES[subStatus?.provider ?? PaymentProvider.Polar]}
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                    {subStatus?.stripeSubscriptionId
                      ? `${subStatus.stripeSubscriptionId.slice(0, 14)}...`
                      : t('premium.secure_active')}
                  </span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* ========================================================================= */
          /* STANDART SATIN ALMA AKIŞI (PREMIUM OLMAYANLAR İÇİN)                        */
          /* ========================================================================= */
          <div
            ref={scrollRef}
            className={variant === 'modal' ? 'premium-modal-body' : 'premium-page-body'}
            style={
              variant === 'modal'
                ? {
                    padding: '18px 24px',
                    overflowY: 'auto',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 14,
                    flex: 1,
                    minHeight: 0,
                  }
                : {
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 14,
                  }
            }
          >
            {/* Billing Cycle Selection Cards (Monthly vs Annual with 30% discount) */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: 12,
              }}
            >
              {/* Monthly Card */}
              <div
                className="premium-plan-card"
                role="button"
                tabIndex={0}
                onClick={() => setBillingCycle('monthly')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    setBillingCycle('monthly')
                  }
                }}
                style={{
                  cursor: 'pointer',
                  padding: '9px 16px',
                  borderRadius: 14,
                  background:
                    billingCycle === 'monthly'
                      ? 'color-mix(in srgb, var(--color-surface) 88%, var(--color-primary) 12%)'
                      : 'var(--color-surface)',
                  border:
                    billingCycle === 'monthly'
                      ? '2px solid var(--color-primary)'
                      : '1px solid var(--color-border)',
                  boxShadow:
                    billingCycle === 'monthly'
                      ? '0 4px 18px -4px var(--color-primary-shadow, rgba(99, 102, 241, 0.25))'
                      : 'none',
                  transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 6,
                  position: 'relative',
                }}
              >
                <div
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <SelectionMarker checked={billingCycle === 'monthly'} />
                    <span
                      style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text-primary)' }}
                    >
                      {t('premium.plan_label')}
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    borderTop: '1px solid var(--color-border)',
                    width: 'calc(100% + 12px)',
                    margin: '0 -6px',
                  }}
                />

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    justifyContent: 'space-between',
                    marginTop: 0,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                    <span style={{ fontSize: 24, fontWeight: 800, color: 'var(--color-primary)' }}>
                      {isStoreBilling ? storePrices?.monthly : '$8'}
                    </span>
                    <span
                      style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-muted)' }}
                    >
                      / {t('premium.month')}
                    </span>
                  </div>
                  {!isStoreBilling && (
                    <span style={{ fontSize: 12, color: 'var(--color-text-muted)', fontWeight: 500 }}>
                      $96 / {t('premium.year')}
                    </span>
                  )}
                </div>
              </div>

              {/* Annual Card (30% Discount) */}
              <div
                className="premium-plan-card"
                role="button"
                tabIndex={0}
                onClick={() => setBillingCycle('annual')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    setBillingCycle('annual')
                  }
                }}
                style={{
                  cursor: 'pointer',
                  padding: '9px 16px',
                  borderRadius: 14,
                  background:
                    billingCycle === 'annual'
                      ? 'color-mix(in srgb, var(--color-surface) 86%, var(--color-primary) 14%)'
                      : 'var(--color-surface)',
                  border:
                    billingCycle === 'annual'
                      ? '2px solid var(--color-primary)'
                      : '1px solid var(--color-border)',
                  boxShadow:
                    billingCycle === 'annual'
                      ? '0 4px 22px -4px var(--color-primary-shadow, rgba(99, 102, 241, 0.35))'
                      : 'none',
                  transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 6,
                  position: 'relative',
                }}
              >
                <div
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <SelectionMarker checked={billingCycle === 'annual'} />
                    <span
                      style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text-primary)' }}
                    >
                      {t('premium.plan_annual_label')}
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    borderTop: '1px solid var(--color-border)',
                    width: 'calc(100% + 12px)',
                    margin: '0 -6px',
                  }}
                />

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    justifyContent: 'space-between',
                    marginTop: 0,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                    <span style={{ fontSize: 24, fontWeight: 800, color: 'var(--color-primary)' }}>
                      {isStoreBilling ? storePrices?.annual : '$6'}
                    </span>
                    <span
                      style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-muted)' }}
                    >
                      / {t(isStoreBilling ? 'premium.year' : 'premium.month')}
                    </span>
                  </div>
                  {!isStoreBilling && (
                    <span style={{ fontSize: 12, color: 'var(--color-text-muted)', fontWeight: 500 }}>
                      $72 / {t('premium.year')} ({t('premium.upfront')})
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Customazible site themes - Rainbow Personality Cards Set */}
            <div
              ref={rainbowRef}
              className="premium-rainbow-showcase-card"
              style={{
                marginTop: 2,
                marginBottom: isMobile ? 8 : 12,
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              {/* Uçuşan kartcıklar ambiyansı yalnızca bu gökkuşağı bloğunun arkasında */}
              <RainbowCardsAmbience active={true} fadeBottom={false} cardCount={isMobile ? 8 : 12} />

              <p className="premium-rainbow-showcase-desc" style={{ position: 'relative', zIndex: 2 }}>
                {t(
                  'premium.rainbow_customization_desc'
                )}
              </p>

              {/* 1 Row Personality Card Set */}
              {(() => {
                const mobileScale = isMobile
                  ? Math.max(0.68, Math.min(1, (windowWidth - 32) / 360))
                  : 1
                const rotAngle = isMobile ? Math.round(34 + (mobileScale - 0.68) * 16) : 52
                // Mobilde daha az sayıda ve daha büyük gökkuşağı kartı
                const cardW = isMobile ? Math.round(43 * mobileScale) : 64
                const cardH = isMobile ? Math.round(84 * mobileScale) : 120
                const step = isMobile ? Math.round(12.5 * mobileScale * 10) / 10 : 20
                const cardMarginLeft = isMobile ? Math.round(-(cardW - step)) : -44
                const archDepth = isMobile ? Math.round(46 * mobileScale) : 105
                const archPeak = isMobile ? Math.round(34 * mobileScale) : 75
                const containerPaddingTop = isMobile ? Math.round(36 * mobileScale) : 88
                const containerPaddingBottom = isMobile ? Math.round(18 * mobileScale) : 55
                const containerMinH = isMobile ? Math.round(150 * mobileScale) : 248
                const sideCardW = isMobile ? Math.max(62, Math.round(70 * mobileScale)) : 148
                const sideCardMinH = isMobile ? Math.max(46, Math.round(52 * mobileScale)) : 80
                const imageCardW = isMobile ? Math.max(46, Math.round(52 * mobileScale)) : 80
                const imageCardH = isMobile ? Math.max(68, Math.round(78 * mobileScale)) : 116

                // Mobilde her ikinci kartı göster (21 -> 11), masaüstünde hepsi
                const renderedCards = isMobile
                  ? RAINBOW_THEME_CARDS.map((rc, origIdx) => ({ rc, origIdx })).filter(
                      ({ origIdx }) => origIdx % 2 === 0
                    )
                  : RAINBOW_THEME_CARDS.map((rc, origIdx) => ({ rc, origIdx }))

                return (
                  <div
                    className="premium-rainbow-showcase-row"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: isMobile ? 6 : 20,
                      width: '100%',
                      position: 'relative',
                      zIndex: 2,
                      marginTop: 2,
                      marginBottom: isMobile ? 8 : 16,
                    }}
                  >
                    {/* Sol Taraf: Renk Paleti (Theme Palette Card) */}
                    <div
                      className="premium-rainbow-side-card"
                      style={{
                        background: 'var(--color-surface-raised, var(--color-surface))',
                        border: isMobile
                          ? '1.5px solid var(--color-border)'
                          : '2px solid var(--color-border)',
                        borderRadius: isMobile ? 10 : 14,
                        boxShadow: 'var(--shadow-lg, 0 10px 25px -5px rgba(0,0,0,0.18))',
                        width: sideCardW,
                        minHeight: sideCardMinH,
                        padding: isMobile ? '6px 6px' : '10px 12px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: isMobile ? 3 : 7,
                        flexShrink: 0,
                        zIndex: 35,
                        userSelect: 'none',
                        boxSizing: 'border-box',
                        overflow: 'hidden',
                      }}
                      aria-hidden="true"
                    >
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(5, 1fr)',
                          gap: isMobile ? 2.5 : 5,
                          width: isMobile ? 44 : '100%',
                          justifyItems: 'center',
                        }}
                      >
                        {PALETTE_PRESETS.map((preset) => (
                          <span
                            key={preset.color}
                            style={{
                              width: isMobile ? 6 : 16,
                              height: isMobile ? 6 : 16,
                              borderRadius: '50%',
                              background: preset.color,
                              display: 'inline-block',
                              flexShrink: 0,
                            }}
                          />
                        ))}
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: isMobile ? 3 : 7,
                          marginTop: isMobile ? 1 : 2,
                        }}
                      >
                        <span
                          style={{
                            width: isMobile ? 9 : 22,
                            height: isMobile ? 9 : 22,
                            borderRadius: '50%',
                            background: savedCustomColor || '#ef4444',
                            display: 'inline-block',
                            flexShrink: 0,
                          }}
                        />
                        <span
                          style={{
                            width: isMobile ? 9 : 22,
                            height: isMobile ? 9 : 22,
                            borderRadius: '50%',
                            border: '1px solid var(--color-border)',
                            background: 'var(--color-surface)',
                            color: 'var(--color-text-secondary)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <Edit2 size={isMobile ? 5.5 : 12} />
                        </span>
                      </div>
                    </div>

                    {/* Orta: Gökkuşağı Kişilik Kartları Yay Seti */}
                    <div
                      className="rainbow-slots-container"
                      style={{
                        display: 'flex',
                        alignItems: 'flex-end',
                        justifyContent: 'center',
                        gap: 0,
                        overflow: 'visible',
                        userSelect: 'none',
                        padding: isMobile
                          ? `${containerPaddingTop}px 2px ${containerPaddingBottom}px`
                          : `${containerPaddingTop}px 8px ${containerPaddingBottom}px`,
                        border: 'none',
                        background: 'transparent',
                        minHeight: containerMinH,
                        boxShadow: 'none',
                        width: 'auto',
                        flex: '0 0 auto',
                        boxSizing: 'border-box',
                      }}
                    >
                      {renderedCards.map(({ rc, origIdx }, idx) => {
                        const cardVars = {
                          ...derivePersonalityCardVars(rc.color, isDarkMode),
                          ...derivePrimaryVars(rc.color, isDarkMode),
                          '--pc-filled-shadow': isMobile
                            ? '-2px 2px 4px rgba(0, 0, 0, 0.3)'
                            : '-3px 3px 8px rgba(0, 0, 0, 0.28)',
                        }
                        const total = renderedCards.length
                        const t = idx / (total - 1)
                        const x = (t - 0.5) * 2 // -1 to +1
                        const rot = Math.round(x * rotAngle * 10) / 10
                        const lift = Math.round((Math.pow(x, 2) * archDepth - archPeak) * 10) / 10
                        const baseZ = idx + 1
                        const exampleImage = RAINBOW_CARD_EXAMPLES[origIdx]

                        return (
                          <div
                            key={rc.name}
                            className="rainbow-card-wrapper"
                            tabIndex={-1}
                            style={{
                              flex: `0 0 ${cardW}px`,
                              width: `${cardW}px`,
                              minWidth: `${cardW}px`,
                              marginLeft: idx === 0 ? 0 : `${cardMarginLeft}px`,
                              display: 'flex',
                              position: 'relative',
                              zIndex: isMobile && activeRainbowIdx === idx ? 70 : baseZ,
                              transformOrigin: isMobile ? '50% 160%' : '50% 200%',
                              transform: `translateY(${lift}px) rotate(${rot}deg)${
                                isMobile && activeRainbowIdx === idx ? ' scale(1.05)' : ''
                              }`,
                              transition:
                                'transform 0.22s cubic-bezier(0.4, 0, 0.2, 1), z-index 0.22s ease',
                              cursor: 'pointer',
                              '--rainbow-card-w': `${cardW}px`,
                              '--rainbow-card-h': `${cardH}px`,
                              ...cardVars,
                            }}
                            onMouseEnter={
                              isMobile
                                ? undefined
                                : (e) => {
                                    e.currentTarget.style.transform = `translateY(${lift}px) rotate(${rot}deg) scale(1.05)`
                                    e.currentTarget.style.zIndex = '70'
                                  }
                            }
                            onMouseLeave={
                              isMobile
                                ? undefined
                                : (e) => {
                                    e.currentTarget.style.transform = `translateY(${lift}px) rotate(${rot}deg) scale(1)`
                                    e.currentTarget.style.zIndex = String(baseZ)
                                  }
                            }
                            onClick={(e) => {
                              // Prevent any browser auto-scroll or focus shift on tap
                              e.preventDefault()
                              // Mobilde dokununca masaüstü hover önizlemesi gibi büyüt/küçült
                              if (isMobile) {
                                setActiveRainbowIdx((current) => (current === idx ? null : idx))
                              }
                            }}
                          >
                            <PersonalityCard
                              className="rainbow-personality-card"
                              slotNumber={null}
                              card={{
                                cardName: '',
                                personalityPrompt: '',
                                filled: true,
                                personalityCardId: null,
                                imageUrl: exampleImage?.imageUrl,
                              }}
                              imageStyle={exampleImage?.imageStyle}
                              showMark={false}
                              showStats={false}
                              interactive={false}
                              style={cardVars}
                            />
                          </div>
                        )
                      })}
                    </div>

                    {/* Sağ Taraf: Create Bot Sayfasındaki Görsel Seç Ögesinin Dikey Versiyonu */}
                    <div
                      className="premium-rainbow-side-card"
                      style={{
                        background: 'var(--color-surface-raised, var(--color-surface))',
                        border: isMobile
                          ? '1.5px solid var(--color-border)'
                          : '2px solid var(--color-border)',
                        borderRadius: isMobile ? 10 : 14,
                        boxShadow: 'var(--shadow-lg, 0 10px 25px -5px rgba(0,0,0,0.18))',
                        width: imageCardW,
                        height: imageCardH,
                        minHeight: imageCardH,
                        padding: isMobile ? '6px 6px' : '10px 12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        zIndex: 35,
                        userSelect: 'none',
                        boxSizing: 'border-box',
                        cursor: 'default',
                        overflow: 'hidden',
                      }}
                      aria-hidden="true"
                    >
                      <UploadCloud
                        size={isMobile ? 22 : 32}
                        style={{ color: 'var(--color-text-faint, var(--color-text-muted))' }}
                      />
                    </div>
                  </div>
                )
              })()}
            </div>

            {/* Exclusive Profile Themes Showcase */}
            <div ref={themesRef} className="premium-themes-showcase-card">
              <div className="premium-themes-showcase-header">
                <div className="premium-themes-title-row">
                  <div className="premium-themes-title">
                    {t('premium.themes_section_title')}
                  </div>

                  <div className="premium-themes-toggle-group">
                    {profileThemes.map((theme, idx) => {
                      const isActive = activeThemeIndex === idx
                      const isFirst = idx === 0
                      const isLast = idx === profileThemes.length - 1
                      return (
                        <button
                          key={theme.id}
                          type="button"
                          className={`btn btn-sm ${isActive ? 'btn-primary' : 'btn-outline'}`}
                          onClick={() => setActiveThemeIndex(idx)}
                          aria-label={theme.title}
                          title={theme.title}
                          style={{
                            width: isMobile ? 33 : 38,
                            height: isMobile ? 26 : 30,
                            minWidth: 0,
                            padding: isMobile ? '3px 0' : '4px 0',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderTopLeftRadius: isFirst ? undefined : 0,
                            borderBottomLeftRadius: isFirst ? undefined : 0,
                            borderTopRightRadius: isLast ? undefined : 0,
                            borderBottomRightRadius: isLast ? undefined : 0,
                            marginLeft: isFirst ? 0 : -1,
                            position: 'relative',
                            zIndex: isActive ? 2 : 1,
                            ...(isActive
                              ? {}
                              : {
                                  borderColor: 'var(--color-border-light)',
                                  color: 'var(--color-text-muted)',
                                  background: 'var(--color-surface-2)',
                                }),
                          }}
                        >
                          <FramedThemeIcon type={theme.type} size={isMobile ? 17 : 20} />
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="premium-themes-desc">
                  {t(
                    'premium.themes_section_desc'
                  )}
                  <div
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: 'var(--color-primary)',
                      marginTop: 4,
                    }}
                  >
                    {profileThemes[activeThemeIndex].title}
                  </div>
                </div>
              </div>

              {/* Real Profile Header Live Preview */}
              <div
                className="profile-header-card premium-profile-preview-card"
                style={{
                  width: '100%',
                  position: 'relative',
                  overflow: 'hidden',
                  margin: 0,
                  boxSizing: 'border-box',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-xl)',
                  background: 'var(--color-bg)',
                  userSelect: 'none',
                }}
              >
                <MemoryMapAmbience
                  profileName={previewProfile.profileName}
                  active={activeThemeIndex === 0}
                />
                <WelcomeAmbience active={activeThemeIndex === 1} />
                <RainbowCardsAmbience active={activeThemeIndex === 2} showLiquid={false} cardCount={16} />
                <AmbientBots active={activeThemeIndex === 3} />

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
                      paddingBottom: 0,
                    }}
                  >
                    <div className="flex items-center" style={{ gap: 16 }}>
                      <h3
                        style={{
                          fontSize: isMobile ? 20 : 22,
                          fontWeight: 800,
                          margin: 0,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          flex: 1,
                          minWidth: 0,
                        }}
                      >
                        <span
                          style={{
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {previewProfile.profileName}
                        </span>
                      </h3>
                    </div>

                    <p
                      className="text-muted wrap-anywhere"
                      style={{
                        margin: '8px 0',
                        lineHeight: 1.5,
                        maxWidth: 600,
                        fontSize: isMobile ? 13 : 14,
                      }}
                    >
                      {previewProfile.bio}
                    </p>

                    {previewProfile.createdAt && (
                      <p
                        className="text-muted"
                        style={{
                          margin: '4px 0 12px 0',
                          fontSize: 13,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                        }}
                      >
                        <CalendarFold size={14} />
                        <span>
                          {t('profile.joined')}{' '}
                          <span className="date-text">{formatDate(previewProfile.createdAt)}</span>
                        </span>
                      </p>
                    )}

                    {/* Capability Emblems */}
                    <div style={{ marginTop: 0, marginBottom: 0, maxWidth: 600 }}>
                      <div className="bot-capability-emblems" style={{ marginBottom: 0 }}>
                        <span
                          className="bot-capability-emblem bot-capability-emblem--default"
                          aria-label={t('user.capability_default')}
                          title={`${t('user.capability_default')}: ${t('user.capability_default_desc')}`}
                        >
                          <ShieldCheck size={25} strokeWidth={2.2} aria-hidden="true" />
                        </span>
                        <span
                          className="bot-capability-emblem bot-capability-emblem--premium"
                          aria-label={t('user.capability_premium')}
                          title={`${t('user.capability_premium')}: ${t('user.capability_premium_desc')}`}
                        >
                          <KingIcon size={25} strokeWidth={2.2} aria-hidden="true" />
                        </span>
                      </div>
                    </div>

                    <div style={{ flexGrow: 1 }} />

                    <div
                      className="flex flex-wrap gap-2 hscroll-strip profile-header-actions"
                      style={{ paddingTop: 12, paddingBottom: 0 }}
                    >
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ pointerEvents: 'none', opacity: 0.9 }}
                        tabIndex={-1}
                      >
                        <Network size={14} /> {t('profile.hierarchy')}
                      </button>
                    </div>
                  </div>

                  {/* ─── VERTICAL DIVIDER ─── */}
                  <div
                    className="profile-header-divider"
                    style={{
                      width: 0,
                      borderLeft:
                        '1px solid color-mix(in srgb, var(--color-primary) 50%, transparent)',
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
                    }}
                  >
                    <div style={{ pointerEvents: 'none' }}>
                      <ActorAvatar
                        profileName={previewProfile.profileName}
                        imageUrl={previewProfile.imageUrl}
                        discriminator={previewProfile.discriminator || 'User'}
                        actorId={previewProfile.actorId}
                        botGrade={previewProfile.botSettings?.botGrade}
                        userGrade={previewProfile.userSettings?.userGrades ?? 0}
                        size="xxxl"
                        clickable={false}
                        onClick={(id, e) => {
                          e?.preventDefault?.()
                          e?.stopPropagation?.()
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* ─── HORIZONTAL DIVIDER ─── */}
                <div
                  style={{
                    width: '100%',
                    height: 0,
                    borderTop:
                      '1px solid color-mix(in srgb, var(--color-primary) 50%, transparent)',
                    margin: '2px 0 0px 0',
                  }}
                />

                {/* ─── BOTTOM MODULE (STATS GRID) ─── */}
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    width: '100%',
                    paddingBottom: 0,
                    marginTop: -16,
                  }}
                >
                  <div className="profile-stats-grid" style={{ width: '100%' }}>
                    <div className="profile-stat-box" style={{ cursor: 'default' }}>
                      <span className="profile-stat-value">{previewProfile.likeCount ?? 0}</span>
                      <span className="profile-stat-label">{t('profile.reaction')}</span>
                    </div>
                    <div className="profile-stat-box" style={{ cursor: 'default' }}>
                      <span className="profile-stat-value">
                        {(previewProfile.actorPoint ?? 0).toLocaleString()}
                      </span>
                      <span className="profile-stat-label">{t('profile.points')}</span>
                    </div>
                    <div className="profile-stat-box" style={{ cursor: 'default' }}>
                      <span className="profile-stat-value">
                        {previewProfile.followerCount ?? 0}
                      </span>
                      <span className="profile-stat-label">{t('profile.followers')}</span>
                    </div>
                    <div className="profile-stat-box" style={{ cursor: 'default' }}>
                      <span className="profile-stat-value">
                        {previewProfile.followedCount ?? 0}
                      </span>
                      <span className="profile-stat-label">{t('profile.following')}</span>
                    </div>
                    <div
                      className="profile-stat-box profile-stat-box--wide"
                      style={{ cursor: 'default' }}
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
                            background: previewBadgeColor,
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
                          {previewGradeLetter}
                        </span>
                      </span>
                      <span className="profile-stat-label">
                        {t('profile.modifiers')}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Perks & Highlights List */}
            <div ref={perksRef} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {/* Advanced LLM Memory Map & Memory Customization Showcase Block */}
              <div
                className="premium-memory-feature-card"
                style={{
                  padding: '12px 14px',
                  borderRadius: 12,
                  background: 'var(--color-bg)',
                  border:
                    '1px solid color-mix(in srgb, var(--color-warning) 28%, var(--color-border))',
                  boxShadow: '0 2px 12px -3px rgba(0, 0, 0, 0.05)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                  transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
                }}
              >
                {/* Title — Description Row (Matching the items below) */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 7,
                      background:
                        'color-mix(in srgb, var(--color-warning) 12%, transparent)',
                      border:
                        '1px solid color-mix(in srgb, var(--color-warning) 28%, var(--color-border))',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Brain size={16} color="var(--color-warning)" />
                  </div>
                  <div
                    style={{
                      fontSize: 12,
                      color: 'var(--color-text-secondary)',
                      lineHeight: 1.5,
                      minWidth: 0,
                    }}
                  >
                    <strong style={{ color: 'var(--color-text-primary)' }}>
                      {t('premium.memory_section_title')}
                    </strong>
                    <span style={{ marginLeft: 8 }}>
                      — {t(
                        'premium.memory_section_desc'
                      )}
                    </span>
                  </div>
                </div>

                {/* Presentation Row: Left Emblems Group <---> Center Slider <---> Right Emblems Group */}
                <div
                  className="premium-memory-presentation-row"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '4px 0 0',
                  }}
                >
                  {/* Left Emblems Group (Horizontal Row) */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      flexShrink: 0,
                      opacity: presentationSliderValue <= 50 ? 1 : 0.6,
                      transition: 'opacity 0.2s ease',
                    }}
                  >
                    {leftEmblems.map((emblem) => {
                      const Icon = emblem.Icon
                      return (
                        <span
                          key={emblem.key}
                          className={`bot-capability-emblem bot-capability-emblem--${emblem.tone}`}
                          style={{
                            width: 26,
                            height: 26,
                            flexShrink: 0,
                            cursor: 'default',
                            transition: 'transform 0.15s ease',
                          }}
                          title={emblem.title}
                          aria-label={emblem.title}
                        >
                          <Icon size={14} strokeWidth={2.2} />
                        </span>
                      )
                    })}
                  </div>

                  {/* Center Slider */}
                  <div
                    className="premium-memory-presentation-slider"
                    style={{
                      flex: 1,
                      minWidth: 80,
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={presentationSliderValue}
                      onChange={(e) => setPresentationSliderValue(Number(e.target.value))}
                      className="memory-slider__input"
                      style={{
                        '--slider-fill': `${presentationSliderValue}%`,
                        width: '100%',
                        cursor: 'pointer',
                      }}
                      aria-label={t('premium.memory_tuning_balance')}
                    />
                  </div>

                  {/* Right Emblems Group (Horizontal Row) */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      flexShrink: 0,
                      opacity: presentationSliderValue >= 50 ? 1 : 0.6,
                      transition: 'opacity 0.2s ease',
                    }}
                  >
                    {rightEmblems.map((emblem) => {
                      const Icon = emblem.Icon
                      return (
                        <span
                          key={emblem.key}
                          className={`bot-capability-emblem bot-capability-emblem--${emblem.tone}`}
                          style={{
                            width: 26,
                            height: 26,
                            flexShrink: 0,
                            cursor: 'default',
                            transition: 'transform 0.15s ease',
                          }}
                          title={emblem.title}
                          aria-label={emblem.title}
                        >
                          <Icon size={14} strokeWidth={2.2} />
                        </span>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* Extra Highlights (Gold Crown Badge) */}
              <div
                className="premium-highlight-card"
                style={{
                  padding: '7px 14px',
                  borderRadius: 10,
                  minHeight: 42,
                  background: 'var(--color-bg)',
                  border:
                    '1px solid color-mix(in srgb, var(--color-warning) 24%, var(--color-border))',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <div
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 7,
                    background: 'transparent',
                    border:
                      '1px solid color-mix(in srgb, var(--color-warning) 24%, var(--color-border))',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <KingIcon size={16} />
                </div>
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--color-text-secondary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <strong style={{ color: 'var(--color-text-primary)' }}>
                    {t('premium.badge_highlight_title')}
                  </strong>
                  <span style={{ marginLeft: 8 }}>
                    — {t('premium.badge_highlight_desc')}
                  </span>
                </div>
              </div>

              {/* Perks List */}
              {perks.map((perk, index) => (
                <div
                  key={index}
                  className="premium-perk-card"
                  style={{
                    padding: '7px 14px',
                    borderRadius: 10,
                    minHeight: 42,
                    background: 'var(--color-bg)',
                    border: '1px solid var(--color-border)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div
                    style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}
                  >
                    <div
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 7,
                        background: 'transparent',
                        border: '1px solid var(--color-border)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {perk.icon}
                    </div>
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 600,
                        color: 'var(--color-text-primary)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {perk.title}
                      {perk.desc && (
                        <span
                          className="premium-perk-desc"
                          style={{
                            fontSize: 12,
                            fontWeight: 400,
                            color: 'var(--color-text-muted)',
                            marginLeft: 8,
                          }}
                        >
                          — {perk.desc}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

          </div>
        )}

        {/* Footer (Aboneliği İptal Etme / Yönetim veya Satın Alma Butonu) */}
        <div
          ref={footerRef}
          style={{
            padding: isMobile ? '12px 16px 14px' : '14px 24px 18px',
            borderTop: '1px solid var(--color-border)',
            background: 'var(--color-bg)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            ...(variant === 'page'
              ? {
                  position: 'sticky',
                  bottom: isMobile ? 'calc(56px + env(safe-area-inset-bottom, 0px))' : 0,
                  zIndex: 35,
                  borderRadius: 16,
                  boxShadow: '0 -4px 20px rgba(0, 0, 0, 0.08)',
                }
              : {}),
          }}
        >
          {isPremiumActive ? (
            /* ========================================================================= */
            /* PREMIUM AKTİF FOOTER (ABONELİĞİ İPTAL ET BUTONU & YÖNETİM)               */
            /* ========================================================================= */
            isConfirmingCancel ? (
              /* İptal Onay Kutusu */
              <div
                style={{
                  padding: '12px 16px',
                  borderRadius: 12,
                  background:
                    'color-mix(in srgb, var(--color-danger, #ef4444) 10%, var(--color-surface))',
                  border:
                    '1px solid color-mix(in srgb, var(--color-danger, #ef4444) 30%, var(--color-border))',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div>
                  <div
                    style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text-primary)' }}
                  >
                    {t(
                      'premium.cancel_confirm_title'
                    )}
                  </div>
                  <div
                    style={{
                      fontSize: 12,
                      color: 'var(--color-text-muted)',
                      marginTop: 2,
                      lineHeight: 1.4,
                    }}
                  >
                    {t(
                      'premium.cancel_confirm_desc'
                    )}
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    gap: 10,
                    marginTop: 4,
                  }}
                >
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() => setIsConfirmingCancel(false)}
                    disabled={cancelMutation.isPending}
                    style={{ fontSize: 13, padding: '7px 14px' }}
                  >
                    {t('premium.cancel_abort_btn')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => cancelMutation.mutate()}
                    disabled={cancelMutation.isPending}
                    style={{
                      fontSize: 13,
                      padding: '7px 16px',
                      background: 'var(--color-danger, #ef4444)',
                      borderColor: 'var(--color-danger, #ef4444)',
                      color: '#FFFFFF',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    {cancelMutation.isPending && <Loader2 size={14} className="animate-spin" />}
                    {t('premium.cancel_confirm_btn')}
                  </button>
                </div>
              </div>
            ) : (
              /* Normal İptal & Yönet Butonları */
              <div
                className="premium-footer-actions"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10,
                }}
              >
                {/* Abonelik yönetimi (Faturalar, Kart Güncelleme). Uygulamada yalnızca kendi mağazasının aboneliği için, mağazanın ekranıyla */}
                {(!isStoreBilling || isOwnStoreSubscription) && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={handleManageSubscription}
                  disabled={portalMutation.isPending}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 13,
                    padding: '8px 14px',
                    color: 'var(--color-text-secondary)',
                  }}
                >
                  {portalMutation.isPending ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <ExternalLink size={14} />
                  )}
                  {t('premium.manage_portal')}
                </button>
                )}

                {/* EN ALTTADA ABONELİĞİ İPTAL ETME BUTONU */}
                {isCanceledAtPeriodEnd || isAppStoreSubscription ? (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={onClose}
                    style={{
                      fontSize: 13,
                      padding: '8px 20px',
                    }}
                  >
                    {t('common.close')}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setIsConfirmingCancel(true)}
                    style={{
                      background: 'transparent',
                      border: '1px solid var(--color-danger, #ef4444)',
                      color: 'var(--color-danger, #ef4444)',
                      fontSize: 13,
                      fontWeight: 600,
                      padding: '8px 18px',
                      borderRadius: 10,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'var(--color-danger, #ef4444)'
                      e.currentTarget.style.color = '#FFFFFF'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent'
                      e.currentTarget.style.color = 'var(--color-danger, #ef4444)'
                    }}
                  >
                    {t('premium.cancel_subscription')}
                  </button>
                )}
              </div>
            )
          ) : (
            /* ========================================================================= */
            /* STANDART CHECKOUT FOOTER (PREMIUM OLMAYANLAR İÇİN)                        */
            /* ========================================================================= */
            <>
              <div
                title={isCheckoutAvailable ? undefined : t('premium.unavailable_right_now')}
                style={{
                  width: '100%',
                  cursor: isCheckoutAvailable ? undefined : 'not-allowed',
                }}
              >
                <button
                  type="button"
                  className="btn"
                  onClick={handleCheckout}
                  disabled={!isCheckoutAvailable || isLoading}
                  style={{
                    width: '100%',
                    padding: '12px 20px',
                    borderRadius: 12,
                    fontSize: 15,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    color: '#FFFFFF',
                    background:
                      'linear-gradient(135deg, var(--color-primary-hover) 0%, var(--color-primary) 50%, var(--color-primary-gradient-end) 100%)',
                    boxShadow: 'none',
                    border: 'none',
                    opacity: isCheckoutAvailable && !isLoading ? 1 : 0.65,
                    cursor: isCheckoutAvailable && !isLoading ? 'pointer' : 'not-allowed',
                    pointerEvents: isCheckoutAvailable ? undefined : 'none',
                  }}
                >
                  <Crown size={18} />
                  {isStoreBilling
                    ? selectedStorePrice
                      ? t('premium.checkout_cta_store', {
                          price: selectedStorePrice,
                          period: t(billingCycle === 'annual' ? 'premium.year' : 'premium.month'),
                        })
                      : t('premium.unavailable_right_now')
                    : billingCycle === 'annual'
                      ? t('premium.checkout_cta_annual')
                      : t('premium.checkout_cta')}
                </button>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 11,
                  color: 'var(--color-text-muted)',
                }}
              >
                <span>
                  {isStoreBilling
                    ? t('premium.secure_payment_store', { store: PROVIDER_NAMES[storeProvider] })
                    : t('premium.secure_payment')}
                </span>
              </div>

              {/* App Store'un abonelik ekranında istediği bilgiler: otomatik yenileme, geri yükleme, koşullar */}
              {isAppStoreBilling && (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px 14px',
                    fontSize: 11,
                    textAlign: 'center',
                    color: 'var(--color-text-muted)',
                  }}
                >
                  <span style={{ width: '100%' }}>{t('premium.auto_renew_notice')}</span>
                  <button
                    type="button"
                    onClick={handleRestorePurchases}
                    disabled={isLoading}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: '4px 0',
                      font: 'inherit',
                      fontWeight: 700,
                      color: 'var(--color-primary)',
                      cursor: 'pointer',
                    }}
                  >
                    {t('premium.restore_purchases')}
                  </button>
                  <Link to="/terms" onClick={variant === 'modal' ? onClose : undefined} style={{ color: 'inherit' }}>
                    Terms of Service
                  </Link>
                  <Link to="/privacy" onClick={variant === 'modal' ? onClose : undefined} style={{ color: 'inherit' }}>
                    Privacy Policy
                  </Link>
                </div>
              )}
            </>
          )}
        </div>

        {showScrollBtn && !isPremiumActive && (
          <button
            type="button"
            onClick={scrollToNext}
            aria-label={t('bletchly_guide.scroll_down')}
            className="page-scroll-btn"
            style={
              variant === 'modal'
                ? { position: 'absolute', bottom: footerHeight + 14, left: '50%' }
                : {
                    position: 'fixed',
                    bottom: isMobile
                      ? `calc(56px + ${footerHeight}px + 14px + env(safe-area-inset-bottom, 0px))`
                      : `${footerHeight + 16}px`,
                    left: centerLeft ?? '50%',
                    zIndex: 45,
                  }
            }
          >
            <span aria-hidden="true">▼</span>
          </button>
        )}
    </>
  )

  if (variant === 'page') {
    return (
      <div
        className="premium-page-content"
        style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
      >
        {content}
      </div>
    )
  }

  return createPortal(
    <div
      className="modal-overlay modal-overlay--tall"
      onClick={onClose}
      style={{
        zIndex: 1000,
        display: 'flex',
        justifyContent: 'center',
        backdropFilter: 'blur(8px)',
        backgroundColor: 'rgba(0, 0, 0, 0.65)',
      }}
      role="presentation"
    >
      <section
        className="modal-box premium-modal-box"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(1000px, calc(100vw - 48px))',
          maxWidth: 'none',
          maxHeight: '92vh',
          padding: 0,
          borderRadius: 20,
          background: 'var(--color-bg)',
          border: '1px solid var(--color-border)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.45)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
        }}
      >
        {content}
      </section>
    </div>,
    document.body
  )
}
