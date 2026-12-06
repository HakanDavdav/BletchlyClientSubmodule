import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import useThemeStore from '../../store/themeStore'
import { formatMultiplier } from './MemoryTuningSlider'

export default function MemoryTraitsDropdown({
  emblems = [],
  align = 'left',
  headerBg,
  borderColor,
  triggerStyle,
  wrapperStyle,
  className = '',
}) {
  const { t } = useTranslation()
  const isDarkMode = useThemeStore((s) => s.isDarkMode)
  const [open, setOpen] = useState(false)
  const [popoverPos, setPopoverPos] = useState(null)
  const triggerRef = useRef(null)
  const popoverRef = useRef(null)

  const updatePosition = () => {
    const el = triggerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight
    const width = Math.min(300, vw - 32)
    let left = align === 'right' ? rect.right - width : rect.left
    left = Math.max(16, Math.min(left, vw - width - 16))
    const estimatedHeight = Math.min(340, emblems.length * 64 + 28)
    const spaceBelow = vh - rect.bottom - 16
    const top =
      spaceBelow >= Math.min(220, estimatedHeight)
        ? rect.bottom + 8
        : Math.max(16, rect.top - estimatedHeight - 8)
    setPopoverPos({ top, left, width })
  }

  useLayoutEffect(() => {
    if (!open) return
    updatePosition()
  }, [open, align, emblems.length])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e) => {
      if (triggerRef.current?.contains(e.target) || popoverRef.current?.contains(e.target)) return
      setOpen(false)
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    const onScrollOrResize = () => updatePosition()

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', onScrollOrResize)
    window.addEventListener('scroll', onScrollOrResize, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', onScrollOrResize)
      window.removeEventListener('scroll', onScrollOrResize, true)
    }
  }, [open, align, emblems.length])

  if (!emblems || emblems.length === 0) return null

  const resolvedBg =
    headerBg ||
    (isDarkMode ? 'rgba(9, 9, 11, 0.92)' : 'rgba(255, 255, 255, 0.96)')
  const resolvedBorder =
    borderColor ||
    (isDarkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)')

  return (
    <div
      className={className}
      style={{
        position: 'relative',
        display: 'inline-flex',
        flexShrink: 0,
        ...wrapperStyle,
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        className="mind-memory-stats-trigger"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={t('bot.memory_tuning')}
        style={triggerStyle}
      >
        <span className="mind-identity-emblems bot-capability-emblems bot-capability-emblems--memory-grid">
          {emblems.map(({ key, label, description, Icon, tone, size = 14 }) => (
            <span
              key={key}
              className={`bot-capability-emblem bot-capability-emblem--${tone}`}
              aria-label={label}
              title={description || label}
              role="img"
            >
              <Icon size={Math.min(size, 11)} strokeWidth={2.2} aria-hidden="true" />
            </span>
          ))}
        </span>
        <span
          className="mind-memory-stats-caret"
          aria-hidden="true"
          style={{
            transform: open ? 'rotate(180deg)' : 'none',
          }}
        >
          ▼
        </span>
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && popoverPos && (
              <motion.div
                ref={popoverRef}
                role="dialog"
                aria-label={t('bot.memory_tuning')}
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
                style={{
                  position: 'fixed',
                  top: popoverPos.top,
                  left: popoverPos.left,
                  width: popoverPos.width,
                  zIndex: 1300,
                  background: resolvedBg,
                  border: `1px solid ${resolvedBorder}`,
                  borderRadius: 14,
                  backdropFilter: 'blur(16px)',
                  WebkitBackdropFilter: 'blur(16px)',
                  boxShadow: isDarkMode
                    ? '0 12px 36px rgba(0,0,0,0.5)'
                    : '0 12px 32px -4px rgba(0,0,0,0.08), 0 4px 12px rgba(0,0,0,0.04)',
                  padding: '10px 12px',
                  fontFamily: 'Inter, sans-serif',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {emblems.map(
                    ({ key, title, value, min, max, leftLabel, rightLabel, Icon, tone }) => {
                      const range = max - min
                      const percent =
                        range > 0 ? Math.round(((value - min) / range) * 100) : 0
                      return (
                        <div
                          key={key}
                          className="mind-memory-stats-row"
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 5,
                            padding: '8px 0',
                            borderBottom: `1px solid ${
                              isDarkMode ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)'
                            }`,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span
                              className={`bot-capability-emblem bot-capability-emblem--${tone}`}
                              style={{ width: 24, height: 24, flexShrink: 0 }}
                            >
                              <Icon size={13} strokeWidth={2.2} aria-hidden="true" />
                            </span>
                            <span
                              style={{
                                flex: 1,
                                minWidth: 0,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                                fontSize: 12,
                                fontWeight: 700,
                                color: 'var(--color-text)',
                              }}
                            >
                              {title}
                            </span>
                            <span
                              style={{
                                fontSize: 11,
                                fontWeight: 800,
                                color: 'var(--color-primary)',
                                fontVariantNumeric: 'tabular-nums',
                                flexShrink: 0,
                              }}
                            >
                              {formatMultiplier(value)}
                            </span>
                          </div>
                          <div
                            style={{
                              height: 4,
                              marginLeft: 32,
                              borderRadius: 999,
                              background: isDarkMode
                                ? 'rgba(255,255,255,0.1)'
                                : 'rgba(0,0,0,0.08)',
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                width: `${percent}%`,
                                height: '100%',
                                borderRadius: 999,
                                background: 'var(--color-primary)',
                              }}
                            />
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              gap: 8,
                              marginLeft: 32,
                              fontSize: 9.5,
                              lineHeight: 1.2,
                              color: 'var(--color-text-muted)',
                            }}
                          >
                            <span
                              style={{
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {leftLabel}
                            </span>
                            <span
                              style={{
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                                textAlign: 'right',
                              }}
                            >
                              {rightLabel}
                            </span>
                          </div>
                        </div>
                      )
                    }
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  )
}
