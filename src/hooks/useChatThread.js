import { useMemo } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'

/**
 * A chat's messages: the server pages them from the newest back, the thread holds them in reading order.
 * loadPage(page) is the request; the other options go to the query.
 */
export default function useChatThread({ loadPage, ...options }) {
  const query = useInfiniteQuery({
    queryFn: ({ pageParam }) => loadPage(pageParam).then((response) => response.data?.data || null),
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => (lastPage?.hasMore ? allPages.length + 1 : undefined),
    ...options,
  })

  const thread = useMemo(() => {
    const pages = query.data?.pages
    if (!pages?.length) return null
    // Messages written since the first page loaded move the later pages along: they repeat some of it
    const messages = new Map()
    ;[...pages].reverse().forEach((page) =>
      page?.messages?.forEach((message) => messages.set(message.chatMessageId, message))
    )
    return { ...pages[0], messages: [...messages.values()] }
  }, [query.data])

  return { thread, query }
}
