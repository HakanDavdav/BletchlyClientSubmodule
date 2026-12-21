import { DisconnectReason, Room, RoomEvent, Track, createAudioAnalyser } from 'livekit-client'
import { toast } from 'react-hot-toast'
import i18n from '../i18n'
import roomApi from '../api/roomApi'
import useRoomStore from '../store/roomStore'
import useMyEntitiesStore from '../store/myEntitiesStore'
import { RoomInviteStatuses, RoomScopeTypes } from '../constants/enums'

/**
 * The single Hut (LiveKit) session of the app: connect/leave, microphone, screen share, and the tones played around
 * calls. Room events are mirrored into roomStore; components only read the store and call these functions.
 */

export const AUDIO_INPUT_STORAGE_KEY = 'hut.audioInput'
const VOLUMES_STORAGE_KEY = 'hut.volumes'

let room = null
let audioSink = null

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
      isScreenSharing: participant.isScreenShareEnabled,
    }))
  )
}

function syncScreenShare() {
  if (!room) return
  const store = useRoomStore.getState()
  const all = [...room.remoteParticipants.values(), room.localParticipant]
  const sharer = all.find((participant) => participant.getTrackPublication(Track.Source.ScreenShare)?.videoTrack)
  const track = sharer?.getTrackPublication(Track.Source.ScreenShare)?.videoTrack
  store.setScreenShare(track ? { identity: sharer.identity, name: sharer.name, track } : null)
  store.setScreenSharing(room.localParticipant.isScreenShareEnabled)
}

function attachAudio(track) {
  if (!audioSink) {
    audioSink = document.createElement('div')
    audioSink.style.display = 'none'
    document.body.appendChild(audioSink)
  }
  audioSink.appendChild(track.attach())
}

/** A chat call ends for this user once nobody else is in the room and nobody is still being rung by them. */
export function leaveIfCallIsOver() {
  const store = useRoomStore.getState()
  if (!room || store.scopeType !== RoomScopeTypes.chat || store.status !== 'connected') return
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
  if (audioSink) {
    audioSink.remove()
    audioSink = null
  }
  room = null
  const store = useRoomStore.getState()
  const showOnboarding = store.onboardingAfterCall
  store.endSession()
  if (showOnboarding) {
    store.setOnboardingAfterCall(false)
    store.requestOnboarding({ resume: null })
  }
}

// ─── Session ─────────────────────────────────────────────────────────────────

/**
 * Connects to the room a RoomJoinDto points at. meta: { title, peerActorId } for the voice bar.
 * Leaves the current room first: a user is in at most one Hut.
 */
async function connect(join, meta) {
  if (room) await leaveRoom()

  const store = useRoomStore.getState()
  store.beginSession({
    roomId: join.roomId,
    scopeType: join.scopeType,
    scopeId: join.scopeId,
    title: meta.title,
    peerActorId: meta.peerActorId || null,
    canModerate: join.canModerate,
  })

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
    .on(RoomEvent.ParticipantDisconnected, () => {
      playLeaveTone()
      syncParticipants()
      syncScreenShare()
      leaveIfCallIsOver()
    })
    .on(RoomEvent.ActiveSpeakersChanged, syncParticipants)
    .on(RoomEvent.TrackMuted, syncParticipants)
    .on(RoomEvent.TrackUnmuted, syncParticipants)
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
    .on(RoomEvent.LocalTrackPublished, () => {
      syncParticipants()
      syncScreenShare()
    })
    .on(RoomEvent.LocalTrackUnpublished, () => {
      syncParticipants()
      syncScreenShare()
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
  if (join.inviteId && meta.outgoing) store.addOutgoingInvite(join.inviteId, meta.peerActorId)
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
  syncParticipants()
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

const isOnboarded = () => Boolean(useMyEntitiesStore.getState().mySettings?.hutOnboardedAt)

/** Runs action now if the user has completed Hut onboarding; otherwise opens the onboarding modal and runs it afterwards. */
function withOnboarding(action) {
  if (isOnboarded()) return action()
  useRoomStore.getState().requestOnboarding({ resume: action })
  return Promise.resolve()
}

export async function completeOnboarding() {
  const response = await roomApi.completeOnboarding()
  const hutOnboardedAt = response.data?.data
  const entities = useMyEntitiesStore.getState()
  useMyEntitiesStore.setState({ mySettings: { ...entities.mySettings, hutOnboardedAt } })
}

// ─── Entry points ────────────────────────────────────────────────────────────

/** Calls peer. The chat thread holds the first call until onboarding is done: the Hut setup takes the chat's place. */
export async function startChatCall(peer) {
  try {
    const response = await roomApi.startChatCall(peer.actorId)
    const join = response.data.data
    await connect(join, { title: peer.profileName, peerActorId: peer.actorId, outgoing: true })
    useRoomStore.getState().openView()
  } catch (err) {
    if (err?.response || err?.errors) toast.error(apiErrorMessage(err))
  }
}

export function joinTribeRoom(tribe) {
  return withOnboarding(async () => {
    try {
      const response = await roomApi.joinTribeRoom(tribe.tribeId)
      await connect(response.data.data, { title: tribe.name })
      useRoomStore.getState().openView()
    } catch (err) {
      if (err?.response || err?.errors) toast.error(apiErrorMessage(err))
    }
  })
}

/**
 * Answers a ring. Without onboarding the call is not held up: only the microphone permission is asked now and the rest
 * of the setup is shown when the call ends.
 */
export async function acceptInvite(invite) {
  const store = useRoomStore.getState()
  store.removeIncomingInvite(invite.inviteId)
  stopRinging()
  try {
    if (!isOnboarded()) {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.getTracks().forEach((track) => track.stop())
      store.setOnboardingAfterCall(true)
    }
    const response = await roomApi.acceptInvite(invite.inviteId)
    const title = invite.scopeType === RoomScopeTypes.tribe ? i18n.t('hut.tribe_hut') : invite.inviterName
    await connect(response.data.data, { title, peerActorId: invite.inviterId })
    useRoomStore.getState().openView()
  } catch (err) {
    if (err?.name === 'NotAllowedError') toast.error(i18n.t('hut.mic_denied'))
    else if (err?.response || err?.errors) toast.error(apiErrorMessage(err))
  }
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
