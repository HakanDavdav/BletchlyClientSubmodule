import { CHAT_PARAM, HUT_PARAM, withSearch } from './chatDeck'

/**
 * Where back goes when this tab has no earlier entry (the site was opened right on this URL): one level up. The chat
 * steps come off one at a time (the Hut setup, the chat, then the deck), a chat on the chat page goes to its list, any
 * other page to the home page.
 */
export function parentLocation(location) {
  const params = new URLSearchParams(location.search)
  if (params.has(HUT_PARAM)) return withSearch(location, { [HUT_PARAM]: null })
  if (params.get(CHAT_PARAM)) return withSearch(location, { [CHAT_PARAM]: '' })
  if (params.has(CHAT_PARAM)) return withSearch(location, { [CHAT_PARAM]: null })
  if (location.pathname === '/chat' && params.has('actorId')) return { pathname: '/chat', search: '' }
  return { pathname: '/', search: '' }
}

/**
 * This tab has an earlier entry of the site to go back to. react-router numbers the entries in history.state.idx (0: the
 * first one); location.key would not do, as a replace on the first entry gives it a key too.
 */
export const hasEarlierEntry = () => (window.history.state?.idx ?? 0) > 0

/** One step back in the history (pages and the chat steps alike), or one level up when this tab has nothing earlier */
export function navigateBack(navigate, location) {
  if (hasEarlierEntry()) navigate(-1)
  else if (location.pathname !== '/' || location.search) navigate(parentLocation(location), { replace: true })
}
