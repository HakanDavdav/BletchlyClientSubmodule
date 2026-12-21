import { create } from 'zustand'

// The current Hut session; reset whenever the user leaves a room.
const initialSession = {
  status: 'idle', // idle | connecting | connected
  roomId: null,
  scopeType: null,
  scopeId: null,
  title: null,
  peerActorId: null,
  canModerate: false,
  participants: [],
  micEnabled: true,
  isScreenSharing: false,
  screenShare: null, // { identity, track } of the share on stage
  outgoingInvites: {}, // inviteId -> { inviteeId, status }
}

export const roomPreviewKey = (scopeType, scopeId) => `${scopeType}:${scopeId}`

const useRoomStore = create((set) => ({
  ...initialSession,
  incomingInvites: [],
  previews: {},
  isViewOpen: false,
  onboarding: null, // { resume } while the Hut onboarding modal is open (a chat call's setup is in the URL: &hut=setup)
  onboardingAfterCall: false,

  beginSession: ({ roomId, scopeType, scopeId, title, peerActorId, canModerate }) =>
    set({ ...initialSession, status: 'connecting', roomId, scopeType, scopeId, title, peerActorId, canModerate }),
  endSession: () => set({ ...initialSession, isViewOpen: false }),
  setStatus: (status) => set({ status }),
  setParticipants: (participants) => set({ participants }),
  setMicEnabled: (micEnabled) => set({ micEnabled }),
  setScreenSharing: (isScreenSharing) => set({ isScreenSharing }),
  setScreenShare: (screenShare) => set({ screenShare }),

  addOutgoingInvite: (inviteId, inviteeId) =>
    set((state) => ({ outgoingInvites: { ...state.outgoingInvites, [inviteId]: { inviteeId, status: 'Pending' } } })),
  setOutgoingInviteStatus: (inviteId, status) =>
    set((state) =>
      state.outgoingInvites[inviteId]
        ? { outgoingInvites: { ...state.outgoingInvites, [inviteId]: { ...state.outgoingInvites[inviteId], status } } }
        : {}
    ),

  setIncomingInvites: (incomingInvites) => set({ incomingInvites }),
  addIncomingInvite: (invite) =>
    set((state) =>
      state.incomingInvites.some((item) => item.inviteId === invite.inviteId)
        ? {}
        : { incomingInvites: [...state.incomingInvites, invite] }
    ),
  removeIncomingInvite: (inviteId) =>
    set((state) => ({ incomingInvites: state.incomingInvites.filter((item) => item.inviteId !== inviteId) })),

  setPreview: (preview) =>
    set((state) => {
      const key = roomPreviewKey(preview.scopeType, preview.scopeId)
      const previews = { ...state.previews }
      if (preview.active) previews[key] = preview
      else delete previews[key]
      return { previews }
    }),
  setPreviews: (list) =>
    set((state) => {
      const previews = { ...state.previews }
      list.forEach((preview) => {
        previews[roomPreviewKey(preview.scopeType, preview.scopeId)] = preview
      })
      return { previews }
    }),

  openView: () => set({ isViewOpen: true }),
  closeView: () => set({ isViewOpen: false }),

  requestOnboarding: (onboarding) => set({ onboarding }),
  closeOnboarding: () => set({ onboarding: null }),
  setOnboardingAfterCall: (onboardingAfterCall) => set({ onboardingAfterCall }),
}))

export default useRoomStore
