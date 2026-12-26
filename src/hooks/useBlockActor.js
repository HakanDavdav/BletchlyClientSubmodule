import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import { actorApi } from '../api/actorApi'
import { clearInitialApiCache } from '../api/axios'
import useMyEntitiesStore from '../store/myEntitiesStore'

// Queries whose answer depends on whom the viewer blocked
const BLOCK_DEPENDENT_QUERIES = [
  'actorProfile',
  'blocked-actors',
  'cache',
  'contentitem',
  'entryEntries',
  'feed',
  'follow-list',
  'post',
  'post-entries',
  'profile-entries',
  'profile-favourites',
  'profile-likes',
  'profile-posts',
  'search',
  'searchSuggestions',
  'tribe-posts',
]

/** Blocks or unblocks an actor ({ actorId, profileName }) and refreshes what the block hides or shows. */
export default function useBlockActor() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()

  const mutation = useMutation({
    mutationFn: ({ actor, blocked }) =>
      blocked ? actorApi.block(actor.actorId) : actorApi.unblock(actor.actorId),
    meta: { showErrorToast: true },
    onSuccess: (_res, { actor, blocked }) => {
      toast.success(t(blocked ? 'block.done' : 'block.undone', { name: actor.profileName }))
      clearInitialApiCache()
      BLOCK_DEPENDENT_QUERIES.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }))
      useMyEntitiesStore.getState().fetchMyFollowData()
    },
  })

  return {
    isPending: mutation.isPending,
    blockActor: (actor, options) => mutation.mutate({ actor, blocked: true }, options),
    unblockActor: (actor) => mutation.mutate({ actor, blocked: false }),
  }
}
