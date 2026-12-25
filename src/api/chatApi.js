import api from './axios'

export const chatApi = {
  loadMessageRoomList: (page = 1) => api.get('/chat/list', { params: { page } }),
  initializeDirectMessageRoom: (targetActorId, content, replyToChatMessageId = null) =>
    api.post(`/chat/direct/${targetActorId}`, { content, replyToChatMessageId }),
  loadMessageRoomMessages: (roomId, page = 1) => api.get(`/chat/rooms/${roomId}`, { params: { page } }),
  sendMessage: (roomId, content, replyToChatMessageId = null) =>
    api.post(`/chat/rooms/${roomId}`, { content, replyToChatMessageId }),
  loadTribeMessageRoomMessages: (tribeId, page = 1) => api.get(`/chat/tribes/${tribeId}`, { params: { page } }),
  initializeTribeMessageRoom: (tribeId, content, replyToChatMessageId = null) =>
    api.post(`/chat/tribes/${tribeId}`, { content, replyToChatMessageId }),
  updateGroup: (groupId, { name, imageUrl }) => api.put(`/chat/groups/${groupId}`, { name, imageUrl }),
  leaveGroup: (groupId) => api.post(`/chat/groups/${groupId}/leave`),
  loadUsers: (query = '', page = 1) =>
    api.get('/chat/users', { params: { query, page } }),
  markRead: (roomId) => api.post(`/chat/rooms/${roomId}/read`),
  toggleFavorite: (messageId) => api.post(`/chat/messages/${messageId}/favorite`),
  deleteMessage: (messageId) => api.delete(`/chat/messages/${messageId}`),
  pinMessage: (messageId) => api.post(`/chat/messages/${messageId}/pin`),
}

export default chatApi
