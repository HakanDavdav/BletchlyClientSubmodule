import { useLocation, useNavigate } from 'react-router-dom'
import { CHAT_PARAM, GROUP_PARAM, HUT_PARAM, HUT_SETUP, ROOM_PARAM, withSearch } from '../utils/chatDeck'
import { navigateBack } from '../utils/backNavigation'

/**
 * The chat deck, the chat picked in it and the Hut setup live in the URL (?chat, &room=<roomId>, &hut=setup). The deck and the
 * setup, over the deck or straight over a page, are layers: each is a history entry and back takes the top one off. chatDepth (history state) counts the
 * entries since the deck was opened in this tab, so the top bar's chat button (closeDeck) goes back past all of them at
 * once; after a direct entry there is none to go back to.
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
    // A person's chat opens by its room when there is one, otherwise by the person
    openDeck: (actorId = '', roomId = null) =>
      navigate(
        withSearch(location, { [CHAT_PARAM]: roomId ? '' : actorId, [ROOM_PARAM]: roomId, [GROUP_PARAM]: null, [HUT_PARAM]: null }),
        { state: { chatDepth: 1 } }
      ),
    closeDeck: () =>
      depth ? navigate(-depth) : replace({ [CHAT_PARAM]: null, [ROOM_PARAM]: null, [GROUP_PARAM]: null, [HUT_PARAM]: null }),
    push,
    replace,
    openHutSetup: () => push({ [HUT_PARAM]: HUT_SETUP }),
    back: () => navigateBack(navigate, location),
  }
}
