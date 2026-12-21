import { useLocation, useNavigate } from 'react-router-dom'
import { CHAT_PARAM, HUT_PARAM, HUT_SETUP, withSearch } from '../utils/chatDeck'
import { navigateBack } from '../utils/backNavigation'

/**
 * The chat deck, the chat picked in it and the Hut setup live in the URL (?chat=<actorId>, &hut=setup), so each step is
 * a history entry and back leaves it like a page. chatDepth (history state) counts the entries since the deck was opened
 * in this tab, so closing the deck goes back past all of them at once; after a direct entry there is none to go back to.
 */
export default function useChatNavigation() {
  const location = useLocation()
  const navigate = useNavigate()
  const params = new URLSearchParams(location.search)
  const depth = location.state?.chatDepth

  const push = (changes) => navigate(withSearch(location, changes), { state: depth ? { chatDepth: depth + 1 } : null })
  const replace = (changes) => navigate(withSearch(location, changes), { replace: true, state: location.state })

  return {
    deckOpen: params.has(CHAT_PARAM),
    hutSetup: params.get(HUT_PARAM) === HUT_SETUP,
    openDeck: (actorId = '') => navigate(withSearch(location, { [CHAT_PARAM]: actorId }), { state: { chatDepth: 1 } }),
    closeDeck: () =>
      depth ? navigate(-depth) : replace({ [CHAT_PARAM]: null, [HUT_PARAM]: null }),
    push,
    replace,
    openHutSetup: () => push({ [HUT_PARAM]: HUT_SETUP }),
    back: () => navigateBack(navigate, location),
  }
}
