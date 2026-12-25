import { useEffect } from 'react'
import * as signalR from '@microsoft/signalr'
import { useQueryClient } from '@tanstack/react-query'
import useAuthStore from '../store/authStore'
import useRoomStore, { roomPreviewKey } from '../store/roomStore'
import i18n from '../i18n'
import { resolveBackendUrl } from '../utils/apiUrl'
import { appendChatMessage, hutChatKey, messageFromSignal, tribeChatKey } from '../utils/chatMessages'
import { groupDisplayName } from '../utils/groupName'
import { keepHubConnected, onHubSignal } from '../utils/hubConnection'
import { leaveIfCallIsOver, leaveRoom } from '../utils/livekitRoom'
import { RoomScopeTypes } from '../constants/enums'

/**
 * Room signals (RoomHub, /hubs/room): receives RoomSignalBundle on connect/WatchTribeRoom, followed by live
 * DM/group/tribe chat messages, room previews and group updates.
 */

let connection = null
const watchedTribes = new Map() // tribeId -> how many places show it now
const chatSignalListeners = new Set()

/** Subscribes to live DM and group chat signals (chat_message / chat_message_action) arriving over RoomHub. */
export function subscribeChatSignals(listener) {
  chatSignalListeners.add(listener)
  return () => chatSignalListeners.delete(listener)
}

/** Keeps a tribe's Hut preview and chat live while they are shown, or while this user is in its Hut. */
export function watchTribeRoom(tribeId) {
  watchedTribes.set(tribeId, (watchedTribes.get(tribeId) || 0) + 1)
  if (connection?.state === signalR.HubConnectionState.Connected) {
    connection.invoke('WatchTribeRoom', tribeId).catch(() => {})
  }
}

export function unwatchTribeRoom(tribeId) {
  const others = watchedTribes.get(tribeId) - 1
  if (others > 0) {
    watchedTribes.set(tribeId, others)
    return
  }
  watchedTribes.delete(tribeId)
  if (connection?.state === signalR.HubConnectionState.Connected) {
    connection.invoke('UnwatchTribeRoom', tribeId).catch(() => {})
  }
}

// A new message is added to the thread. One that is loading right now may have been read before the message was
// written, so it is loaded again, as after a pin or a delete
function updateThread(queryClient, queryKey, signal) {
  if (signal.type === 'chat_message' && queryClient.isFetching({ queryKey }) === 0) {
    appendChatMessage(queryClient, queryKey, messageFromSignal(signal))
  } else {
    queryClient.invalidateQueries({ queryKey })
  }
}

function handleSignal(signal, actorId, queryClient) {
  if (!signal) return

  if (signal.type === 'signal_bundle') {
    const store = useRoomStore.getState()
    const list = Array.isArray(signal.signals) ? signal.signals : []

    if (signal.scope === 'tribe' && signal.tribeId) {
      if (list.length > 0) {
        handleSignal(list[0], actorId, queryClient)
      } else {
        store.setPreview({ scopeType: RoomScopeTypes.tribe, scopeId: signal.tribeId, active: false, participants: [] })
      }
      return
    }

    const previews = list.filter((item) => item?.type === 'room_preview')
    store.replaceUserPreviews(previews)
    if (store.roomId) {
      const currentRoomPreview = previews.find((item) => item.roomId === store.roomId)
      if (currentRoomPreview) handleSignal(currentRoomPreview, actorId, queryClient)
    }
    return
  }

  const store = useRoomStore.getState()

  if (signal.type === 'chat_message' || signal.type === 'chat_message_action') {
    // A tribe's chat lives on its page and in its Hut, not among this user's chats
    if (signal.tribeId) updateThread(queryClient, tribeChatKey(signal.tribeId), signal)
    else chatSignalListeners.forEach((listener) => listener(signal))
    // The chat of the Hut this user is in
    if (signal.roomId === store.messageRoomId) {
      updateThread(queryClient, hutChatKey(signal.roomId), signal)
      if (signal.type === 'chat_message' && signal.senderId !== actorId) store.countChatMessage()
    }
    return
  }

  if (signal.type === 'group_message_room') {
    queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] })
    queryClient.invalidateQueries({ queryKey: ['chat', 'room', signal.roomId] })
    if (store.scopeType === RoomScopeTypes.group && store.scopeId === signal.roomId) {
      store.setTitle(groupDisplayName(signal, actorId, i18n.t))
    }
    return
  }

  if (signal.type === 'room_preview') {
    const previous = store.previews[roomPreviewKey(signal.scopeType, signal.scopeId)]
    store.setPreview(signal)
    if (signal.roomId !== store.roomId) return
    // The Hut became a group's: its preview under the group comes first, then the private chat's closes (group_message_room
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

export function useRoomHub() {
  const { isLoggedIn, actorId } = useAuthStore()
  const queryClient = useQueryClient()
  const hutTribeId = useRoomStore((state) => (state.scopeType === RoomScopeTypes.tribe ? state.scopeId : null))

  // A tribe Hut's chat is followed from inside it, whichever page is open
  useEffect(() => {
    if (!hutTribeId) return undefined
    watchTribeRoom(hutTribeId)
    return () => unwatchTribeRoom(hutTribeId)
  }, [hutTribeId])

  useEffect(() => {
    if (!isLoggedIn || !actorId) return undefined

    const current = new signalR.HubConnectionBuilder()
      .withUrl(resolveBackendUrl('/hubs/room'), { withCredentials: true })
      .withAutomaticReconnect()
      .configureLogging(signalR.LogLevel.None)
      .build()
    connection = current

    onHubSignal(current, 'ReceiveRoomSignal', (signal) => handleSignal(signal, actorId, queryClient))

    const disconnect = keepHubConnected(current, (recovered) => {
      watchedTribes.forEach((_, tribeId) => current.invoke('WatchTribeRoom', tribeId).catch(() => {}))
      if (recovered) queryClient.invalidateQueries({ queryKey: ['chat'] })
    })

    return () => {
      current.off('ReceiveRoomSignal')
      disconnect()
      if (connection === current) connection = null
      leaveRoom()
    }
  }, [isLoggedIn, actorId, queryClient])
}

export default useRoomHub
