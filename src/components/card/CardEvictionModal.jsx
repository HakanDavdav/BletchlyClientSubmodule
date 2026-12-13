import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, ArrowDown, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import ModalPortal from '../common/ModalPortal'
import PersonalityCard from './PersonalityCard'

const MAX_MINI_CARDS = 4
// Üst üste binen destede her sonraki kartın görünen payı (kart genişliğine oranla).
const STACK_VISIBLE = 0.45

/**
 * Otomatik silinecek kartı (sahiplik veya slot ataması) odak önizlemesiyle gösteren onay penceresi.
 * Avatar lightbox ile aynı arka plan blur'unu kullanır; sağ üstte X, ortada silinecek kart,
 * kartın hemen üstünde etiket + kart adı, altında not/ipucu ve onay butonları yer alır (tek ve çift blokta aynı).
 * `notes` öğeleri metin ya da { text, cardName | cardNames } olabilir; kart adları cümlenin altında, aşağı oktan sonra küçük kartlar olarak dizilir.
 * `items` (panel alanı): silinecek birden fazla kart varsa hepsi aynı blokta, kart destesi gibi üst üste binen
 * şekilde gösterilir (üzerine gelinen kart öne çıkar); tek kart için `item` yeterlidir.
 * `cardless` (panel alanı): büyük kart gösterilmeyen, yalnızca etiket + notlardan oluşan panel (silinecek kart yokken).
 * `secondary` ({ label, item, notes, hint, cardless }) verilirse iki silme yan yana gösterilir (sol: ana, sağ: ikincil);
 * her panelin etiketi/kart adı kendi kartının üstünde durur ve onay butonları ortak kalır.
 */
export default function CardEvictionModal({
  isOpen,
  onClose,
  onConfirm,
  label,
  intro,
  item,
  items,
  notes = [],
  hint,
  cardless = false,
  secondary,
  confirmText,
  blocked = false,
  isLoading = false,
}) {
  const { t } = useTranslation()
  const open = Boolean(isOpen)
  const nameOf = (panelItem) => panelItem?.card?.cardName || panelItem?.cardName || ''
  const itemsOf = (panel) => panel.items ?? (panel.item ? [panel.item] : [])
  const dual = Boolean(secondary)

  useEffect(() => {
    if (!open) return undefined
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') onClose()
    }
    const closeOnBack = (event) => {
      event.preventDefault()
      onClose()
    }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', closeOnEscape)
    window.addEventListener('app-back-navigation', closeOnBack)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', closeOnEscape)
      window.removeEventListener('app-back-navigation', closeOnBack)
    }
  }, [open, onClose])

  return (
    <ModalPortal>
      <AnimatePresence>
        {open && (
          <motion.div
            key="card-evict-modal"
            className="image-lightbox-backdrop card-evict-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={label}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            onClick={onClose}
          >
            <button
              type="button"
              className="image-lightbox-close"
              aria-label={t('common.close')}
              title={t('common.close')}
              onClick={(event) => {
                event.stopPropagation()
                onClose()
              }}
            >
              <X size={24} strokeWidth={2.2} />
            </button>

            <motion.div
              className={`card-evict-body${dual ? ' card-evict-body--dual' : ''}`}
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ type: 'spring', stiffness: 340, damping: 32, mass: 0.85 }}
              onClick={(event) => event.stopPropagation()}
            >
              {intro && <p className="card-evict-note">{intro}</p>}

              <div className="card-evict-panels">
                {[{ label, item, items, notes, hint, cardless }, secondary].filter(Boolean).map((panel, index) => {
                  const panelItems = itemsOf(panel)
                  return (
                  <div key={index} className="card-evict-panel">
                    <div className="card-evict-panel-head">
                      <AlertTriangle size={16} className="card-evict-header-icon" />
                      <span className="card-evict-label">{panel.label}</span>
                      <span className="card-evict-panel-title">{panelItems.map(nameOf).join(' · ')}</span>
                    </div>
                    {!panel.cardless && panelItems.length > 1 && (
                      <div
                        className="card-evict-stack"
                        style={{ '--stack-width': `${100 / (1 + (panelItems.length - 1) * STACK_VISIBLE)}%` }}
                      >
                        {panelItems.map((stackItem, i) => (
                          <div
                            key={stackItem.assignmentId ?? stackItem.ownershipId ?? i}
                            className="card-evict-stack__item"
                            style={{
                              '--stack-count': panelItems.length,
                              '--stack-rotation': `${((i / (panelItems.length - 1)) * 2 - 1) * 6}deg`,
                              '--stack-z': panelItems.length - Math.abs(i - (panelItems.length - 1) / 2),
                            }}
                          >
                            <PersonalityCard card={stackItem} interactive={false} showMark={false} />
                          </div>
                        ))}
                      </div>
                    )}
                    {!panel.cardless && panelItems.length <= 1 && (
                      <div className="card-evict-card">
                        {panelItems[0] ? (
                          <PersonalityCard card={panelItems[0]} interactive={false} showMark={false} />
                        ) : (
                          <div className="card-evict-loading">{t('common.loading')}</div>
                        )}
                      </div>
                    )}
                    {(panel.notes || []).map((note) => {
                      const text = typeof note === 'string' ? note : note.text
                      const names = typeof note === 'string' ? [] : (note.cardNames ?? (note.cardName ? [note.cardName] : []))
                      return (
                        <div key={text} className="card-evict-note-group">
                          <p className="card-evict-note card-evict-note--danger">{text}</p>
                          {names.length > 0 && (
                            <div className="card-evict-minicards">
                              <ArrowDown size={20} className="card-evict-minicards__arrow" aria-hidden="true" />
                              <div className="card-evict-minicards__row">
                                {names.slice(0, MAX_MINI_CARDS).map((name) => (
                                  <span key={name} className="card-evict-minicard" aria-label={name}>
                                    <span className="card-evict-minicard__title">{name}</span>
                                    <span className="card-evict-minicard__line" />
                                    <span className="card-evict-minicard__line card-evict-minicard__line--short" />
                                    <span className="card-evict-minicard__tags">
                                      <span />
                                      <span />
                                      <span />
                                    </span>
                                  </span>
                                ))}
                                {names.length > MAX_MINI_CARDS && (
                                  <span className="card-evict-note card-evict-note--danger">
                                    +{names.length - MAX_MINI_CARDS}
                                  </span>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    })}
                    {panel.hint && <p className="card-evict-note">{panel.hint}</p>}
                  </div>
                  )
                })}
              </div>

              <div className="card-evict-actions">
                <button type="button" className="btn btn-outline" onClick={onClose} disabled={isLoading}>
                  {t('common.cancel')}
                </button>
                {!blocked && (
                  <button
                    type="button"
                    className="btn btn-primary card-evict-confirm"
                    onClick={onConfirm}
                    disabled={isLoading || (!itemsOf({ item, items }).length && !cardless) || (dual && !itemsOf(secondary).length && !secondary.cardless)}
                  >
                    {confirmText}
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </ModalPortal>
  )
}
