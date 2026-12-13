import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { personalityCardApi } from '../api/personalityCardApi'
import useAuthStore from '../store/authStore'
import useMyEntitiesStore from '../store/myEntitiesStore'

/**
 * Sahiplik limiti dolduğunda backend'in otomatik sileceği kartı (en eski AcquiredAt) döndürür.
 * Mağazadaki myCards yalnızca kart id'leri taşıdığından, ad/görsel/atama sayısı için
 * `owned-cards` endpoint'inin tam verisi kullanılır.
 */
export default function useOldestOwnedCard(enabled) {
  const actorId = useAuthStore((s) => s.actorId)
  const { data: ownedCards } = useQuery({
    queryKey: ['myPersonalityCards', actorId],
    queryFn: () => personalityCardApi.getOwnedCards(actorId).then((res) => res.data?.data || []),
    enabled: Boolean(actorId && enabled),
  })

  return useMemo(() => {
    if (!ownedCards || ownedCards.length === 0) return null
    return [...ownedCards].sort(
      (a, b) => new Date(a.acquiredAt || 0).getTime() - new Date(b.acquiredAt || 0).getTime()
    )[0]
  }, [ownedCards])
}

/**
 * Yeni kart yaratılan kayıtlarda (bot/tribe oluştur-düzenle) sahiplik limiti doluysa silinecek en eski
 * sahipliği döndürür; limit dolu değilse ya da kart yaratılmıyorsa null. Limit dolunca veri önceden yüklenir.
 */
export function useOwnershipEvictionTarget(isCreatingCard) {
  const ownedCount = useMyEntitiesStore((s) => (s.myCards || []).length)
  const limit = useMyEntitiesStore((s) => s.mySettings?.cardOwnershipLimit) || 10
  const oldest = useOldestOwnedCard(ownedCount >= limit)
  return isCreatingCard && ownedCount >= limit ? oldest : null
}
