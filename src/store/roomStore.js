import { create } from 'zustand'
import { isMobileViewport } from '../hooks/useIsMobile'
import { readNoiseSuppression } from '../utils/noiseSuppression'

// The current Hut session; reset whenever the user leaves a room.
const initialSession = {
  status: 'idle', // idle | connecting | connected
  roomId: null,
  scopeType: null,
  scopeId: null,
  messageRoomId: null, // where what is written in the Hut goes
  title: null,
  peerActorId: null,
  canModerate: false,
  participants: [],
  micEnabled: true,
  isDeafened: false, // headphones off: this user hears nobody
  isSpeakerOn: false, // the call's sound on the loudspeaker (Android app only)
  isScreenSharing: false,
  screenShares: [], // { identity, name, imageUrl, isLocal, track } of every shared screen, in the order they started
  watchedShareIdentity: null, // the screen in front of the deck; only it plays
  outgoingInvites: {}, // inviteId -> { inviteeId, status }
  isBarMinimized: false, // the voice bar folded to its Hut mark
  isChatOpen: false, // the Hut's chat in the room view
  unreadChat: 0, // Hut chat messages that came while the chat was out of sight
  reconnects: 0, // times LiveKit had to restore the connection
}

export const roomPreviewKey = (scopeType, scopeId) => `${scopeType}:${scopeId}`

const useRoomStore = create((set) => ({
  ...initialSession,
  incomingInvites: [],
  previews: {},
  isViewOpen: false,
  noiseSuppression: readNoiseSuppression(),
  // { resume, cancel } while the Hut setup for an answered ring or a Tribe Hut is open (a first own chat call's needs none)
  onboarding: null,

  beginSession: ({ roomId, scopeType, scopeId, messageRoomId, title, peerActorId, canModerate }) =>
    set({
      ...initialSession,
      status: 'connecting',
      roomId,
      scopeType,
      scopeId,
      messageRoomId,
      title,
      peerActorId,
      canModerate,
      // A desktop has room for the chat beside the people; on a phone it takes their place
      isChatOpen: !isMobileViewport(),
    }),
  endSession: () => set({ ...initialSession, isViewOpen: false }),
  // A private Hut that a third person joined became a group's Hut
  rescope: ({ scopeType, scopeId }) => set({ scopeType, scopeId, messageRoomId: scopeId, peerActorId: null }),
  setTitle: (title) => set({ title }),
  setStatus: (status) => set({ status }),
  setParticipants: (participants) => set({ participants }),
  setMicEnabled: (micEnabled) => set({ micEnabled }),
  setNoiseSuppression: (noiseSuppression) => set({ noiseSuppression }),
  setDeafened: (isDeafened) => set({ isDeafened }),
  setSpeakerOn: (isSpeakerOn) => set({ isSpeakerOn }),
  setScreenSharing: (isScreenSharing) => set({ isScreenSharing }),
  setScreenShares: (screenShares, watchedShareIdentity) => set({ screenShares, watchedShareIdentity }),
  setWatchedShare: (watchedShareIdentity) => set({ watchedShareIdentity }),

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
  replaceUserPreviews: (list) =>
    set((state) => {
      const previews = {}
      Object.entries(state.previews).forEach(([key, preview]) => {
        if (preview.scopeType === 'tribe') previews[key] = preview
      })
      list.forEach((preview) => {
        if (preview.active) previews[roomPreviewKey(preview.scopeType, preview.scopeId)] = preview
      })
      return { previews }
    }),

  openView: () => set((state) => ({ isViewOpen: true, unreadChat: state.isChatOpen ? 0 : state.unreadChat })),
  closeView: () => set({ isViewOpen: false }),
  setBarMinimized: (isBarMinimized) => set({ isBarMinimized }),
  openChat: () => set({ isViewOpen: true, isChatOpen: true, unreadChat: 0 }),
  closeChat: () => set({ isChatOpen: false }),
  countChatMessage: () =>
    set((state) => (state.isViewOpen && state.isChatOpen ? {} : { unreadChat: state.unreadChat + 1 })),
  countReconnect: () => set((state) => ({ reconnects: state.reconnects + 1 })),

  requestOnboarding: (onboarding) => set({ onboarding }),
  closeOnboarding: () => set({ onboarding: null }),
}))

export default useRoomStore
