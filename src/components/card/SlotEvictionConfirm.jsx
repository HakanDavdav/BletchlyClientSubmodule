import { useTranslation } from 'react-i18next'
import ConfirmModal from '../common/ConfirmModal'
import CardEvictionModal from './CardEvictionModal'
import useMyEntitiesStore from '../../store/myEntitiesStore'

/**
 * Slot sınırı dolu bir bot/tribe'a atama yapılırken otomatik kaldırılacak atamayı gösteren onay penceresi.
 * `eviction` (utils/cardEviction.js çıktısı) null ise hiçbir şey açılmaz.
 *  - Silinecek mevcut atama varsa kartı odak önizlemesiyle gösterir.
 *  - Yalnızca slot alamayacak yeni kartlar varsa (hepsi kilitli) büyük kart olmadan, "kilidini aç" uyarısı gösterilir
 *    (`hint` verilmediyse; verilmişse sade ConfirmModal).
 * `hint` / `notes` ile ipucu ve ek satırlar çağıran tarafça özelleştirilebilir.
 * `ownership` (silinecek en eski sahiplik, yeni kart yaratılırken limit doluysa) verilirse sahiplik silmesi de
 * aynı pencerede gösterilir: ikisi birlikteyse yan yana (sol sahiplik, sağ atama), tek başınaysa ortalı.
 * `target`: 'bot' | 'tribe' — slot ipucunda hangi varlığın slotlarının dolduğunu söyler.
 * `addedCardNames`: bu kayıtla atanan kartların adları (slot notunda mini kartlar olarak görünür).
 * `newCardName`: sahipliğin silinmesine yol açan, yaratılan kartın adı (notun sağında küçük kart olarak görünür).
 * `ownershipSelected`: silinecek kart aynı kayıtta atama için de seçilmişti; atanmayacağı notu eklenir.
 */
export default function SlotEvictionConfirm({
  eviction,
  ownership,
  ownershipSelected = false,
  newCardName,
  addedCardNames,
  target = 'bot',
  hint,
  notes = [],
  confirmText,
  onClose,
  onConfirm,
  isLoading = false,
}) {
  const { t } = useTranslation()
  const ownershipLimit = useMyEntitiesStore((s) => s.mySettings?.cardOwnershipLimit) || 10
  const first = eviction?.evicted?.[0]
  const extraCount = (eviction?.evicted?.length || 0) - 1

  const allNotes = [...notes]
  if (eviction?.droppedCount > 0 && !eviction.tooMany) {
    allNotes.push(
      t('card.evict_slot_dropped_hint', { limit: eviction.limit, count: eviction.droppedCount })
    )
  }

  // `hint` verilmediyse slot uyarısı kırmızı not olarak kurulur: durum cümlesi + atanan kartlar mini kart olarak.
  const composedNotes = first
    ? [
        {
          text:
            extraCount > 0
              ? t(`card.evict_slot_hint_${target}_multi`, { limit: eviction.limit, count: eviction.evicted.length })
              : t(`card.evict_slot_hint_${target}`, { limit: eviction.limit }),
          cardNames: addedCardNames,
        },
      ]
    : []

  // Yeni kartların hepsine yetecek kadar kilitsiz atama yoksa (ya da hiç yoksa) kayıt engellenir: hiçbir şey silinmez.
  const blockedBySlots = eviction?.droppedCount > 0 && hint === undefined

  const slotPanel = first && !blockedBySlots
    ? {
        label: t('card.evict_slot_label'),
        items: eviction.evicted,
        notes: hint === undefined ? [...composedNotes, ...allNotes] : allNotes,
        hint,
      }
    : null
  // Slot dolu ve kilitsiz atama yetmiyorsa yeni kartlar atanamaz. Büyük kart olmadan, yalnızca bu uyarı gösterilir; onay butonu yoktur.
  const lockedPanel =
    blockedBySlots
      ? {
          label: t('card.evict_slot_locked_label'),
          cardless: true,
          notes: [
            {
              text: t(`card.evict_slot_${eviction.tooMany ? 'too_many' : 'locked'}_${target}`, { limit: eviction.limit }),
              cardNames: addedCardNames,
            },
            t(`card.evict_slot_${eviction.tooMany ? 'too_many' : 'locked'}_tip`),
          ],
        }
      : null
  const slotSide = slotPanel || lockedPanel
  const ownershipPanel = ownership
    ? {
        label: t('card.evict_owned_label'),
        items: [ownership],
        notes: [
          { text: t('card.evict_owned_assignments', { limit: ownershipLimit }), cardName: newCardName },
          ...(ownershipSelected ? [t('card.evict_owned_selected_note')] : []),
          ...(slotSide ? [] : allNotes),
        ],
      }
    : null
  const primary = ownershipPanel || slotSide
  const secondary = ownershipPanel && slotSide ? slotSide : undefined

  return (
    <>
      <CardEvictionModal
        isOpen={Boolean(primary)}
        onClose={onClose}
        onConfirm={onConfirm}
        label={primary?.label}
        items={primary?.items}
        notes={primary?.notes}
        hint={primary?.hint}
        cardless={primary?.cardless}
        secondary={secondary}
        confirmText={confirmText ?? t('card.evict_confirm_save')}
        blocked={Boolean(lockedPanel)}
        isLoading={isLoading}
      />
      <ConfirmModal
        isOpen={Boolean(eviction) && !primary}
        onClose={onClose}
        onConfirm={onConfirm}
        title={t('card.evict_slot_dropped_title')}
        warning={allNotes.join(' ')}
        confirmText={confirmText ?? t('card.evict_confirm_save')}
        confirmVariant="danger"
        isLoading={isLoading}
      />
    </>
  )
}
