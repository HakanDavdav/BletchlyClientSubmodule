import { useInfiniteQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import ActorMinimalCard from './ActorMinimalCard'
import { actorApi } from '../../api/actorApi'
import useBlockActor from '../../hooks/useBlockActor'

const PAGE_SIZE = 10

/** The actors the user blocked, each with a button that ends the block. */
export default function BlockedActorList() {
  const { t } = useTranslation()
  const { unblockActor, isPending } = useBlockActor()
  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ['blocked-actors'],
    queryFn: ({ pageParam }) => actorApi.getBlockedActors(pageParam).then((r) => r.data?.data || []),
    initialPageParam: 1,
    getNextPageParam: (lastPage, pages) => (lastPage.length === PAGE_SIZE ? pages.length + 1 : undefined),
    meta: { showErrorToast: true },
  })
  const actors = data?.pages.flat() || []

  if (isLoading) return <div className="spinner spinner-md" />
  if (actors.length === 0) return <p className="text-muted">{t('block.list_empty')}</p>

  return (
    <>
      <div className="minimal-card-list">
        {actors.map((actor) => (
          <div key={actor.actorId} className="lb-card blocked-actor-row">
            <div className="blocked-actor-row__actor">
              <ActorMinimalCard actor={actor} showHierarchyBtn={false} showMemoryMapBtn={false} />
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={isPending}
              onClick={() => unblockActor(actor)}
            >
              {t('block.unblock')}
            </button>
          </div>
        ))}
      </div>
      {hasNextPage && (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          disabled={isFetchingNextPage}
          onClick={() => fetchNextPage()}
        >
          {t('block.show_more')}
        </button>
      )}
    </>
  )
}
