import { normalizeCardId } from './cardOwnership'

/**
 * Kayıttan önce, backend'in slot sınırı dolduğunda hangi atamaları sileceğini aynı kurallarla hesaplar
 * (EvictActorAssignment / EvictTribeAssignment): sınır aşılırsa en eski (AssignedAt) kilitsiz atamalar,
 * sahibi kim olursa olsun silinir. Kilitli atamalar korunur.
 *
 * Dönüş: { limit, evicted, droppedCount, tooMany? } ya da silme yoksa null.
 *  - evicted: slot açmak için silinecek mevcut atamalar (en eskiden başlayarak).
 *  - droppedCount: kilitsiz mevcut atama kalmadığı için slot alamayacak yeni kart sayısı.
 *  - tooMany: tek kayıtta atanmak istenen yeni kart sayısı slot sayısını aşıyor (kilitlerden bağımsız; kayıt engellenir).
 */

const sameActor = (a, b) => a != null && b != null && String(a).toLowerCase() === String(b).toLowerCase()
const assignedTime = (assignment) => new Date(assignment.assignedAt || 0).getTime()

// Kilit senkronizasyon ekseni: sahipliği düzenleyene ait atamalar (SynchronizeAssignmentLocksAsync).
export const isOwnedByActor = (assignment, actorId) => sameActor(assignment.ownership?.actorId, actorId)

// Full-set kaldırma ekseni: tribe'dan yayılmamış ve sahipliği düzenleyene ait (ya da sahipliksiz) atamalar.
const isRemovableByEditor = (assignment, editorActorId) =>
  !assignment.sourceTribeId && (!assignment.ownership || isOwnedByActor(assignment, editorActorId))

function pickEviction({ remaining, addedCount, limit, isLocked }) {
  if (!Number.isFinite(limit)) return null
  // Tek kayıtta slot sayısından fazla yeni kart atanamaz: kilit/mevcut atama fark etmeksizin kayıt engellenir.
  if (addedCount > limit) return { limit, evicted: [], droppedCount: addedCount - limit, tooMany: true }
  const excess = remaining.length + addedCount - limit
  if (excess <= 0) return null

  const evicted = remaining
    .filter((assignment) => !isLocked(assignment))
    .sort((a, b) => assignedTime(a) - assignedTime(b))
    .slice(0, excess)

  return { limit, evicted, droppedCount: excess - evicted.length }
}

/**
 * Bot / tribe düzenleme (full-set): düzenleyenin seçmediği kendi atamaları önce kaldırılır,
 * sonra yeni kartlar eklenir ve limit aşımı oldest-first temizlenir. Düzenleyenin kendi
 * atamalarının kilit durumu kayıtla gönderilen kilit listesine göre belirlenir.
 */
export function previewFullSetEviction({
  assignments,
  limit,
  editorActorId,
  selectedCardIds,
  lockedCardIds,
  newCardCount = 0,
}) {
  const selected = new Set((selectedCardIds || []).map(normalizeCardId))
  const locked = new Set((lockedCardIds || []).map(normalizeCardId))

  const remaining = (assignments || []).filter(
    (assignment) =>
      !(isRemovableByEditor(assignment, editorActorId) && !selected.has(normalizeCardId(assignment)))
  )
  const present = new Set(remaining.map(normalizeCardId))
  const addedCount = newCardCount + [...selected].filter((id) => !present.has(id)).length

  return pickEviction({
    remaining,
    addedCount,
    limit,
    isLocked: (assignment) =>
      isOwnedByActor(assignment, editorActorId)
        ? locked.has(normalizeCardId(assignment))
        : Boolean(assignment.isLocked),
  })
}

/**
 * Kart düzenlemede bota atama (additive): mevcut atamalar korunur, eklenen kartlar sayıya katılır.
 */
export function previewAdditiveEviction({ assignments, limit, addedCount = 1 }) {
  return pickEviction({
    remaining: assignments || [],
    addedCount,
    limit,
    isLocked: (assignment) => Boolean(assignment.isLocked),
  })
}

const sameId = (a, b) => a != null && b != null && String(a).toLowerCase() === String(b).toLowerCase()
const ownershipIdOf = (assignment) => assignment.ownershipId ?? assignment.ownership?.ownershipId

/**
 * Bot / tribe oluşturma-düzenleme kaydında iki otomatik silmeyi backend sırasıyla hesaplar:
 *  1) Yeni kart yaratılırken sahiplik limiti doluysa en eski sahiplik (`ownershipTarget`) silinir ve o
 *     sahipliğe bağlı tüm atamalar (kilitli olsalar da) onunla birlikte gider.
 *  2) Slot silmesi, o atamalar çıkarıldıktan sonra kalan atamalarla hesaplanır (önce boşalan slotlar sayılır).
 *
 * Dönüş: { ownership, slot, conflict, selectedCardIds, lockedCardIds }
 *  - ownership: silinecek en eski sahiplik (yoksa null).
 *  - slot: previewFullSetEviction sonucu (silme yoksa null).
 *  - conflict: silinecek sahipliğin kartı aynı kayıtta atama için de seçiliyse true. Bu bir hata değil bilgidir:
 *    kart zaten silineceği için atanmayacak. Backend sahiplik silindikten sonra o kartı doğrulayamayacağından
 *    gönderilecek `selectedCardIds` / `lockedCardIds` o kart çıkarılmış hâlde döner (slot hesabı da onlarla yapılır).
 */
export function previewSaveEviction({ ownershipTarget, assignments, selectedCardIds, lockedCardIds, ...slotParams }) {
  const targetOwnershipId = ownershipTarget?.ownershipId
  const targetCardId = ownershipTarget ? normalizeCardId(ownershipTarget) : null
  const notTarget = (id) => normalizeCardId(id) !== targetCardId
  const conflict = targetCardId != null && (selectedCardIds || []).some((id) => !notTarget(id))
  const selected = targetCardId != null ? (selectedCardIds || []).filter(notTarget) : selectedCardIds
  const locked = targetCardId != null ? (lockedCardIds || []).filter(notTarget) : lockedCardIds

  const remaining = targetOwnershipId
    ? (assignments || []).filter((assignment) => !sameId(ownershipIdOf(assignment), targetOwnershipId))
    : assignments

  return {
    ownership: ownershipTarget || null,
    slot: previewFullSetEviction({
      ...slotParams,
      assignments: remaining,
      selectedCardIds: selected,
      lockedCardIds: locked,
    }),
    conflict,
    selectedCardIds: selected,
    lockedCardIds: locked,
  }
}

/**
 * Kayıtla bota/klana atanan kartların adları (slot silme notunda mini kart olarak gösterilir):
 * yeni yaratılan kart + seçili olup henüz atanmamış sahip olunan kartlar (seçim sırasıyla).
 */
export function listAddedCardNames({ ownedCards, assignments, selectedCardIds, newCardName }) {
  const present = new Set((assignments || []).map((assignment) => normalizeCardId(assignment)))
  const names = newCardName ? [newCardName] : []
  for (const id of selectedCardIds || []) {
    const cardId = normalizeCardId(id)
    if (present.has(cardId)) continue
    const owned = (ownedCards || []).find((item) => normalizeCardId(item) === cardId)
    const name = owned?.card?.cardName ?? owned?.cardName
    if (name) names.push(name)
  }
  return names
}
