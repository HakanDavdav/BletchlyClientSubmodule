import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import useIsMobile from '../../hooks/useIsMobile'
import useChatNavigation from '../../hooks/useChatNavigation'
import useAuthStore from '../../store/authStore'
import ChatPage from '../../pages/chat/ChatPage'
import { PageTopDock, PageTopDockProvider } from './PageTopDock'
import './CenterDeck.css'

/**
 * The page and the chat over it; the Hut setup opens over the chat. The bar on top does what its back button does: it
 * takes the top layer off (the setup, then the chat).
 */
export default function CenterDeck({ children, enabled }) {
  const { t } = useTranslation()
  const isMobile = useIsMobile()
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn)
  const chatNav = useChatNavigation()
  const [chatMounted, setChatMounted] = useState(false)

  const canUseDeck = enabled && !isMobile && isLoggedIn
  // Open while the URL has ?chat: back, links and page changes open and close it like any other step
  const isOpen = canUseDeck && chatNav.deckOpen

  useEffect(() => {
    if (isOpen) setChatMounted(true)
  }, [isOpen])

  if (!canUseDeck) return children

  return (
    <div className={`center-deck${isOpen ? ' is-chat-open' : ''}`}>
      <div className="center-deck__card center-deck__card--page">
        <PageTopDockProvider>
          <PageTopDock
            onToggle={() => chatNav.openDeck()}
            isOpen={isOpen}
            openLabel={t('chat.open_deck')}
            closeLabel={t('chat.close_deck')}
          />
          <div className="center-deck__content" inert={isOpen ? '' : undefined}>{children}</div>
        </PageTopDockProvider>
      </div>

      <div
        className="center-deck__card center-deck__card--chat"
        aria-hidden={!isOpen}
        inert={!isOpen ? '' : undefined}
      >
        <PageTopDockProvider>
          <PageTopDock
            onToggle={chatNav.back}
            isOpen={isOpen}
            openLabel={t('chat.open_deck')}
            closeLabel={chatNav.hutSetup ? t('common.go_back') : t('chat.close_deck')}
            handleTabIndex={isOpen ? 0 : -1}
            showHint={false}
            inset
          />
          <div className="center-deck__content" inert={!isOpen ? '' : undefined}>
            {chatMounted && <ChatPage embedded isOpen={isOpen} />}
          </div>
        </PageTopDockProvider>
      </div>
    </div>
  )
}
