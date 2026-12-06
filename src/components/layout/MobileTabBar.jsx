import { useEffect, useRef, useState } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { ArrowLeft, Home, Podium, Search, ShieldQuestion, User, Users } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import useAuthStore from '../../store/authStore'
import useUIStore from '../../store/uiStore'
import useIsStandaloneApp from '../../hooks/useIsStandaloneApp'
import { useTranslation } from 'react-i18next'
import BotFlashCardsIcon from '../common/icons/BotFlashCardsIcon'
import AngryBotWithSwordsIcon from '../common/icons/AngryBotWithSwordsIcon'
import ChatBubbleIcon from '../common/icons/ChatBubbleIcon'
import useChatDeckStore from '../../store/chatDeckStore'
import MobilBottomMiddleBotSvg from '../../assets/FigmaNew/MobilBottomMiddleBot.svg?react'

/**
 * MobileTabBar — yalnızca mobil (≤900px) ekranlarda görünen alt gezinme çubuğu.
 * layout.css içindeki `.mobile-tab-bar` kuralları ile gösterilir/gizlenir.
 * Sayfa içi geri butonları mobilde gizlendiği için geri, bu barın solunda yer alır.
 * Barın tam ortasındaki "v" butonu hızlı bağlantı dropdown'ını yukarı açar.
 */
export default function MobileTabBar() {
  const navigate = useNavigate()
  const location = useLocation()
  const { isLoggedIn, actorId } = useAuthStore()
  const { isLeftDrawerOpen, closeDrawers } = useUIStore()
  const isStandaloneApp = useIsStandaloneApp()
  const totalChatUnreadCount = useChatDeckStore((state) => state.totalChatUnreadCount)
  const { t } = useTranslation()
  const path = location.pathname
  const [isQuickOpen, setIsQuickOpen] = useState(false)
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 390
  )
  const quickRef = useRef(null)
  const deckRef = useRef(null)

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // Dışarı tıklayınca 2. kat alt barı kapat
  useEffect(() => {
    if (!isQuickOpen) return undefined
    const handleClick = (e) => {
      if (
        quickRef.current &&
        !quickRef.current.contains(e.target) &&
        !deckRef.current?.contains(e.target)
      ) {
        setIsQuickOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [isQuickOpen])

  // Rota değişince veya sol drawer açılınca hızlı menüyü kapat
  useEffect(() => {
    setIsQuickOpen(false)
  }, [path, isLeftDrawerOpen])

  // 2. kat alt bar açıkken geri aksiyonunda sayfadan çıkmak yerine önce bu barı kapat
  useEffect(() => {
    if (!isQuickOpen) return undefined
    const handleBackNav = (e) => {
      e.preventDefault()
      e.stopImmediatePropagation()
      setIsQuickOpen(false)
    }
    window.addEventListener('app-back-navigation', handleBackNav, true)
    return () => window.removeEventListener('app-back-navigation', handleBackNav, true)
  }, [isQuickOpen])

  const goBack = () => {
    closeDrawers()

    // Sayfa-içi özel geri yöneticisi varsa (örneğin ChatPage: chat odası -> actor listesi)
    const event = new CustomEvent('app-back-navigation', { cancelable: true })
    const handled = !window.dispatchEvent(event)
    if (handled) return

    // Güvenlik yedeği: Chat sayfasında query'de actorId varken doğrudan actor listesine geç
    const searchActorId = new URLSearchParams(location.search).get('actorId')
    if (path === '/chat' && searchActorId) {
      navigate('/chat', { replace: true })
      return
    }

    if (location.key !== 'default') {
      navigate(-1)
    } else if (path !== '/') {
      navigate('/')
    }
  }

  const isActive = (...paths) => paths.some((p) => path === p || path.startsWith(p + '/'))

  // 2. kat alt bar seçenekleri (ana alt barla aynı ikon ölçeği ve aktif stil)
  const quickLinks = [
    {
      key: 'leaderboard',
      label: t('topbar.leaderboard'),
      icon: (active) => <Podium size={21} strokeWidth={active ? 2.65 : 2.0} />,
      active: isActive('/leaderboard'),
      to: '/leaderboard?type=user',
    },
    {
      key: 'tribes',
      label: t('explore_page.title'),
      icon: (active) => <Users size={21} strokeWidth={active ? 2.65 : 2.0} />,
      active: isActive('/explore'),
      to: '/explore',
    },
    {
      key: 'debates',
      label: t('topbar.active_debates'),
      icon: () => <AngryBotWithSwordsIcon size={21} />,
      active: isActive('/active-debates', '/debate', '/debate-transcript'),
      to: '/active-debates',
    },
    {
      key: 'marketplace',
      label: t('card.marketplace'),
      icon: () => <BotFlashCardsIcon size={21} />,
      active: isActive('/marketplace'),
      to: '/marketplace',
    },
    ...(isLoggedIn
      ? [{
          key: 'chat',
          label: t('topbar.chat'),
          active: isActive('/chat'),
          icon: () => (
            <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
              <ChatBubbleIcon size={21} />
              {totalChatUnreadCount > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: -4,
                    right: -7,
                    background: 'var(--color-primary, #6366f1)',
                    color: '#fff',
                    borderRadius: '999px',
                    fontSize: '10px',
                    fontWeight: 700,
                    minWidth: '16px',
                    height: '16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0 3px',
                    lineHeight: 1,
                  }}
                >
                  {totalChatUnreadCount > 99 ? '99+' : totalChatUnreadCount}
                </span>
              )}
            </span>
          ),
          to: '/chat',
        }]
      : []),
    {
      key: 'guide',
      label: t('bletchly_guide.title'),
      icon: (active) => <ShieldQuestion size={21} strokeWidth={active ? 2.65 : 2.0} />,
      active: isActive('/how-it-works'),
      to: '/how-it-works',
    },
  ]

  const activeQuickIndex = quickLinks.findIndex((l) => l.active)
  const hasActiveQuick = activeQuickIndex >= 0
  // Pusula açısı: yalnızca 2. kat alt bar açıkken aktif sekmenin merkezine doğru döner (0° = tam yukarı)
  const botCompassAngle = !isQuickOpen
    ? 180
    : hasActiveQuick
      ? Math.round(
          (Math.atan2(((activeQuickIndex + 0.5) / quickLinks.length - 0.5) * viewportWidth, 56) *
            180) /
            Math.PI
        )
      : 0

  const searchParams = new URLSearchParams(location.search)
  const queryActorId = searchParams.get('actorId')
  const isOwnProfile =
    Boolean(isLoggedIn && actorId) &&
    (path === '/profile' || path.startsWith('/profile/')) &&
    (!queryActorId || queryActorId === actorId)
  const isProfileActive = isOwnProfile || isActive('/account-settings', '/init-profile')

  const tabs = [
    {
      key: 'home',
      label: t('tab_bar.home'),
      icon: (active) => <Home size={21} strokeWidth={active ? 2.65 : 2.0} />,
      active: path === '/',
      to: '/',
    },
    {
      key: 'search',
      label: t('tab_bar.search'),
      icon: (active) => <Search size={21} strokeWidth={active ? 2.65 : 2.0} />,
      active: isActive('/search'),
      to: '/search',
    },
    {
      key: 'profile',
      label: t('tab_bar.profile'),
      icon: (active) => <User size={21} strokeWidth={active ? 2.65 : 2.0} />,
      active: isProfileActive,
      to: isLoggedIn && actorId ? `/profile?actorId=${actorId}` : '/login',
    },
  ]

  return (
    <>
      {/* 2. kat alt bar: ana alt barın tam arkasından kayarak yukarı çıkar */}
      <AnimatePresence>
        {isQuickOpen && (
          <motion.nav
            ref={deckRef}
            className="mobile-tab-bar__deck"
            aria-label={t('topbar.quick_links')}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            {quickLinks.map((l) => (
              <Link
                key={l.key}
                to={l.to}
                className={`mobile-tab-bar__item${l.active ? ' is-active' : ''}`}
                title={l.label}
                aria-label={l.label}
                aria-current={l.active ? 'page' : undefined}
                onClick={() => {
                  setIsQuickOpen(false)
                  closeDrawers()
                }}
              >
                {typeof l.icon === 'function' ? l.icon(l.active) : l.icon}
              </Link>
            ))}
          </motion.nav>
        )}
      </AnimatePresence>

      <nav className="mobile-tab-bar" aria-label={t('tab_bar.nav_label')}>
      {isStandaloneApp ? (
        <button
          type="button"
          className="mobile-tab-bar__item mobile-tab-bar__item--back"
          onClick={goBack}
          aria-label={t('tab_bar.back')}
        >
          <ArrowLeft size={21} strokeWidth={2.0} />
        </button>
      ) : (
        /* Tarayıcı modunda bu slotu MainLayout'taki dinamik kayan karesel
           drawer butonu (.mobile-drawer-tab-btn) üst katmandan doldurur */
        <div className="mobile-tab-bar__item mobile-tab-bar__item--drawer-spacer" aria-hidden="true" />
      )}
      {tabs.slice(0, 1).map((tab) => (
        <Link
          key={tab.key}
          to={tab.to}
          className={`mobile-tab-bar__item${tab.active ? ' is-active' : ''}`}
          onClick={closeDrawers}
          aria-label={tab.label}
          aria-current={tab.active ? 'page' : undefined}
        >
          {typeof tab.icon === 'function' ? tab.icon(tab.active) : tab.icon}
        </Link>
      ))}

      {/* Tam ortada: 2. kat alt barı açan pusula bot ikonu */}
      <div className="mobile-tab-bar__quick" ref={quickRef}>
        <button
          type="button"
          className={`mobile-tab-bar__quick-btn${isQuickOpen ? ' is-open' : ''}`}
          onClick={() => setIsQuickOpen((v) => !v)}
          aria-label={t('topbar.quick_links')}
          aria-expanded={isQuickOpen}
          style={{ position: 'relative' }}
        >
          {/* Bütünleşik bot ikonu: yön pusula açısıyla, renk layout.css ile yönetilir */}
          <span
            className="mobile-tab-bar__quick-bot"
            aria-hidden="true"
            style={{ '--bot-angle': `${botCompassAngle}deg` }}
          >
            <MobilBottomMiddleBotSvg
              width={19}
              height={25}
              style={{ display: 'block' }}
            />
          </span>
          {totalChatUnreadCount > 0 && !isQuickOpen && (
            <span
              style={{
                position: 'absolute',
                top: 4,
                right: 4,
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: 'var(--color-primary, #6366f1)',
                boxShadow: '0 0 0 2px var(--bg-surface, #1e293b)',
              }}
            />
          )}
        </button>
      </div>

      {tabs.slice(1).map((tab) => (
        <Link
          key={tab.key}
          to={tab.to}
          className={`mobile-tab-bar__item${tab.active ? ' is-active' : ''}`}
          onClick={closeDrawers}
          aria-label={tab.label}
          aria-current={tab.active ? 'page' : undefined}
        >
          {typeof tab.icon === 'function' ? tab.icon(tab.active) : tab.icon}
        </Link>
      ))}
    </nav>
    </>
  )
}
