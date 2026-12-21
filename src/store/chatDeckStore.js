import { create } from 'zustand'
import chatApi from '../api/chatApi'

// Chat unread counts. Whether the chat deck is open, and on which chat, is in the URL (hooks/useChatNavigation).
const useChatDeckStore = create((set, get) => ({
  totalChatUnreadCount: 0,
  unreadByConversation: {},
  setTotalChatUnreadCount: (count) => set({ totalChatUnreadCount: Math.max(0, count ?? 0) }),
  setConversationUnread: (conversationId, count) =>
    set((state) => {
      if (!conversationId) return {}
      const nextMap = { ...state.unreadByConversation, [conversationId]: Math.max(0, count ?? 0) }
      return {
        unreadByConversation: nextMap,
      }
    }),
  applyUserAlert: (alert) => {
    if (!alert || alert.alertKind !== 'chat_unread') return
    set((state) => {
      const nextMap = { ...state.unreadByConversation }
      if (alert.conversationId) {
        if (typeof alert.chatUnreadCount === 'number') {
          nextMap[alert.conversationId] = alert.chatUnreadCount
        }
      }
      const nextTotal =
        typeof alert.totalChatUnreadCount === 'number'
          ? Math.max(0, alert.totalChatUnreadCount)
          : Object.values(nextMap).reduce((acc, c) => acc + (c || 0), 0)

      return {
        unreadByConversation: nextMap,
        totalChatUnreadCount: nextTotal,
      }
    })
  },
  fetchInitialUnreadCount: async () => {
    try {
      const res = await chatApi.getUnreadCount()
      const count = res.data?.data ?? 0
      set({ totalChatUnreadCount: Math.max(0, count) })
    } catch {
      // Ignore initial unread fetch failure gracefully
    }
  },
}))

export default useChatDeckStore
