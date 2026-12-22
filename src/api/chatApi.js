import api from './axios'

export const chatApi = {
  loadConversations: (page = 1) => api.get('/chat/conversations', { params: { page } }),
  loadThread: (targetActorId, page = 1) =>
    api.get(`/chat/thread/${targetActorId}`, { params: { page } }),
  loadHutThread: (roomId, page = 1) => api.get(`/chat/hut/${roomId}`, { params: { page } }),
  sendHutMessage: (roomId, content, replyToChatMessageId = null) =>
    api.post(`/chat/hut/${roomId}`, { content, replyToChatMessageId }),
  loadGroupThread: (groupId, page = 1) => api.get(`/chat/groups/${groupId}`, { params: { page } }),
  sendGroupMessage: (groupId, content, replyToChatMessageId = null) =>
    api.post(`/chat/groups/${groupId}`, { content, replyToChatMessageId }),
  markGroupRead: (groupId) => api.post(`/chat/groups/${groupId}/read`),
  updateGroup: (groupId, { name, imageUrl }) => api.put(`/chat/groups/${groupId}`, { name, imageUrl }),
  leaveGroup: (groupId) => api.post(`/chat/groups/${groupId}/leave`),
  loadUsers: (query = '', page = 1) =>
    api.get('/chat/users', { params: { query, page } }),
  markRead: (targetActorId) => api.post(`/chat/read/${targetActorId}`),
  getUnreadCount: () => api.get('/chat/unread-count'),
  toggleFavorite: (messageId) => api.post(`/chat/messages/${messageId}/favorite`),
  deleteMessage: (messageId) => api.delete(`/chat/messages/${messageId}`),
  pinMessage: (messageId) => api.post(`/chat/messages/${messageId}/pin`),
}

export default chatApi
