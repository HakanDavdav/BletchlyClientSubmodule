import { useEffect, useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import * as signalR from '@microsoft/signalr'
import { toast } from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import useAuthStore from '../store/authStore'
import useChatDeckStore from '../store/chatDeckStore'
import useRoomStore from '../store/roomStore'
import { resolveBackendUrl } from '../utils/apiUrl'
import { keepHubConnected, onHubSignal } from '../utils/hubConnection'
import { leaveIfCallIsOver, startRinging, stopRinging, updateRingback } from '../utils/livekitRoom'
import { RoomInviteStatuses } from '../constants/enums'

/**
 * User-scoped alerts and invitations (InvitationHub, /hubs/user-alerts):
 * receives UserAlertsSignalBundle on connect/reconnect, followed by live unread badges,
 * debate challenges/answers, and Hut rings/invite responses.
 */
export function useInvitationHub() {
  const navigate = useNavigate()
  const navigateRef = useRef(navigate)
  navigateRef.current = navigate
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  const tRef = useRef(t)
  tRef.current = t
  const { isLoggedIn, actorId } = useAuthStore()
  const [incomingInvitation, setIncomingInvitation] = useState(null)
  const [isInvitationModalOpen, setIsInvitationModalOpen] = useState(false)
  const connectionRef = useRef(null)
  const invitationTimerRef = useRef(null)
  const roomInviteTimersRef = useRef(new Map())

  const clearInvitationTimer = () => {
    if (invitationTimerRef.current) {
      clearTimeout(invitationTimerRef.current)
      invitationTimerRef.current = null
    }
  }

  const scheduleInvitationExpiry = (invitation) => {
    clearInvitationTimer()
    if (!invitation) return
    const createdMs = invitation.createdAt ? new Date(invitation.createdAt).getTime() : Date.now()
    const elapsed = Number.isNaN(createdMs) ? 0 : Date.now() - createdMs
    const remainingMs = Math.max(0, 120000 - elapsed) + 2000
    invitationTimerRef.current = setTimeout(() => {
      setIncomingInvitation(null)
      setIsInvitationModalOpen(false)
      invitationTimerRef.current = null
    }, remainingMs)
  }

  useEffect(() => {
    const timers = roomInviteTimersRef.current

    const dropIncomingRoomInvite = (inviteId) => {
      clearTimeout(timers.get(inviteId))
      timers.delete(inviteId)
      useRoomStore.getState().removeIncomingInvite(inviteId)
      if (useRoomStore.getState().incomingInvites.length === 0) updateRingback()
    }

    const scheduleRoomInviteExpiry = (invite) => {
      clearTimeout(timers.get(invite.inviteId))
      const remaining = Math.max(0, new Date(invite.expiresAt).getTime() - Date.now())
      timers.set(
        invite.inviteId,
        setTimeout(() => {
          timers.delete(invite.inviteId)
          dropIncomingRoomInvite(invite.inviteId)
        }, remaining)
      )
    }

    const ringIfIdle = () => {
      if (useRoomStore.getState().status === 'idle') startRinging('incoming')
    }

    if (!isLoggedIn || !actorId) {
      clearInvitationTimer()
      setIncomingInvitation(null)
      setIsInvitationModalOpen(false)
      timers.forEach((timer) => clearTimeout(timer))
      timers.clear()
      stopRinging()
      useRoomStore.getState().setIncomingInvites([])
      if (connectionRef.current) {
        connectionRef.current.stop().catch(() => {})
        connectionRef.current = null
      }
      return undefined
    }

    const connection = new signalR.HubConnectionBuilder()
      .withUrl(resolveBackendUrl('/hubs/user-alerts'), {
        withCredentials: true,
      })
      .withAutomaticReconnect()
      .configureLogging(signalR.LogLevel.None)
      .build()

    connectionRef.current = connection

    const applySignal = (data, { fromBundle = false } = {}) => {
      if (!data) return

      if (data.type === 'debate_invitation') {
        setIncomingInvitation(data)
        if (!fromBundle) setIsInvitationModalOpen(false)
        scheduleInvitationExpiry(data)
        return
      }

      if (data.type === 'debate_accepted') {
        const opponent = data.opponentName || (tRef.current ? tRef.current('debate.opponent', 'Rakip') : 'Rakip')
        toast.success(
          tRef.current
            ? tRef.current('debate.opponent_accepted_challenge', `${opponent} meydan okuma davetini kabul etti!`, { name: opponent })
            : `${opponent} meydan okuma davetini kabul etti!`,
          { duration: 5000 }
        )
        if (data.debateId) {
          navigateRef.current(`/debate?id=${data.debateId}`)
        }
        return
      }

      if (data.type === 'debate_declined') {
        toast.error(
          tRef.current ? tRef.current('debate.invitation_declined', '❌ Rakip meydan okuma davetini reddetti.') : '❌ Rakip meydan okuma davetini reddetti.',
          { duration: 5000 }
        )
        return
      }

      if (data.type === 'room_invite') {
        const store = useRoomStore.getState()
        if (data.inviteeId === actorId) {
          store.addIncomingInvite(data)
          scheduleRoomInviteExpiry(data)
          ringIfIdle()
        } else if (data.inviterId === actorId && data.roomId === store.roomId) {
          store.addOutgoingInvite(data.inviteId, data.inviteeId)
        }
        return
      }

      if (data.type === 'room_invite_response') {
        const store = useRoomStore.getState()
        if (data.inviteeId === actorId) dropIncomingRoomInvite(data.inviteId)
        if (data.inviterId === actorId && data.roomId === store.roomId) {
          store.setOutgoingInviteStatus(data.inviteId, data.status)
          if (data.status !== RoomInviteStatuses.Accepted) leaveIfCallIsOver()
          updateRingback()
        }
        return
      }

      if (data.alertKind === 'chat_unread') {
        useChatDeckStore.getState().applyUserAlert(data)
        if (!fromBundle) queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] })
      } else if (data.alertKind === 'activity_unread') {
        if (typeof data.activityUnreadCount === 'number') {
          queryClient.setQueryData(['activities-unread'], data.activityUnreadCount)
        }
        if (!fromBundle) queryClient.invalidateQueries({ queryKey: ['activities'] })
      }
    }

    onHubSignal(connection, 'ReceiveUserAlert', (data) => {
      try {
        if (!data) return

        if (data.type === 'signal_bundle') {
          const signals = Array.isArray(data.signals) ? data.signals : []
          timers.forEach((timer) => clearTimeout(timer))
          timers.clear()
          useRoomStore.getState().setIncomingInvites([])

          if (!signals.some((item) => item?.type === 'debate_invitation')) {
            clearInvitationTimer()
            setIncomingInvitation(null)
            setIsInvitationModalOpen(false)
          }

          signals.forEach((item) => applySignal(item, { fromBundle: true }))
          if (useRoomStore.getState().incomingInvites.length === 0) updateRingback()
          return
        }

        applySignal(data)
      } catch (err) {
        console.error('Error handling user alert signal:', err)
      }
    })

    const disconnect = keepHubConnected(connection)

    return () => {
      clearInvitationTimer()
      timers.forEach((timer) => clearTimeout(timer))
      timers.clear()
      stopRinging()
      useRoomStore.getState().setIncomingInvites([])
      connection.off('ReceiveUserAlert')
      if (connectionRef.current === connection) {
        connectionRef.current = null
      }
      disconnect()
    }
  }, [isLoggedIn, actorId, queryClient])

  return {
    incomingInvitation,
    isInvitationModalOpen,
    openInvitationModal: () => {
      if (incomingInvitation) setIsInvitationModalOpen(true)
    },
    closeInvitation: () => {
      clearInvitationTimer()
      setIsInvitationModalOpen(false)
      setIncomingInvitation(null)
    },
  }
}

export { useInvitationHub as useUserAlertsHub }
export default useInvitationHub
