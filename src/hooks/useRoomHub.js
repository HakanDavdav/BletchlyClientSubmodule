import { useEffect } from 'react'
import * as signalR from '@microsoft/signalr'
import useAuthStore from '../store/authStore'
import useRoomStore from '../store/roomStore'
import roomApi from '../api/roomApi'
import { resolveBackendUrl } from '../utils/apiUrl'
import { leaveIfCallIsOver, leaveRoom, startRinging, stopRinging, updateRingback } from '../utils/livekitRoom'
import { RoomInviteStatuses, RoomScopeTypes } from '../constants/enums'

/**
 * Hut signals outside a room (RoomHub, /hubs/room): rings, invite answers and room previews. Inside a room LiveKit
 * itself carries who speaks, who is muted and who shares a screen.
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

function handleSignal(signal, actorId) {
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

  if (signal.type === 'room_preview') {
    store.setPreview(signal)
    if (!signal.active && signal.roomId === store.roomId) leaveRoom()
  }
}

// Rings missed while offline (or before the app opened) and the calls running in the user's conversations.
async function loadInitialState() {
  const [invitesResponse, previewsResponse] = await Promise.all([
    roomApi.getPendingInvites(),
    roomApi.getPreviews(RoomScopeTypes.chat, []),
  ])
  const invites = invitesResponse.data?.data || []
  const store = useRoomStore.getState()
  store.setIncomingInvites(invites)
  store.setPreviews(previewsResponse.data?.data || [])
  invites.forEach(scheduleInviteExpiry)
  if (invites.length > 0) ringIfIdle()
}

export function useRoomHub() {
  const { isLoggedIn, actorId } = useAuthStore()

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
      handleSignal(signal, actorId)
    })

    const onConnected = () => {
      watchedTribes.forEach((tribeId) => current.invoke('WatchTribeRoom', tribeId).catch(() => {}))
      loadInitialState().catch(() => {})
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
  }, [isLoggedIn, actorId])
}

export default useRoomHub
