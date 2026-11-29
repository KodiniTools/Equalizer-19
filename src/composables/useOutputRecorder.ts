import { ref, computed } from 'vue'
import {
  encodeWavFromChunks,
  WAV_BIT_DEPTHS,
  type SampleChunk,
  type WavBitDepth,
} from '../utils/wavEncoder'
import { loadBitDepth, storeBitDepth } from '../utils/wavSettings'
import { savePicker, saveBlobAs, type SaveResult } from '../utils/saveFile'
import { loadWorkletModule } from '../utils/workletLoader'

const PCM_WORKLET_URL = new URL('../worklets/pcm-recorder.worklet.js', import.meta.url)
const SCRIPT_PROCESSOR_BUFFER = 4096
// Max. wait for the worklet module before recording falls back to ScriptProcessor
const WORKLET_LOAD_TIMEOUT_MS = 2000
// Clock refresh; the displayed value is whole seconds, so a short tick keeps
// the second boundary accurate after pause/resume
const TIMER_TICK_MS = 250

export type RecordingFormat = 'wav' | 'webm'

const WEBM_MIME_TYPE = 'audio/webm;codecs=opus'

/** Whether this browser can record WebM/Opus with MediaRecorder (Safari often cannot). */
export function isWebmRecordingSupported(): boolean {
  try {
    return typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(WEBM_MIME_TYPE)
  } catch {
    return false
  }
}

/** The part of the audio engine store the recorder taps. */
export interface RecorderEngine {
  audioContext: AudioContext | null
  /** master gain; the recorder captures behind it */
  gainNode: AudioNode | null
}

export type { SaveResult }

interface PcmNodes {
  source: AudioNode
  capture: AudioNode & { port?: MessagePort }
  silent: GainNode
  /** true = drop incoming samples (paused); the graph keeps running */
  setPaused: (paused: boolean) => void
  stop: () => Promise<void>
}

/** Messages the pcm-recorder worklet posts back. */
type WorkletMessage = { type: 'data'; channels: Float32Array[] } | { type: 'done' }

/**
 * Output Recorder - Records processed audio from AudioEngine
 *
 * WAV:  raw Float32 PCM is captured behind the master gain via an AudioWorklet
 *       (ScriptProcessor fallback) and written as 16/24-bit PCM or 32-bit float.
 *       No lossy intermediate step.
 * WebM: MediaRecorder (Opus), as before.
 */
export function useOutputRecorder() {
  const isRecording = ref(false)
  const isPaused = ref(false)
  const recordedChunks = ref<Blob[]>([]) // WebM blobs
  const mediaRecorder = ref<MediaRecorder | null>(null)
  // WebM stays the default where the browser can record it, otherwise WAV
  const webmSupported = isWebmRecordingSupported()
  const recordingFormat = ref<RecordingFormat>(webmSupported ? 'webm' : 'wav')
  const bitDepth = ref<WavBitDepth>(loadBitDepth())
  const recordingTime = ref(0)
  const pcmFrames = ref(0) // recorded PCM frames (reactive counter only)

  let timerInterval: ReturnType<typeof setInterval> | null = null
  // Recording clock: paused time is excluded, so it matches the output length
  let elapsedBeforeSegmentMs = 0
  let segmentStartMs = 0
  let audioEngineRef: RecorderEngine | null = null

  // --- PCM capture state (kept non-reactive: large typed arrays) ---
  let pcmChunks: SampleChunk[] = [] // chunk[ch] = Float32Array
  let pcmSampleRate = 0
  let pcmChannels = 0
  let pcmNodes: PcmNodes | null = null
  let wavCache: { bitDepth: WavBitDepth; blob: Blob } | null = null

  // --- WebM state ---
  let webmDestination: MediaStreamAudioDestinationNode | null = null

  const hasRecording = computed(() => recordedChunks.value.length > 0 || pcmFrames.value > 0)

  function setAudioEngine(engine: RecorderEngine | null): void {
    audioEngineRef = engine
  }

  function resetBuffers(): void {
    recordedChunks.value = []
    pcmChunks = []
    pcmFrames.value = 0
    pcmChannels = 0
    wavCache = null
    recordingTime.value = 0
    elapsedBeforeSegmentMs = 0
  }

  // ---------------------------------------------------------------------------
  // Recording clock (whole seconds, pause-aware)
  // ---------------------------------------------------------------------------
  function elapsedMs(): number {
    return elapsedBeforeSegmentMs + (Date.now() - segmentStartMs)
  }

  function startClock(): void {
    segmentStartMs = Date.now()
    if (timerInterval) clearInterval(timerInterval)
    timerInterval = setInterval(() => {
      recordingTime.value = Math.floor(elapsedMs() / 1000)
    }, TIMER_TICK_MS)
  }

  /** Freeze the clock; the running segment is folded into the total. */
  function stopClock(): void {
    if (timerInterval) {
      clearInterval(timerInterval)
      timerInterval = null
      elapsedBeforeSegmentMs = elapsedMs()
      recordingTime.value = Math.floor(elapsedBeforeSegmentMs / 1000)
    }
  }

  function pushPcmChunk(channels: Float32Array[] | undefined): void {
    if (!channels || channels.length === 0 || channels[0].length === 0) return
    pcmChunks.push(channels)
    pcmChannels = Math.max(pcmChannels, channels.length)
    pcmFrames.value += channels[0].length
  }

  // ---------------------------------------------------------------------------
  // WAV: PCM capture
  // ---------------------------------------------------------------------------
  async function startPcmCapture(
    audioContext: AudioContext,
    sourceNode: AudioNode
  ): Promise<boolean> {
    pcmSampleRate = audioContext.sampleRate
    const channelCount = Math.max(1, Math.min(2, audioContext.destination.channelCount || 2))

    // Silent sink keeps the capture node pulled by the graph without doubling the output
    const silent = audioContext.createGain()
    silent.gain.value = 0
    silent.connect(audioContext.destination)

    if (await loadWorkletModule(audioContext, PCM_WORKLET_URL, WORKLET_LOAD_TIMEOUT_MS)) {
      const capture = new AudioWorkletNode(audioContext, 'pcm-recorder', {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        processorOptions: { channelCount },
      })

      let resolveDone: (() => void) | null = null
      capture.port.onmessage = (event: MessageEvent<WorkletMessage>) => {
        const msg = event.data
        if (msg?.type === 'data') pushPcmChunk(msg.channels)
        else if (msg?.type === 'done' && resolveDone) resolveDone()
      }

      sourceNode.connect(capture)
      capture.connect(silent)

      pcmNodes = {
        source: sourceNode,
        capture,
        silent,
        setPaused: (paused) => capture.port.postMessage(paused ? 'pause' : 'resume'),
        stop: () =>
          new Promise<void>((resolve) => {
            resolveDone = resolve
            capture.port.postMessage('stop')
            setTimeout(resolve, 1000) // safety net if the processor never answers
          }),
      }
      return true
    }

    // Fallback: deprecated ScriptProcessorNode (still supported everywhere)
    if (typeof audioContext.createScriptProcessor !== 'function') return false
    const capture = audioContext.createScriptProcessor(
      SCRIPT_PROCESSOR_BUFFER,
      channelCount,
      channelCount
    )
    let capturing = true
    let paused = false
    capture.onaudioprocess = (event: AudioProcessingEvent) => {
      if (!capturing || paused) return
      const channels: Float32Array[] = []
      for (let ch = 0; ch < event.inputBuffer.numberOfChannels; ch++) {
        channels.push(new Float32Array(event.inputBuffer.getChannelData(ch)))
      }
      pushPcmChunk(channels)
    }
    sourceNode.connect(capture)
    capture.connect(silent)
    pcmNodes = {
      source: sourceNode,
      capture,
      silent,
      setPaused: (value) => {
        paused = value
      },
      stop: () => {
        capturing = false
        return Promise.resolve()
      },
    }
    return true
  }

  async function stopPcmCapture(): Promise<void> {
    if (!pcmNodes) return
    const nodes = pcmNodes
    pcmNodes = null
    await nodes.stop()
    try {
      nodes.source.disconnect(nodes.capture)
    } catch {
      // already disconnected
    }
    try {
      nodes.capture.disconnect()
      nodes.silent.disconnect()
    } catch {
      // ignore
    }
    if (nodes.capture.port) nodes.capture.port.onmessage = null
  }

  function buildWavBlob(): Blob | null {
    if (pcmChunks.length === 0) return null
    if (wavCache && wavCache.bitDepth === bitDepth.value) return wavCache.blob
    const blob = encodeWavFromChunks(pcmChunks, pcmChannels, pcmSampleRate, bitDepth.value)
    wavCache = { bitDepth: bitDepth.value, blob }
    return blob
  }

  // ---------------------------------------------------------------------------
  // WebM: MediaRecorder
  // ---------------------------------------------------------------------------
  function startWebmCapture(audioContext: AudioContext, sourceNode: AudioNode): boolean {
    const mimeType = WEBM_MIME_TYPE
    if (!isWebmRecordingSupported()) return false

    webmDestination = audioContext.createMediaStreamDestination()
    sourceNode.connect(webmDestination)

    const recorder = new MediaRecorder(webmDestination.stream, { mimeType })
    recorder.ondataavailable = (event: BlobEvent) => {
      if (event.data.size > 0) recordedChunks.value.push(event.data)
    }
    recorder.start(100)
    mediaRecorder.value = recorder
    return true
  }

  function stopWebmCapture(): void {
    if (mediaRecorder.value && mediaRecorder.value.state !== 'inactive') {
      mediaRecorder.value.stop()
    }
    mediaRecorder.value = null
    if (webmDestination) {
      try {
        audioEngineRef?.gainNode?.disconnect(webmDestination)
      } catch {
        // ignore
      }
      webmDestination = null
    }
  }

  // ---------------------------------------------------------------------------
  // Public recording API
  // ---------------------------------------------------------------------------
  async function startRecording(): Promise<boolean> {
    if (isRecording.value) return false
    if (!audioEngineRef?.audioContext || !audioEngineRef.gainNode) return false

    const audioContext = audioEngineRef.audioContext
    const sourceNode = audioEngineRef.gainNode

    try {
      if (audioContext.state === 'suspended') await audioContext.resume()
      resetBuffers()

      const started =
        recordingFormat.value === 'wav'
          ? await startPcmCapture(audioContext, sourceNode)
          : startWebmCapture(audioContext, sourceNode)
      if (!started) return false

      isRecording.value = true
      isPaused.value = false
      startClock()
      return true
    } catch (error) {
      console.error('Failed to start recording:', error)
      await stopPcmCapture()
      stopWebmCapture()
      return false
    }
  }

  /**
   * Pause the take. Paused time never reaches the output: the WebM recorder
   * stops collecting (MediaRecorder.pause) and the PCM capture drops samples,
   * so stop/resume yields a seamless file. The clock freezes as well.
   */
  function pauseRecording(): boolean {
    if (!isRecording.value || isPaused.value) return false
    if (pcmNodes) {
      pcmNodes.setPaused(true)
    } else if (mediaRecorder.value && mediaRecorder.value.state === 'recording') {
      mediaRecorder.value.pause()
    }
    isPaused.value = true
    stopClock()
    return true
  }

  /** Continue a paused take; samples flow into the same buffers again. */
  function resumeRecording(): boolean {
    if (!isRecording.value || !isPaused.value) return false
    if (pcmNodes) {
      pcmNodes.setPaused(false)
    } else if (mediaRecorder.value && mediaRecorder.value.state === 'paused') {
      mediaRecorder.value.resume()
    }
    isPaused.value = false
    startClock()
    return true
  }

  async function stopRecording(): Promise<boolean> {
    if (!isRecording.value) return false
    isRecording.value = false
    isPaused.value = false
    stopClock()

    if (pcmNodes) await stopPcmCapture()
    else stopWebmCapture()
    return true
  }

  /**
   * Build the final export blob. Returns { blob, ext } or null when empty.
   */
  async function buildBlob(): Promise<{ blob: Blob; ext: RecordingFormat } | null> {
    if (pcmChunks.length > 0) {
      const blob = buildWavBlob()
      return blob ? { blob, ext: 'wav' } : null
    }
    if (recordedChunks.value.length === 0) return null
    return { blob: new Blob(recordedChunks.value, { type: 'audio/webm' }), ext: 'webm' }
  }

  const supportsFolderPicker = savePicker() !== undefined

  /**
   * Save the recording with a user-chosen file name (native dialog with folder
   * choice where the browser has one, otherwise a normal download).
   *
   * Returns { ok, aborted } so callers can react to a cancelled dialog.
   */
  async function saveRecordingAs(filename = 'audio-export'): Promise<SaveResult> {
    if (!hasRecording.value) return { ok: false }
    const ext: RecordingFormat = pcmChunks.length > 0 ? 'wav' : 'webm'
    return saveBlobAs(
      async () => (await buildBlob())?.blob ?? null,
      filename,
      ext,
      ext === 'wav' ? 'audio/wav' : 'audio/webm'
    )
  }

  function setFormat(format: string): void {
    if (isRecording.value) return
    if (format !== 'wav' && format !== 'webm') return
    if (format === 'webm' && !webmSupported) return
    recordingFormat.value = format
    resetBuffers()
  }

  /**
   * Select the WAV bit depth (16 | 24 | 32). Allowed while not recording;
   * an existing PCM recording is simply re-encoded at the new depth on save.
   */
  function setBitDepth(depth: number): void {
    if (isRecording.value) return
    if (!WAV_BIT_DEPTHS.includes(depth as WavBitDepth)) return
    bitDepth.value = depth as WavBitDepth
    storeBitDepth(depth as WavBitDepth)
  }

  function discardRecording(): void {
    if (isRecording.value) return
    resetBuffers()
  }

  function cleanup(): void {
    stopClock()
    if (isRecording.value) {
      stopRecording()
    }
  }

  return {
    isRecording,
    isPaused,
    recordingFormat,
    webmSupported,
    bitDepth,
    bitDepths: WAV_BIT_DEPTHS,
    hasRecording,
    recordingTime,
    setAudioEngine,
    startRecording,
    pauseRecording,
    resumeRecording,
    stopRecording,
    saveRecordingAs,
    supportsFolderPicker,
    setFormat,
    setBitDepth,
    discardRecording,
    cleanup,
  }
}
