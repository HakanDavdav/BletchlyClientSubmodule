import api from './axios'

// Hut voice rooms (backend: RoomController, api/rooms)
export const roomApi = {
  startChatCall: (targetActorId) => api.post(`/rooms/chat/${targetActorId}/call`),
  joinTribeRoom: (tribeId) => api.post(`/rooms/tribe/${tribeId}/join`),
  startGroupCall: (groupId) => api.post(`/rooms/groups/${groupId}/call`),
  invite: (roomId, inviteeActorId) => api.post(`/rooms/${roomId}/invites/${inviteeActorId}`),
  acceptInvite: (inviteId) => api.post(`/rooms/invites/${inviteId}/accept`),
  declineInvite: (inviteId) => api.post(`/rooms/invites/${inviteId}/decline`),
  cancelInvite: (inviteId) => api.post(`/rooms/invites/${inviteId}/cancel`),
  removeParticipant: (roomId, targetActorId) => api.post(`/rooms/${roomId}/participants/${targetActorId}/remove`),
  muteParticipant: (roomId, targetActorId) => api.post(`/rooms/${roomId}/participants/${targetActorId}/mute`),
  completeOnboarding: () => api.post('/rooms/onboarding'),
}

export default roomApi
