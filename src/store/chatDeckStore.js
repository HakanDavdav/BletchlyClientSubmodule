import { create } from 'zustand'

// Chat unread counts, populated and kept live by UserAlertsSignalBundle / UserAlertSignal over /hubs/user-alerts.
const useChatDeckStore = create((set) => ({
  totalChatUnreadCount: 0,
  unreadByRoom: {},
  setTotalChatUnreadCount: (count) => set({ totalChatUnreadCount: Math.max(0, count ?? 0) }),
  setRoomUnread: (roomId, count) =>
    set((state) => {
      if (!roomId) return {}
      const nextMap = { ...state.unreadByRoom, [roomId]: Math.max(0, count ?? 0) }
      return {
        unreadByRoom: nextMap,
      }
    }),
  applyUserAlert: (alert) => {
    if (!alert || alert.alertKind !== 'chat_unread') return
    set((state) => {
      const nextMap = { ...state.unreadByRoom }
      if (alert.roomId) {
        if (typeof alert.chatUnreadCount === 'number') {
          nextMap[alert.roomId] = alert.chatUnreadCount
        }
      }
      const nextTotal =
        typeof alert.totalChatUnreadCount === 'number'
          ? Math.max(0, alert.totalChatUnreadCount)
          : Object.values(nextMap).reduce((acc, c) => acc + (c || 0), 0)

      return {
        unreadByRoom: nextMap,
        totalChatUnreadCount: nextTotal,
      }
    })
  },
}))

export default useChatDeckStore
