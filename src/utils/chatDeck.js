const DECK_DISABLED_PREFIXES = [
  '/hierarchy',
  '/card-hierarchy',
  '/memory-map',
  '/login',
  '/register',
  '/init-profile',
  '/chat',
]

/**
 * URL params of the chat steps: ?chat is the chat deck, &room=<roomId> a chat (private or group) opened in the deck or on
 * the chat page. ?chat=<actorId> (?actorId= on the chat page) is a person whose room is not known: nobody has written
 * yet. &group=<groupId> is read as &room, for links from before. &hut=setup is the Hut setup in a chat.
 */
export const CHAT_PARAM = 'chat'
export const GROUP_PARAM = 'group'
export const ROOM_PARAM = 'room'
export const HUT_PARAM = 'hut'
export const HUT_SETUP = 'setup'

export function isChatDeckEligible(pathname) {
  return !DECK_DISABLED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
}

/** The location with some search params set; null removes one */
export function withSearch(location, changes) {
  const params = new URLSearchParams(location.search)
  Object.entries(changes).forEach(([key, value]) => (value === null ? params.delete(key) : params.set(key, value)))
  const search = params.toString()
  return { pathname: location.pathname, search: search ? `?${search}` : '' }
}
