import { ConnectionState, DisconnectReason, Room, RoomEvent, Track, createAudioAnalyser } from 'livekit-client'
import { toast } from 'react-hot-toast'
import i18n from '../i18n'
import roomApi from '../api/roomApi'
import useRoomStore from '../store/roomStore'
import useMyEntitiesStore from '../store/myEntitiesStore'
import useAuthStore from '../store/authStore'
import { groupDisplayName } from './groupName'
import { canChooseSpeaker, readSpeakerphone, setSpeakerphone } from './audioRoute'
import {
  NOISE_SUPPRESSION_PROCESSOR_NAME,
  createNoiseSuppressionProcessor,
  isNoiseSuppressionSupported,
  writeNoiseSuppression,
} from './noiseSuppression'
import { RoomInviteStatuses, RoomScopeTypes } from '../constants/enums'

/**
 * The single Hut (LiveKit) session of the app: connect/leave, microphone, screen share, and the tones played around
 * calls. Room events are mirrored into roomStore; components only read the store and call these functions.
 */

export const AUDIO_INPUT_STORAGE_KEY = 'hut.audioInput'
const VOLUMES_STORAGE_KEY = 'hut.volumes'
// Headphones state goes over the data channel, LiveKit has no notion of it: '1' off, '0' on, '?' asks the others
const DEAFEN_TOPIC = 'hut.deafen'

let room = null
let audioSink = null
const deafenedIdentities = new Set() // others in the Hut with their headphones off

function apiErrorMessage(err) {
  return (
    err?.errors?.[0]?.description ||
    err?.response?.data?.errors?.[0]?.description ||
    i18n.t('hut.error_generic')
  )
}

// ─── Tones (WebAudio; no audio files) ────────────────────────────────────────

let toneContext = null
let ringTimer = null

function getToneContext() {
  if (!toneContext) toneContext = new (window.AudioContext || window.webkitAudioContext)()
  if (toneContext.state === 'suspended') toneContext.resume().catch(() => {})
  return toneContext
}

function playNotes(notes, gainValue = 0.08) {
  const context = getToneContext()
  let at = context.currentTime
  notes.forEach(({ frequencies, duration, gap = 0 }) => {
    const gain = context.createGain()
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(gainValue, at + 0.02)
    gain.gain.setValueAtTime(gainValue, at + duration - 0.03)
    gain.gain.linearRampToValueAtTime(0, at + duration)
    gain.connect(context.destination)
    frequencies.forEach((frequency) => {
      const oscillator = context.createOscillator()
      oscillator.type = 'sine'
      oscillator.frequency.value = frequency
      oscillator.connect(gain)
      oscillator.start(at)
      oscillator.stop(at + duration)
    })
    at += duration + gap
  })
}

/** Incoming call: two short rising chimes every 3 s. Outgoing call: the classic 440+480 Hz ringback every 4 s. */
export function startRinging(kind) {
  stopRinging()
  const play =
    kind === 'incoming'
      ? () => playNotes([{ frequencies: [660], duration: 0.18, gap: 0.08 }, { frequencies: [880], duration: 0.28 }], 0.1)
      : () => playNotes([{ frequencies: [440, 480], duration: 1.6 }], 0.05)
  play()
  ringTimer = setInterval(play, kind === 'incoming' ? 3000 : 4000)
}

export function stopRinging() {
  if (ringTimer) clearInterval(ringTimer)
  ringTimer = null
}

export function playSpeakerTestTone() {
  playNotes([
    { frequencies: [523.25], duration: 0.2, gap: 0.05 },
    { frequencies: [659.25], duration: 0.2, gap: 0.05 },
    { frequencies: [783.99], duration: 0.35 },
  ])
}

const playJoinTone = () => playNotes([{ frequencies: [520], duration: 0.09, gap: 0.03 }, { frequencies: [780], duration: 0.12 }], 0.06)
const playLeaveTone = () => playNotes([{ frequencies: [780], duration: 0.09, gap: 0.03 }, { frequencies: [520], duration: 0.12 }], 0.06)
// A screen share starting or stopping: higher, shorter and at half the volume of joining and leaving
const playShareOnTone = () => playNotes([{ frequencies: [880], duration: 0.07, gap: 0.02 }, { frequencies: [1175], duration: 0.09 }], 0.03)
const playShareOffTone = () => playNotes([{ frequencies: [1175], duration: 0.07, gap: 0.02 }, { frequencies: [880], duration: 0.09 }], 0.03)
const playHangUpTone = () =>
  playNotes(
    [
      { frequencies: [620], duration: 0.12, gap: 0.05 },
      { frequencies: [465], duration: 0.12, gap: 0.05 },
      { frequencies: [350], duration: 0.22 },
    ],
    0.09
  )

// ─── Store mirroring ─────────────────────────────────────────────────────────

function readImageUrl(participant) {
  if (!participant.metadata) return null
  return JSON.parse(participant.metadata).imageUrl || null
}

function syncParticipants() {
  if (!room) return
  const all = [room.localParticipant, ...room.remoteParticipants.values()]
  useRoomStore.getState().setParticipants(
    all.map((participant) => ({
      identity: participant.identity,
      name: participant.name || '',
      imageUrl: readImageUrl(participant),
      isLocal: participant === room.localParticipant,
      isSpeaking: participant.isSpeaking,
      isMuted: !participant.isMicrophoneEnabled,
      isDeafened:
        participant === room.localParticipant
          ? useRoomStore.getState().isDeafened
          : deafenedIdentities.has(participant.identity),
      isScreenSharing: participant.isScreenShareEnabled,
    }))
  )
}

/** Sends a headphones message to everyone in the Hut, or only to the given participants. */
function sendDeafenMessage(message, destinationIdentities) {
  if (room?.state !== ConnectionState.Connected) return
  room.localParticipant.publishData(new TextEncoder().encode(message), {
    reliable: true,
    topic: DEAFEN_TOPIC,
    destinationIdentities,
  })
}

// Every shared screen in the order they started. The watched one stays while it is shared; a newly shared screen of
// someone else takes the front from the user's own.
function syncScreenShare() {
  if (!room) return
  const store = useRoomStore.getState()
  const all = [...room.remoteParticipants.values(), room.localParticipant]
  const sharers = all.filter((participant) => participant.getTrackPublication(Track.Source.ScreenShare)?.videoTrack)
  const known = store.screenShares.map((share) => share.identity)
  const ordered = [
    ...known.map((identity) => sharers.find((participant) => participant.identity === identity)).filter(Boolean),
    ...sharers.filter((participant) => !known.includes(participant.identity)),
  ]

  const newRemote = ordered.find((participant) => participant !== room.localParticipant && !known.includes(participant.identity))
  let watched = ordered.some((participant) => participant.identity === store.watchedShareIdentity) ? store.watchedShareIdentity : null
  if (newRemote && (!watched || watched === room.localParticipant.identity)) watched = newRemote.identity
  if (!watched) watched = (ordered.find((participant) => participant !== room.localParticipant) ?? ordered[0])?.identity ?? null

  store.setScreenShares(
    ordered.map((participant) => ({
      identity: participant.identity,
      name: participant.name || '',
      imageUrl: readImageUrl(participant),
      isLocal: participant === room.localParticipant,
      track: participant.getTrackPublication(Track.Source.ScreenShare).videoTrack,
    })),
    watched
  )
  playWatchedShareOnly(watched)
  store.setScreenSharing(room.localParticipant.isScreenShareEnabled)
}

// Only the watched screen's sound plays. The other screens' video pauses by itself while it is not on show (adaptive stream).
function playWatchedShareOnly(watchedIdentity) {
  room.remoteParticipants.forEach((participant) => {
    participant.getTrackPublication(Track.Source.ScreenShareAudio)?.setEnabled(participant.identity === watchedIdentity)
  })
}

function attachAudio(track) {
  if (!audioSink) {
    audioSink = document.createElement('div')
    audioSink.style.display = 'none'
    document.body.appendChild(audioSink)
  }
  const element = track.attach()
  element.muted = useRoomStore.getState().isDeafened
  audioSink.appendChild(element)
}

/** A chat or group call ends for this user once nobody else is in the room and nobody is still being rung by them. */
export function leaveIfCallIsOver() {
  const store = useRoomStore.getState()
  if (!room || store.scopeType === RoomScopeTypes.tribe || store.status !== 'connected') return
  const ringing = Object.values(store.outgoingInvites).some((invite) => invite.status === RoomInviteStatuses.Pending)
  if (room.remoteParticipants.size === 0 && !ringing) leaveRoom()
}

function updateRingback() {
  const store = useRoomStore.getState()
  const ringing = Object.values(store.outgoingInvites).some((invite) => invite.status === RoomInviteStatuses.Pending)
  if (ringing && room && room.remoteParticipants.size === 0) startRinging('outgoing')
  else if (store.incomingInvites.length === 0 || store.status !== 'idle') stopRinging()
}

function cleanup() {
  stopRinging()
  // The loudspeaker choice belongs to the call: the next one starts on the system's own route
  if (canChooseSpeaker && useRoomStore.getState().isSpeakerOn) setSpeakerphone(false).catch(() => {})
  if (audioSink) {
    audioSink.remove()
    audioSink = null
  }
  room = null
  deafenedIdentities.clear()
  useRoomStore.getState().endSession()
}

// ─── Session ─────────────────────────────────────────────────────────────────

/**
 * Connects to the room a HutRoomSessionDto points at. meta: { title, peerActorId } for the voice bar.
 * Leaves the current room first: a user is in at most one Hut.
 */
async function connect(join, meta) {
  if (room) await leaveRoom()

  const store = useRoomStore.getState()
  store.beginSession({
    roomId: join.roomId,
    scopeType: join.scopeType,
    scopeId: join.scopeId,
    messageRoomId: join.messageRoomId,
    title: meta.title,
    peerActorId: meta.peerActorId || null,
    canModerate: join.canModerate,
  })
  // Before connecting: an answer that comes while this user still connects must find its invite
  if (join.inviteId && meta.outgoing) store.addOutgoingInvite(join.inviteId, meta.peerActorId)

  const current = new Room({
    adaptiveStream: true,
    dynacast: true,
    audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  })
  room = current

  current
    .on(RoomEvent.ParticipantConnected, () => {
      playJoinTone()
      syncParticipants()
      updateRingback()
    })
    .on(RoomEvent.ParticipantDisconnected, (participant) => {
      deafenedIdentities.delete(participant.identity)
      playLeaveTone()
      syncParticipants()
      syncScreenShare()
      leaveIfCallIsOver()
    })
    // Only shares started or stopped while this user is in; the ones already on when they join stay quiet
    .on(RoomEvent.TrackPublished, (publication) => {
      if (publication.source === Track.Source.ScreenShare) playShareOnTone()
    })
    // A share this user never subscribed to ends without TrackUnsubscribed: the deck catches up here
    .on(RoomEvent.TrackUnpublished, (publication) => {
      if (publication.source === Track.Source.ScreenShare) playShareOffTone()
      syncScreenShare()
    })
    .on(RoomEvent.ActiveSpeakersChanged, syncParticipants)
    // A moderator can mute this user: their own button has to follow
    .on(RoomEvent.TrackMuted, (publication, participant) => {
      if (participant === current.localParticipant && publication.source === Track.Source.Microphone) {
        useRoomStore.getState().setMicEnabled(false)
      }
      syncParticipants()
    })
    .on(RoomEvent.TrackUnmuted, (publication, participant) => {
      if (participant === current.localParticipant && publication.source === Track.Source.Microphone) {
        useRoomStore.getState().setMicEnabled(true)
      }
      syncParticipants()
    })
    .on(RoomEvent.TrackSubscribed, (track, publication, participant) => {
      if (track.kind === Track.Kind.Audio) attachAudio(track)
      if (publication.source === Track.Source.Microphone) participant.setVolume(getParticipantVolume(participant.identity))
      syncParticipants()
      syncScreenShare()
    })
    .on(RoomEvent.TrackUnsubscribed, (track) => {
      track.detach().forEach((element) => element.remove())
      syncParticipants()
      syncScreenShare()
    })
    .on(RoomEvent.LocalTrackPublished, (publication) => {
      if (publication.source === Track.Source.ScreenShare) playShareOnTone()
      syncParticipants()
      syncScreenShare()
    })
    .on(RoomEvent.LocalTrackUnpublished, (publication) => {
      if (publication.source === Track.Source.ScreenShare) playShareOffTone()
      syncParticipants()
      syncScreenShare()
    })
    .on(RoomEvent.DataReceived, (payload, participant, kind, topic) => {
      if (topic !== DEAFEN_TOPIC || !participant) return
      const message = new TextDecoder().decode(payload)
      if (message === '?') {
        if (useRoomStore.getState().isDeafened) sendDeafenMessage('1', [participant.identity])
        return
      }
      if (message === '1') deafenedIdentities.add(participant.identity)
      else deafenedIdentities.delete(participant.identity)
      syncParticipants()
    })
    // Ready for data only now: whoever just came in learns that these headphones are off
    .on(RoomEvent.ParticipantActive, (participant) => {
      if (useRoomStore.getState().isDeafened) sendDeafenMessage('1', [participant.identity])
    })
    .on(RoomEvent.Reconnected, () => {
      // Changes made while the connection was lost were missed on both sides
      sendDeafenMessage(useRoomStore.getState().isDeafened ? '1' : '0')
      sendDeafenMessage('?')
      useRoomStore.getState().countReconnect()
      if (useRoomStore.getState().noiseSuppression) {
        syncNoiseSuppression(current).catch(() => {})
      }
    })
    .on(RoomEvent.Disconnected, (reason) => {
      if (room !== current) return
      if (reason === DisconnectReason.PARTICIPANT_REMOVED) toast.error(i18n.t('hut.removed_from_room'))
      cleanup()
    })

  try {
    await current.connect(join.url, join.token)
    const deviceId = localStorage.getItem(AUDIO_INPUT_STORAGE_KEY)
    await current.localParticipant.setMicrophoneEnabled(true, deviceId ? { deviceId } : undefined)
    await current.startAudio()
  } catch (err) {
    toast.error(i18n.t('hut.connect_failed'))
    if (room === current) {
      await current.disconnect()
      cleanup()
    }
    throw err
  }

  if (room !== current) return
  store.setStatus('connected')
  store.setMicEnabled(current.localParticipant.isMicrophoneEnabled)
  if (store.noiseSuppression) {
    syncNoiseSuppression(current).catch(() => {
      if (room !== current) return
      useRoomStore.getState().setNoiseSuppression(false)
      writeNoiseSuppression(false)
      toast.error(i18n.t('hut.noise_suppression_failed'))
    })
  }
  if (canChooseSpeaker) store.setSpeakerOn(await readSpeakerphone())
  syncParticipants()
  updateRingback()
}

/** The red leave buttons: the hang-up tone, then leaving the room. */
export function hangUp() {
  playHangUpTone()
  return leaveRoom()
}

/** Leaves the room; invites this user is still ringing are cancelled so the callee's phone stops. */
export async function leaveRoom() {
  const store = useRoomStore.getState()
  const ringing = Object.entries(store.outgoingInvites).filter(([, invite]) => invite.status === RoomInviteStatuses.Pending)
  await Promise.all(ringing.map(([inviteId]) => roomApi.cancelInvite(inviteId).catch(() => {})))
  const current = room
  if (current) {
    room = null
    await current.disconnect()
  }
  cleanup()
}

export async function toggleMicrophone() {
  if (!room) return
  const enabled = !room.localParticipant.isMicrophoneEnabled
  await room.localParticipant.setMicrophoneEnabled(enabled)
  useRoomStore.getState().setMicEnabled(enabled)
  if (enabled && useRoomStore.getState().noiseSuppression) {
    syncNoiseSuppression().catch(() => {
      useRoomStore.getState().setNoiseSuppression(false)
      writeNoiseSuppression(false)
      toast.error(i18n.t('hut.noise_suppression_failed'))
    })
  }
  syncParticipants()
}

async function syncNoiseSuppression(targetRoom = room) {
  const track = targetRoom?.localParticipant.getTrackPublication(Track.Source.Microphone)?.audioTrack
  if (!track) return
  const enabled = useRoomStore.getState().noiseSuppression
  if (enabled) {
    if (track.getProcessor()?.name === NOISE_SUPPRESSION_PROCESSOR_NAME) return
    await track.setProcessor(createNoiseSuppressionProcessor())
  } else if (track.getProcessor()?.name === NOISE_SUPPRESSION_PROCESSOR_NAME) {
    await track.stopProcessor()
  }
}

/** Toggles local RNNoise (WASM AudioWorklet) suppression on the active microphone track and remembers the choice. */
export async function toggleNoiseSuppression() {
  if (!isNoiseSuppressionSupported) return false
  const store = useRoomStore.getState()
  const next = !store.noiseSuppression
  store.setNoiseSuppression(next)
  writeNoiseSuppression(next)
  try {
    await syncNoiseSuppression()
    return next
  } catch {
    store.setNoiseSuppression(!next)
    writeNoiseSuppression(!next)
    toast.error(i18n.t('hut.noise_suppression_failed'))
    return !next
  }
}

/** Headphones off/on: silences everyone in the Hut and shared screens on this device; the others see the mark. */
export function toggleDeafened() {
  const store = useRoomStore.getState()
  const isDeafened = !store.isDeafened
  store.setDeafened(isDeafened)
  audioSink?.querySelectorAll('audio').forEach((element) => {
    element.muted = isDeafened
  })
  sendDeafenMessage(isDeafened ? '1' : '0')
  syncParticipants()
}

/** Loudspeaker on/off, in the Android app only: the call's sound from the loudspeaker or the earpiece. */
export async function toggleSpeaker() {
  const store = useRoomStore.getState()
  store.setSpeakerOn(await setSpeakerphone(!store.isSpeakerOn))
}

export async function toggleScreenShare() {
  if (!room) return
  const enabled = !room.localParticipant.isScreenShareEnabled
  try {
    await room.localParticipant.setTrackEnabled(Track.Source.ScreenShare, enabled, { audio: true })
  } catch {
    // The user closed the browser's share picker.
  }
  syncScreenShare()
  syncParticipants()
}

/** Brings a shared screen to the front of the deck. */
export function watchScreenShare(identity) {
  if (!room) return
  useRoomStore.getState().setWatchedShare(identity)
  playWatchedShareOnly(identity)
}

// ─── Microphone and per-person volume ────────────────────────────────────────

/** The microphones the browser offers and the one the call is using now. */
export async function listMicrophones() {
  const devices = await Room.getLocalDevices('audioinput')
  return { devices, activeId: room?.getActiveDevice('audioinput') ?? null }
}

/** Moves the call to another microphone; the choice is also used by the next calls. */
export async function switchMicrophone(deviceId) {
  if (!room) return
  await room.switchActiveDevice('audioinput', deviceId)
  localStorage.setItem(AUDIO_INPUT_STORAGE_KEY, deviceId)
}

/** Reports the published microphone's input level (0–1) every frame; returns the function that stops it. */
export function watchMicrophoneLevel(onLevel) {
  const track = room?.localParticipant.getTrackPublication(Track.Source.Microphone)?.audioTrack
  if (!track) return () => {}
  const analyser = createAudioAnalyser(track)
  let frame = 0
  const tick = () => {
    onLevel(analyser.calculateVolume())
    frame = requestAnimationFrame(tick)
  }
  tick()
  return () => {
    cancelAnimationFrame(frame)
    analyser.cleanup()
  }
}

const readVolumes = () => JSON.parse(localStorage.getItem(VOLUMES_STORAGE_KEY) || '{}')

/** How loud this user hears a participant's voice (0–1): set on this device only and remembered per person. */
export function getParticipantVolume(identity) {
  return readVolumes()[identity] ?? 1
}

export function setParticipantVolume(identity, volume) {
  const volumes = readVolumes()
  if (volume === 1) delete volumes[identity]
  else volumes[identity] = volume
  localStorage.setItem(VOLUMES_STORAGE_KEY, JSON.stringify(volumes))
  room?.remoteParticipants.get(identity)?.setVolume(volume)
}

// ─── Hut onboarding gate ─────────────────────────────────────────────────────

async function isOnboarded() {
  const entities = useMyEntitiesStore.getState()
  // A ring can be answered before the settings are loaded
  if (!entities.mySettings) await entities.fetchMySettings()
  return Boolean(useMyEntitiesStore.getState().mySettings?.hutOnboardedAt)
}

export async function completeOnboarding() {
  const response = await roomApi.completeOnboarding()
  const hutOnboardedAt = response.data?.data
  const entities = useMyEntitiesStore.getState()
  useMyEntitiesStore.setState({ mySettings: { ...entities.mySettings, hutOnboardedAt } })
}

// ─── Entry points ────────────────────────────────────────────────────────────

/** Calls peer. The chat thread holds the first call until onboarding is done: the Hut setup takes the chat's place. */
export async function startDirectCall(peer) {
  try {
    const response = await roomApi.startDirectCall(peer.actorId)
    const join = response.data.data
    await connect(join, { title: peer.profileName, peerActorId: peer.actorId, outgoing: true })
    useRoomStore.getState().openView()
  } catch (err) {
    if (err?.response || err?.errors) toast.error(apiErrorMessage(err))
  }
}

async function enterTribeRoom(tribeId, title) {
  try {
    const response = await roomApi.joinTribeRoom(tribeId)
    await connect(response.data.data, { title })
    useRoomStore.getState().openView()
  } catch (err) {
    if (err?.response || err?.errors) toast.error(apiErrorMessage(err))
  }
}

export async function joinTribeRoom(tribe) {
  const enter = () => enterTribeRoom(tribe.tribeId, tribe.name)
  if (await isOnboarded()) await enter()
  else useRoomStore.getState().requestOnboarding({ resume: enter })
}

async function enterGroupCall(groupId, title) {
  try {
    const response = await roomApi.startGroupCall(groupId)
    await connect(response.data.data, { title })
    useRoomStore.getState().openView()
  } catch (err) {
    if (err?.response || err?.errors) toast.error(apiErrorMessage(err))
  }
}

/** Calls a group: joins its running Hut, or opens one that rings every other member. title: the group's display name. */
export async function joinGroupCall(group, title) {
  const enter = () => enterGroupCall(group.roomId, title)
  if (await isOnboarded()) await enter()
  else useRoomStore.getState().requestOnboarding({ resume: enter })
}

/**
 * Answers a ring. A first-time user goes through the onboarding before entering, which takes longer than a ring lasts:
 * the invite is answered at once, the caller waits in the room, and the setup's last step enters it.
 */
export async function acceptInvite(invite) {
  const store = useRoomStore.getState()
  store.removeIncomingInvite(invite.inviteId)
  stopRinging()
  const isTribe = invite.scopeType === RoomScopeTypes.tribe
  const meta = { title: isTribe ? i18n.t('hut.tribe_hut') : invite.inviterName, peerActorId: invite.inviterId }
  try {
    const response = await roomApi.acceptInvite(invite.inviteId)
    const join = response.data.data
    // A group's Hut is called by the group's name
    if (join.group) meta.title = groupDisplayName(join.group, useAuthStore.getState().actorId, i18n.t)
    if (await isOnboarded()) {
      await connect(join, meta)
      useRoomStore.getState().openView()
      return
    }
    // A second ring answered during the setup takes the first call's place
    useRoomStore.getState().onboarding?.cancel?.()
    useRoomStore.getState().requestOnboarding(
      isTribe
        ? { resume: () => enterTribeRoom(invite.scopeId, meta.title) }
        : { resume: () => enterAnsweredCall(join, meta), cancel: () => endAnsweredCall(join) }
    )
  } catch (err) {
    if (err?.response || err?.errors) toast.error(apiErrorMessage(err))
  }
}

/** Enters a chat call answered before the setup, unless the caller has hung up in the meantime. */
async function enterAnsweredCall(join, meta) {
  try {
    await connect(join, meta)
  } catch {
    return // connect has told the user
  }
  if (room?.remoteParticipants.size > 0) {
    useRoomStore.getState().openView()
    return
  }
  await leaveRoom()
  toast(i18n.t('hut.call_over'))
}

/** The setup was closed after answering: entering the room for a moment and leaving it ends the call for the caller too. */
async function endAnsweredCall(join) {
  const visit = new Room()
  await visit.connect(join.url, join.token).catch(() => {})
  await visit.disconnect()
}

export async function declineInvite(invite) {
  const store = useRoomStore.getState()
  store.removeIncomingInvite(invite.inviteId)
  if (useRoomStore.getState().incomingInvites.length === 0) stopRinging()
  await roomApi.declineInvite(invite.inviteId).catch(() => {})
}

export async function inviteToRoom(invitee) {
  const store = useRoomStore.getState()
  try {
    const response = await roomApi.invite(store.roomId, invitee.actorId)
    store.addOutgoingInvite(response.data.data.inviteId, invitee.actorId)
    toast.success(i18n.t('hut.invite_sent', { name: invitee.profileName }))
  } catch (err) {
    toast.error(apiErrorMessage(err))
  }
}

export async function moderateParticipant(action, identity) {
  const store = useRoomStore.getState()
  try {
    if (action === 'remove') await roomApi.removeParticipant(store.roomId, identity)
    else await roomApi.muteParticipant(store.roomId, identity)
  } catch (err) {
    toast.error(apiErrorMessage(err))
  }
}

export { updateRingback }
