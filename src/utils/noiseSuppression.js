import { RnnoiseWorkletNode, loadRnnoise } from '@sapphi-red/web-noise-suppressor'
import rnnoiseWorkletUrl from '@sapphi-red/web-noise-suppressor/rnnoiseWorklet.js?url'
import rnnoiseWasmUrl from '@sapphi-red/web-noise-suppressor/rnnoise.wasm?url'
import rnnoiseSimdWasmUrl from '@sapphi-red/web-noise-suppressor/rnnoise_simd.wasm?url'

/**
 * Client-side RNNoise (WASM + AudioWorklet) TrackProcessor for LiveKit microphone tracks.
 * Runs locally in the browser before Opus encoding; no server-side support required.
 */

export const NOISE_SUPPRESSION_STORAGE_KEY = 'hut.noiseSuppression'
export const NOISE_SUPPRESSION_PROCESSOR_NAME = 'rnnoise'
const RNNOISE_SAMPLE_RATE = 48000

export const isNoiseSuppressionSupported =
  typeof window !== 'undefined' &&
  Boolean(window.isSecureContext) &&
  typeof window.AudioWorkletNode === 'function' &&
  typeof window.WebAssembly === 'object'

export function readNoiseSuppression() {
  return isNoiseSuppressionSupported && localStorage.getItem(NOISE_SUPPRESSION_STORAGE_KEY) === 'true'
}

export function writeNoiseSuppression(enabled) {
  if (enabled) localStorage.setItem(NOISE_SUPPRESSION_STORAGE_KEY, 'true')
  else localStorage.removeItem(NOISE_SUPPRESSION_STORAGE_KEY)
}

let wasmBinaryPromise = null
const loadedWorkletContexts = new WeakMap()

function getWasmBinary() {
  if (!wasmBinaryPromise) {
    wasmBinaryPromise = loadRnnoise({ url: rnnoiseWasmUrl, simdUrl: rnnoiseSimdWasmUrl }).catch((err) => {
      wasmBinaryPromise = null
      throw err
    })
  }
  return wasmBinaryPromise
}

function ensureWorkletModule(audioContext) {
  let pending = loadedWorkletContexts.get(audioContext)
  if (!pending) {
    pending = audioContext.audioWorklet.addModule(rnnoiseWorkletUrl).catch((err) => {
      loadedWorkletContexts.delete(audioContext)
      throw err
    })
    loadedWorkletContexts.set(audioContext, pending)
  }
  return pending
}

export function createNoiseSuppressionProcessor() {
  let source = null
  let worklet = null
  let destination = null
  let ownContext = null
  let processedTrack = null

  async function teardown() {
    source?.disconnect()
    worklet?.disconnect()
    worklet?.destroy()
    processedTrack?.stop()
    source = null
    worklet = null
    destination = null
    processedTrack = null
    processor.processedTrack = undefined
    if (ownContext) {
      const ctx = ownContext
      ownContext = null
      await ctx.close().catch(() => {})
    }
  }

  async function setup(opts) {
    await teardown()
    try {
      let ctx = opts.audioContext
      // RNNoise frames are fixed at 480 samples (10 ms @ 48 kHz); resample via a 48 kHz context if hardware differs.
      if (!ctx || ctx.sampleRate !== RNNOISE_SAMPLE_RATE) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext
        ownContext = new AudioCtx({ sampleRate: RNNOISE_SAMPLE_RATE, latencyHint: 'interactive' })
        ctx = ownContext
      }
      if (ctx.state === 'suspended') await ctx.resume()

      const [wasmBinary] = await Promise.all([getWasmBinary(), ensureWorkletModule(ctx)])
      source = ctx.createMediaStreamSource(new MediaStream([opts.track]))
      worklet = new RnnoiseWorkletNode(ctx, { maxChannels: 1, wasmBinary })
      destination = ctx.createMediaStreamDestination()
      source.connect(worklet)
      worklet.connect(destination)
      processedTrack = destination.stream.getAudioTracks()[0]
      processor.processedTrack = processedTrack
    } catch (err) {
      await teardown()
      throw err
    }
  }

  const processor = {
    name: NOISE_SUPPRESSION_PROCESSOR_NAME,
    processedTrack: undefined,
    init: setup,
    restart: setup,
    destroy: teardown,
  }

  return processor
}
