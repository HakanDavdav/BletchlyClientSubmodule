import { useEffect } from 'react'
import * as signalR from '@microsoft/signalr'
import { useQueryClient } from '@tanstack/react-query'
import useAuthStore from '../store/authStore'
import useRoomStore, { roomPreviewKey } from '../store/roomStore'
import roomApi from '../api/roomApi'
import i18n from '../i18n'
import { resolveBackendUrl } from '../utils/apiUrl'
import { appendChatMessage, hutChatKey, messageFromSignal } from '../utils/chatMessages'
import { groupDisplayName } from '../utils/groupName'
import { leaveIfCallIsOver, leaveRoom, startRinging, stopRinging, updateRingback } from '../utils/livekitRoom'
import { RoomInviteStatuses, RoomScopeTypes } from '../constants/enums'

/**
 * Hut signals (RoomHub, /hubs/room): rings, invite answers, room previews, the chat of the Hut this user is in and changes
 * of the user's groups. Inside a room LiveKit itself carries who speaks, who is muted and who shares a screen.
 */

let connection = null
const watchedTribes = new Set()
const expiryTimers = new Map()

/** Keeps a Tribe Hut's preview live while a tribe page shows it. */
export function watchTribeRoom(tribeId) {
  watchedTribes.add(tribeId)
  if (connection?.state === signalR.HubConnectionState.Connected) {
    connection.invoke('WatchTribeRoom', tribeId).catch(() => {})
  }
}

export function unwatchTribeRoom(tribeId) {
  watchedTribes.delete(tribeId)
  if (connection?.state === signalR.HubConnectionState.Connected) {
    connection.invoke('UnwatchTribeRoom', tribeId).catch(() => {})
  }
}

function scheduleInviteExpiry(invite) {
  clearTimeout(expiryTimers.get(invite.inviteId))
  const remaining = Math.max(0, new Date(invite.expiresAt).getTime() - Date.now())
  expiryTimers.set(
    invite.inviteId,
    setTimeout(() => {
      expiryTimers.delete(invite.inviteId)
      dropIncomingInvite(invite.inviteId)
    }, remaining)
  )
}

function dropIncomingInvite(inviteId) {
  clearTimeout(expiryTimers.get(inviteId))
  expiryTimers.delete(inviteId)
  const store = useRoomStore.getState()
  store.removeIncomingInvite(inviteId)
  if (useRoomStore.getState().incomingInvites.length === 0) updateRingback()
}

function ringIfIdle() {
  if (useRoomStore.getState().status === 'idle') startRinging('incoming')
}

function handleSignal(signal, actorId, queryClient) {
  const store = useRoomStore.getState()

  if (signal.type === 'room_invite') {
    if (signal.inviteeId === actorId) {
      store.addIncomingInvite(signal)
      scheduleInviteExpiry(signal)
      ringIfIdle()
    } else if (signal.inviterId === actorId && signal.roomId === store.roomId) {
      store.addOutgoingInvite(signal.inviteId, signal.inviteeId)
    }
    return
  }

  if (signal.type === 'room_invite_response') {
    if (signal.inviteeId === actorId) dropIncomingInvite(signal.inviteId)
    if (signal.inviterId === actorId && signal.roomId === store.roomId) {
      store.setOutgoingInviteStatus(signal.inviteId, signal.status)
      if (signal.status !== RoomInviteStatuses.Accepted) leaveIfCallIsOver()
      updateRingback()
    }
    return
  }

  if (signal.type === 'hut_message' || signal.type === 'hut_message_action') {
    if (signal.roomId !== store.roomId) return
    const queryKey = hutChatKey(signal.roomId)
    const isNewMessage = signal.type === 'hut_message'
    // A thread that is loading right now may have been read before this message was written: it is loaded again
    if (isNewMessage && queryClient.isFetching({ queryKey }) === 0) {
      appendChatMessage(queryClient, queryKey, messageFromSignal(signal))
    } else {
      queryClient.invalidateQueries({ queryKey })
    }
    if (isNewMessage && signal.senderId !== actorId) store.countChatMessage()
    return
  }

  if (signal.type === 'chat_group') {
    queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] })
    queryClient.invalidateQueries({ queryKey: ['chat', 'group', signal.groupId] })
    if (store.scopeType === RoomScopeTypes.group && store.scopeId === signal.groupId) {
      store.setTitle(groupDisplayName(signal, actorId, i18n.t))
    }
    return
  }

  if (signal.type === 'room_preview') {
    const previous = store.previews[roomPreviewKey(signal.scopeType, signal.scopeId)]
    store.setPreview(signal)
    if (signal.roomId !== store.roomId) return
    // The Hut became a group's: its preview under the group comes first, then the private chat's closes (chat_group
    // brings the name)
    if (signal.scopeType !== store.scopeType || signal.scopeId !== store.scopeId) {
      if (signal.active) store.rescope(signal)
      return
    }
    if (!signal.active) leaveRoom()
    // LiveKit does not report a visit of a moment to the others (the other side closed its setup, see endAnsweredCall)
    else if (previous?.participants.length > signal.participants.length) leaveIfCallIsOver()
  }
}

// Rings missed while offline (or before the app opened) and the calls running in the user's private chats and groups.
async function loadInitialState() {
  const [invitesResponse, chatPreviewsResponse, groupPreviewsResponse] = await Promise.all([
    roomApi.getPendingInvites(),
    roomApi.getPreviews(RoomScopeTypes.chat, []),
    roomApi.getPreviews(RoomScopeTypes.group, []),
  ])
  const invites = invitesResponse.data?.data || []
  const store = useRoomStore.getState()
  store.setIncomingInvites(invites)
  store.setPreviews([...(chatPreviewsResponse.data?.data || []), ...(groupPreviewsResponse.data?.data || [])])
  invites.forEach(scheduleInviteExpiry)
  if (invites.length > 0) ringIfIdle()
}

export function useRoomHub() {
  const { isLoggedIn, actorId } = useAuthStore()
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!isLoggedIn || !actorId) return undefined

    const current = new signalR.HubConnectionBuilder()
      .withUrl(resolveBackendUrl('/hubs/room'), { withCredentials: true })
      .withAutomaticReconnect()
      .configureLogging(signalR.LogLevel.None)
      .build()
    connection = current

    current.on('ReceiveRoomSignal', (rawMessage) => {
      const signal = typeof rawMessage === 'string' ? JSON.parse(rawMessage) : rawMessage
      handleSignal(signal, actorId, queryClient)
    })

    const onConnected = () => {
      watchedTribes.forEach((tribeId) => current.invoke('WatchTribeRoom', tribeId).catch(() => {}))
      loadInitialState().catch(() => {})
      queryClient.invalidateQueries({ queryKey: ['chat', 'hut'] })
    }
    current.onreconnected(onConnected)
    current
      .start()
      .then(onConnected)
      .catch((err) => console.warn('Could not connect to RoomHub:', err.message))

    return () => {
      current.off('ReceiveRoomSignal')
      current.stop().catch(() => {})
      if (connection === current) connection = null
      expiryTimers.forEach((timer) => clearTimeout(timer))
      expiryTimers.clear()
      stopRinging()
      useRoomStore.getState().setIncomingInvites([])
      leaveRoom()
    }
  }, [isLoggedIn, actorId, queryClient])
}

export default useRoomHub
