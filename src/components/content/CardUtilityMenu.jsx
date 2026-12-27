import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Ban, Copy, Flag, MoreHorizontal, Share2, Star } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { DropdownOption, DropdownPanel } from '../common/Dropdown'

const MENU_WIDTH = 190
const MENU_GAP = 6
const VIEWPORT_MARGIN = 8

export default function CardUtilityMenu({
  onShare,
  onReport,
  onBlock,
  onCopyEntryNo,
  onCopyPostNo,
  isFavourite = false,
  onToggleFavourite,
  favouriteDisabled = false,
}) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const [position, setPosition] = useState(null)
  const wrapperRef = useRef(null)
  const triggerRef = useRef(null)
  const menuRef = useRef(null)
  const menuIdRef = useRef(Symbol('card-utility-menu'))

  const itemCount =
    2 +
    (onToggleFavourite ? 1 : 0) +
    (onBlock ? 1 : 0) +
    (onCopyEntryNo ? 1 : 0) +
    (onCopyPostNo ? 1 : 0)

  const computePosition = useCallback(
    (triggerEl) => {
      const el = triggerEl || triggerRef.current
      if (!el) return null

      const rect = el.getBoundingClientRect()
      const vw = window.innerWidth
      const vh = window.innerHeight

      // Mobilde alt tab bar yüksekliğini güvenli alt boşluğa dahil et
      const tabBar = document.querySelector('.mobile-tab-bar')
      const tabBarRect = tabBar ? tabBar.getBoundingClientRect() : null
      const bottomBarHeight =
        tabBarRect && tabBarRect.height > 0 && tabBarRect.top < vh
          ? vh - tabBarRect.top
          : 0

      const topBar = document.querySelector('.topbar')
      const topBarRect = topBar ? topBar.getBoundingClientRect() : null
      const topBarHeight =
        topBarRect && topBarRect.height > 0 && topBarRect.bottom > 0
          ? topBarRect.bottom
          : 0

      const left = Math.min(
        vw - MENU_WIDTH - VIEWPORT_MARGIN,
        Math.max(VIEWPORT_MARGIN, rect.right - MENU_WIDTH)
      )

      const estimatedHeight = itemCount * 38 + 16
      const menuHeight = menuRef.current?.offsetHeight || estimatedHeight

      const spaceBelow = vh - bottomBarHeight - VIEWPORT_MARGIN - (rect.bottom + MENU_GAP)
      const spaceAbove = rect.top - MENU_GAP - (topBarHeight + VIEWPORT_MARGIN)
      const openUpward = spaceBelow < menuHeight && spaceAbove > spaceBelow

      if (openUpward) {
        return {
          placement: 'top',
          bottom: Math.max(bottomBarHeight + VIEWPORT_MARGIN, vh - rect.top + MENU_GAP),
          left,
          maxHeight: Math.max(120, Math.floor(spaceAbove)),
        }
      }

      return {
        placement: 'bottom',
        top: rect.bottom + MENU_GAP,
        left,
        maxHeight: Math.max(120, Math.floor(spaceBelow)),
      }
    },
    [itemCount]
  )

  const closeMenu = useCallback(() => {
    setIsOpen(false)
    setPosition(null)
  }, [])

  // Menü DOM'a yerleştikten sonra gerçek yüksekliğiyle konumu kesinleştir
  useLayoutEffect(() => {
    if (!isOpen) return
    const next = computePosition()
    if (next) setPosition(next)
  }, [isOpen, computePosition])

  useEffect(() => {
    const handleMouseDown = (event) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target) &&
        !menuRef.current?.contains(event.target)
      ) {
        closeMenu()
      }
    }
    const handleResize = () => {
      closeMenu()
    }
    const handleOtherMenuOpen = (event) => {
      if (event.detail !== menuIdRef.current) {
        closeMenu()
      }
    }
    document.addEventListener('mousedown', handleMouseDown)
    window.addEventListener('resize', handleResize)
    window.addEventListener('card-utility-menu-open', handleOtherMenuOpen)
    return () => {
      document.removeEventListener('mousedown', handleMouseDown)
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('card-utility-menu-open', handleOtherMenuOpen)
    }
  }, [closeMenu])

  useEffect(() => {
    if (!isOpen) return undefined

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') closeMenu()
    }

    const handleScroll = () => {
      const el = triggerRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      if (rect.bottom < 0 || rect.top > window.innerHeight) {
        closeMenu()
        return
      }
      const next = computePosition(el)
      if (next) setPosition(next)
    }

    document.addEventListener('keydown', handleKeyDown)
    window.addEventListener('scroll', handleScroll, true)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('scroll', handleScroll, true)
    }
  }, [isOpen, closeMenu, computePosition])

  const toggle = (event) => {
    event.stopPropagation()
    if (isOpen) {
      closeMenu()
      return
    }
    const next = computePosition(event.currentTarget)
    setPosition(next)
    window.dispatchEvent(new CustomEvent('card-utility-menu-open', { detail: menuIdRef.current }))
    setIsOpen(true)
  }

  const run = (handler, isDisabled = false) => (event) => {
    event.stopPropagation()
    if (isDisabled) return
    closeMenu()
    handler?.()
  }

  const isUpward = position?.placement === 'top'

  return (
    <div ref={wrapperRef} style={{ position: 'relative', flexShrink: 0 }}>
      <button
        ref={triggerRef}
        type="button"
        className="btn btn-ghost btn-sm card-utility-btn"
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={t('common.more')}
        title={t('common.more')}
      >
        <MoreHorizontal size={16} />
      </button>
      {createPortal(
        <DropdownPanel
          open={Boolean(isOpen && position)}
          ref={menuRef}
          role="menu"
          initial={{ opacity: 0, y: isUpward ? 8 : -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: isUpward ? 8 : -8 }}
          style={{
            position: 'fixed',
            ...(isUpward ? { bottom: position?.bottom } : { top: position?.top }),
            left: position?.left,
            width: MENU_WIDTH,
            maxHeight: position?.maxHeight,
            overflowY: 'auto',
            zIndex: 400,
          }}
        >
          {onToggleFavourite && (
            <DropdownOption
              role="menuitem"
              className="dropdown-option-btn--start card-utility-fav-item"
              onClick={run(onToggleFavourite, favouriteDisabled)}
              disabled={favouriteDisabled}
              aria-disabled={favouriteDisabled}
            >
              <Star size={14} fill={isFavourite ? 'currentColor' : 'none'} />
              {isFavourite
                ? t('card.remove_favourite')
                : t('card.add_favourite')}
            </DropdownOption>
          )}
          <DropdownOption
            role="menuitem"
            className="dropdown-option-btn--start"
            onClick={run(onShare)}
          >
            <Share2 size={14} />
            {t('action.share')}
          </DropdownOption>
          <DropdownOption
            role="menuitem"
            className="dropdown-option-btn--start"
            onClick={run(onReport)}
          >
            <Flag size={14} />
            {t('card.report')}
          </DropdownOption>
          {onBlock && (
            <DropdownOption
              role="menuitem"
              className="dropdown-option-btn--start"
              onClick={run(onBlock)}
            >
              <Ban size={14} />
              {t('block.action')}
            </DropdownOption>
          )}
          {onCopyEntryNo && (
            <DropdownOption
              role="menuitem"
              className="dropdown-option-btn--start"
              onClick={run(onCopyEntryNo)}
            >
              <Copy size={14} />
              {t('card.copy_entry_no')}
            </DropdownOption>
          )}
          {onCopyPostNo && (
            <DropdownOption
              role="menuitem"
              className="dropdown-option-btn--start"
              onClick={run(onCopyPostNo)}
            >
              <Copy size={14} />
              {t('card.copy_post_no')}
            </DropdownOption>
          )}
        </DropdownPanel>,
        document.body
      )}
    </div>
  )
}
