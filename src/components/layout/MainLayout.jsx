import { useCallback, useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import useDrawerSwipe from '../../hooks/useDrawerSwipe'
import TopBar from './TopBar'
import LeftPanel from './LeftPanel'
import RightPanel from './RightPanel'
import FooterBar from './FooterBar'
import MobileTabBar from './MobileTabBar'
import MobileDrawerExtras from './MobileDrawerExtras'
import CenterDeck from './CenterDeck'
import HutOnboarding from '../room/HutOnboarding'
import RoomView from '../room/RoomView'
import useUIStore from '../../store/uiStore'
import useDevLog from '../../utils/useDevLog'
import { useQuery } from '@tanstack/react-query'
import { searchApi } from '../../api/searchApi'
import { isChatDeckEligible } from '../../utils/chatDeck'
import useIsMobile from '../../hooks/useIsMobile'
import useIsStandaloneApp from '../../hooks/useIsStandaloneApp'
import { resolveMobilePageHeader } from '../../config/mobilePageHeaders'
import { useMobileHeaderStore } from '../../store/mobileHeaderStore'

/**
 * MainLayout — 3 kolonlu ana iskelet.
 * Mobil ekranlarda sağ ve sol paneller gizlenir; sol panel drawer olarak açılır,
 * alt kısımda MobileTabBar görünür.
 * Hiyerarşi sayfasında sağ panel gizlenir ve orta panel genişler.
 */
export default function MainLayout({ children, pendingInvitation = null, onOpenInvitation }) {
  useDevLog('MainLayout', arguments[0] || {})
  const { isLeftDrawerOpen, openLeftDrawer, closeDrawers } = useUIStore()
  const location = useLocation()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const isDeckEligible = isChatDeckEligible(location.pathname)
  const isWidePage =
    location.pathname.startsWith('/hierarchy') ||
    location.pathname.startsWith('/card-hierarchy') ||
    location.pathname.startsWith('/explore') ||
    location.pathname.startsWith('/how-it-works') ||
    location.pathname === '/pro' ||
    location.pathname.startsWith('/pro/')
  const drawerRef = useRef(null)
  const drawerOverlayRef = useRef(null)
  const drawerHandleRef = useRef(null)
  const drawerTabBtnRef = useRef(null)
  const closeAnimRef = useRef(false)

  const isMobile = useIsMobile()
  const isStandaloneApp = useIsStandaloneApp()
  const customHeader = useMobileHeaderStore((s) => s.customHeader)
  const hasMobileTitleRow = isMobile && Boolean(customHeader || resolveMobilePageHeader(location.pathname, t))

  const { data: seasonStatus } = useQuery({
    queryKey: ['seasonStatus'],
    queryFn: async () => {
      try {
        const res = await searchApi.getSeasonStatus()
        return res.data?.data || null
      } catch (err) {
        return null
      }
    },
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
  })

  // Drawer'ı elle sürükleyerek kapatırkenki animasyonun aynısıyla kapatır:
  // önce sola kaydırıp söndürür, animasyon bitince store'dan kapatır.
  const animateClose = useCallback(() => {
    const el = drawerRef.current
    if (!el) {
      closeDrawers()
      return
    }
    if (closeAnimRef.current) return
    closeAnimRef.current = true
    const overlay = drawerOverlayRef.current
    el.style.animation = 'none'
    el.style.transition = 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)'
    el.style.transform = 'translateX(-100%)'
    if (overlay) {
      overlay.style.animation = 'none'
      overlay.style.transition = 'opacity 0.22s ease'
      overlay.style.opacity = '0'
    }
    window.setTimeout(() => {
      closeAnimRef.current = false
      closeDrawers()
    }, 210)
  }, [closeDrawers])

  // App/standalone modunda sol kenardan sağa sürükle → aç (tarayıcıda geri jestiyle
  // çakışmaması için kapalıdır; tıklamayla açılır). Açıkken sola sürükle → kapat.
  useDrawerSwipe({
    drawerRef,
    overlayRef: drawerOverlayRef,
    isOpen: isLeftDrawerOpen,
    onOpen: openLeftDrawer,
    onClose: closeDrawers,
    enableOpenSwipe: isStandaloneApp,
    edgeWidth: 72,
    openThreshold: 40,
  })

  // Tutamaç ve (tarayıcı modunda) alt bar karesel drawer butonu, drawer'ın sağ
  // dış sınırını gerçek zamanlı takip eder: açılış animasyonu ve kapatma sürüklemesi
  // sırasında her karede konumlanır.
  useEffect(() => {
    const handle = drawerHandleRef.current
    const tabBtn = drawerTabBtnRef.current
    if (!isLeftDrawerOpen) {
      if (handle) {
        handle.style.transform = ''
        handle.style.top = ''
        handle.style.bottom = ''
        handle.style.transition = ''
      }
      if (tabBtn) {
        tabBtn.style.transform = ''
        tabBtn.style.width = ''
      }
      return undefined
    }
    const closedTop =
      parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue('--topbar-height')
      ) || 0
    const tabBar = document.querySelector('.mobile-tab-bar')
    const closedBottom = tabBar ? tabBar.getBoundingClientRect().height : 56
    const rootStyle = document.documentElement.style
    let lastOpenProgress = null
    let rafId
    const tick = () => {
      const h = drawerHandleRef.current
      const btn = drawerTabBtnRef.current
      const drawer = drawerRef.current
      if (drawer) {
        const rect = drawer.getBoundingClientRect()
        const width = rect.width || 1
        const progress = Math.min(1, Math.max(0, -rect.left / width))
        const openProgress = 1 - progress
        const rightX = Math.max(0, Math.round(rect.right))

        // The Hut's voice bar slides out to the right with the drawer (room.css)
        if (openProgress !== lastOpenProgress) {
          rootStyle.setProperty('--mobile-drawer-open', openProgress.toFixed(3))
          lastOpenProgress = openProgress
        }

        if (h) {
          h.style.transform = `translateX(${rightX}px)`
          // Tamamen açıkken üst sınır drawer'ın "letchly" satırının altı (44px);
          // kapalıyken topbar'ın altı (closedTop). Aradaki geçiş yumuşak.
          h.style.top = `${Math.round(44 + progress * (closedTop - 44))}px`
          // Tarayıcı modunda altta 56px karesel buton kaydığı için dikey ray
          // onun üst sınırında (closedBottom) kalır; standalone'da tabana kadar iner.
          h.style.bottom = isStandaloneApp
            ? `${Math.round(progress * closedBottom)}px`
            : `${Math.round(closedBottom)}px`
          const animating = drawer.style.transform !== '' || drawer.getAnimations().length > 0
          h.style.transition = animating
            ? 'opacity var(--transition-fast), color var(--transition-fast)'
            : ''
        }

        if (btn && !isStandaloneApp) {
          const closedWidth = window.innerWidth * 0.2
          const openWidth = Math.max(56, window.innerWidth - Math.round(width))
          const currentWidth = Math.round(closedWidth + openProgress * (openWidth - closedWidth))
          btn.style.transform = `translateX(${rightX}px)`
          btn.style.width = `${currentWidth}px`
        }
      }
      rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(rafId)
      rootStyle.removeProperty('--mobile-drawer-open')
      const h = drawerHandleRef.current
      if (h) {
        h.style.transform = ''
        h.style.top = ''
        h.style.bottom = ''
        h.style.transition = ''
        // Kapanış geçişinde uçlar topbar/tab bar arkasında kaybolmasın diye
        // kısa süre üstte tut (geçiş bitince normal z'ye döner)
        h.style.zIndex = '102'
        window.setTimeout(() => {
          if (drawerHandleRef.current) drawerHandleRef.current.style.zIndex = ''
        }, 320)
      }
      const btn = drawerTabBtnRef.current
      if (btn) {
        btn.style.transform = ''
        btn.style.width = ''
      }
    }
  }, [isLeftDrawerOpen, isStandaloneApp])

  // Rota değiştiğinde mobil drawer'ları kapat (aynı pathname'e query-only
  // yönlendirmelerde de kapanması için tam location nesnesi izlenir).
  // Sürükleme kapanışındaki animasyonla kapanır, aniden kaybolmaz.
  useEffect(() => {
    animateClose()
  }, [location, animateClose])

  return (
    <div className={`layout-root${hasMobileTitleRow ? ' has-topbar-row-3' : ''}`}>
      <TopBar pendingInvitation={pendingInvitation} onOpenInvitation={onOpenInvitation} />

      <div className="layout-body">
        <div
          className={isWidePage ? 'layout-hierarchy' : undefined}
          style={{
            display: 'flex',
            width: isWidePage
              ? 'calc(100% - max(0px, calc((100% - var(--layout-max-width, 1520px)) / 2)))'
              : '100%',
            maxWidth: isWidePage ? 'none' : 'var(--layout-max-width, 1520px)',
            marginLeft: isWidePage
              ? 'max(0px, calc((100% - var(--layout-max-width, 1520px)) / 2))'
              : 'auto',
            marginRight: isWidePage ? 0 : 'auto',
            padding: isWidePage ? '0 8px 0 16px' : '0 16px',
          }}
        >
          {/* Sol Panel (Desktop) */}
          <LeftPanel />

          {/* Sol kenar tutamacı: tıklanınca (standalone'da ayrıca sürüklenince) mobil drawer
              açılır; drawer açıkken de sol bloğun sağ kenarında kalır */}
          <button
            type="button"
            ref={drawerHandleRef}
            className={`mobile-drawer-handle${isLeftDrawerOpen ? ' is-open' : ''}${!isStandaloneApp ? ' is-browser-mode' : ''}${hasMobileTitleRow ? ' has-topbar-row-3' : ''}`}
            onClick={isLeftDrawerOpen ? animateClose : openLeftDrawer}
            aria-label={
              isLeftDrawerOpen ? t('common.close') : t('common.open_menu')
            }
            title={isLeftDrawerOpen ? t('common.close') : t('common.open_menu')}
          >
            <span className="mobile-drawer-handle__caret" aria-hidden="true">▼</span>
          </button>

          {/* Tarayıcı modunda bottom bar en solundaki dinamik karesel drawer butonu:
              drawer açılıp kapanırken sağ alt dış kenara bitişik kayar */}
          {!isStandaloneApp && (
            <button
              type="button"
              ref={drawerTabBtnRef}
              className={`mobile-drawer-tab-btn${isLeftDrawerOpen ? ' is-open' : ''}`}
              onClick={isLeftDrawerOpen ? animateClose : openLeftDrawer}
              aria-label={isLeftDrawerOpen ? t('common.close') : t('common.open_menu')}
              aria-expanded={isLeftDrawerOpen}
              title={isLeftDrawerOpen ? t('common.close') : t('common.open_menu')}
            >
              {isLeftDrawerOpen ? (
                <PanelLeftClose size={21} strokeWidth={2.2} />
              ) : (
                <PanelLeftOpen size={21} strokeWidth={2.0} />
              )}
            </button>
          )}

          {/* Mobil Sol Drawer */}
          {isLeftDrawerOpen && (
            <>
              <div
                className="modal-overlay mobile-drawer-overlay"
                onClick={animateClose}
                style={{ zIndex: 100 }}
                ref={drawerOverlayRef}
              />
              <div
                className={`layout-left-drawer${!isStandaloneApp ? ' is-browser-mode' : ''}`}
                role="dialog"
                aria-modal="true"
                ref={drawerRef}
              >
                <div className="layout-left-drawer__bar">
                  <button
                    type="button"
                    className="layout-left-drawer__brand"
                    onClick={() => {
                      animateClose()
                      navigate('/')
                    }}
                  >
                    <span>letchly</span>
                    {seasonStatus && typeof seasonStatus.daysRemaining === 'number' && (
                      <span
                        className="season-remaining-badge season-remaining-badge--drawer"
                        onClick={(e) => {
                          e.stopPropagation()
                          animateClose()
                          navigate('/leaderboard')
                        }}
                      >
                        <span>
                          {seasonStatus.daysRemaining > 0
                            ? `${seasonStatus.daysRemaining}!`
                            : `${seasonStatus.hoursRemaining ?? 0}!`}
                        </span>
                      </span>
                    )}
                  </button>
                </div>
                {/* Bar sabit kalsın diye kaydırılan içerik bar'ın altında ayrı
                    bir kapsayıcıda toplanır */}
                <div className="layout-left-drawer__scroll">
                  <LeftPanel />
                  <MobileDrawerExtras />
                </div>
              </div>
            </>
          )}

          {/* Orta ve Sağ Panel ile Footer'ı Saran Konteyner */}
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
            {/* Hut odası ve ilk giriş kurulumu masaüstünde orta ve sağ bloğun üstünü kaplar; mobilde oda tam ekran, kurulum üst bar ile alt bar arasında açılır */}
            <div className="layout-stage">
              <RoomView />
              <HutOnboarding />
            </div>

            {/* Sadece Orta ve Sağ Panelin Yanyana Olduğu Kısım */}
            <div style={{ display: 'flex', flex: 1, minWidth: 0 }}>
              {/* Merkez İçerik */}
              <main className="layout-center" id="scroll-container" style={{ minWidth: 0, width: '100%' }}>
                <div
                  className="layout-center-inner"
                  style={{
                    maxWidth: '100%',
                    width: '100%',
                    margin: 0,
                    padding: isWidePage ? '16px 8px 16px 16px' : '16px',
                  }}
                >
                  <CenterDeck enabled={isDeckEligible}>{children}</CenterDeck>
                </div>
              </main>

              {/* Sağ Panel (Desktop) — Hiyerarşi sayfasında gizlenir */}
              {!isWidePage && <RightPanel />}
            </div>

            {/* Footer artık SADECE Orta ve Sağ panelin altında! */}
            <FooterBar />
          </div>
        </div>
      </div>

      {/* Mobil alt gezinme çubuğu */}
      <MobileTabBar />
    </div>
  )
}
