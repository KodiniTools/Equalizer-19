import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { usePlayerStore } from '../player'
import { usePlaylistStore } from '../playlist'
import { useAudioEngineStore } from '../audioEngine'

/** HTMLAudioElement-Ersatz: jsdom implementiert load/play nicht. */
class FakeAudio {
  static instances: FakeAudio[] = []
  src = ''
  paused = true
  currentTime = 0
  volume = 1
  error: { code: number } | null = null
  listeners: Record<string, () => void> = {}
  constructor() {
    FakeAudio.instances.push(this)
  }
  addEventListener(event: string, handler: () => void) {
    this.listeners[event] = handler
  }
  removeEventListener(event: string) {
    delete this.listeners[event]
  }
  load() {}
  async play() {
    this.paused = false
  }
  pause() {
    this.paused = true
  }
}
/** Datei-Attrappen: der Store liest nur name, size und type. */
function files(n: number): File[] {
  return Array.from(
    { length: n },
    (_, i) => ({ name: `t${i}.mp3`, size: 1, type: 'audio/mpeg' }) as File
  )
}

describe('Player-Store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    FakeAudio.instances = []
    vi.stubGlobal('Audio', FakeAudio)
    vi.stubGlobal('URL', {
      createObjectURL: (b: File) => `blob:${b.name}`,
      revokeObjectURL: () => {},
    })
    // Ohne Web Audio in jsdom meldet die Engine den fehlenden AudioContext
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('addFiles lädt den ersten Track in das Audio-Element', async () => {
    const player = usePlayerStore()
    const playlist = usePlaylistStore()
    player.addFiles(files(2))
    await Promise.resolve()
    expect(playlist.currentTrackIndex).toBe(0)
    expect(FakeAudio.instances[0].src).toBe('blob:t0.mp3')

    // Weitere Dateien ändern den geladenen Track nicht
    player.addFiles(files(1))
    expect(FakeAudio.instances[0].src).toBe('blob:t0.mp3')
    expect(playlist.tracks).toHaveLength(3)
  })

  it('play/pause/stop spiegeln den Zustand, removeTrack des aktuellen stoppt und lädt den Nachfolger', async () => {
    const player = usePlayerStore()
    const playlist = usePlaylistStore()
    player.addFiles(files(2))
    await player.play()
    const audio = FakeAudio.instances[0]
    expect(player.isPlaying).toBe(true)
    expect(audio.paused).toBe(false)

    player.pause()
    expect(player.isPlaying).toBe(false)
    expect(player.isPaused).toBe(true)

    player.removeTrack(0)
    await Promise.resolve()
    expect(audio.paused).toBe(true)
    expect(player.isPaused).toBe(false)
    expect(playlist.currentTrackIndex).toBe(0)
    expect(audio.src).toBe('blob:t1.mp3')
  })

  it('am Ende eines Tracks folgt der nächste, mit repeat-one derselbe', async () => {
    const player = usePlayerStore()
    const playlist = usePlaylistStore()
    player.addFiles(files(2))
    await player.play()
    const audio = FakeAudio.instances[0]

    audio.listeners.ended()
    await vi.waitFor(() => expect(audio.src).toBe('blob:t1.mp3'))
    expect(playlist.currentTrackIndex).toBe(1)

    playlist.repeatMode = 'one'
    audio.listeners.ended()
    await vi.waitFor(() => expect(player.isPlaying).toBe(true))
    expect(playlist.currentTrackIndex).toBe(1)
  })

  it('Lautstärke und Stummschaltung wirken auf das Audio-Element', async () => {
    const player = usePlayerStore()
    player.addFiles(files(1))
    const audio = FakeAudio.instances[0]
    player.setVolume(0.5)
    await Promise.resolve()
    expect(audio.volume).toBe(0.5)
    player.toggleMute()
    await Promise.resolve()
    expect(audio.volume).toBe(0)
    player.setVolume(2)
    expect(player.volume).toBe(1)
  })

  it('Lautstärkeregler und Stummschalten steuern die Audio-Engine', async () => {
    const player = usePlayerStore()
    const engine = useAudioEngineStore()
    expect(engine.masterGain).toBeCloseTo(0.7)
    player.setVolume(0.4)
    await Promise.resolve()
    expect(engine.masterGain).toBeCloseTo(0.35)
    player.toggleMute()
    await Promise.resolve()
    expect(engine.speakerMuted).toBe(true)
    expect(engine.masterGain).toBeCloseTo(0.35)
  })

  it('meldet nicht abspielbare Dateien, ignoriert aber abgebrochene Ladevorgänge', async () => {
    const player = usePlayerStore()
    player.addFiles(files(1))
    const audio = FakeAudio.instances[0]

    audio.error = { code: 1 } // MEDIA_ERR_ABORTED
    audio.listeners.error()
    expect(player.error).toBeNull()

    audio.error = { code: 4 } // MEDIA_ERR_SRC_NOT_SUPPORTED
    audio.listeners.error()
    expect(player.error?.code).toBe('file')
    const first = player.error

    audio.listeners.error()
    expect(player.error).not.toBe(first) // same error again is a new event
  })

  it('meldet eine verweigerte Wiedergabe, nicht aber einen Abbruch durch Titelwechsel', async () => {
    const player = usePlayerStore()
    player.addFiles(files(1))
    const audio = FakeAudio.instances[0]

    audio.play = () => Promise.reject(new DOMException('interrupted', 'AbortError'))
    await player.play()
    expect(player.error).toBeNull()

    audio.play = () => Promise.reject(new DOMException('blocked', 'NotAllowedError'))
    await player.play()
    expect(player.error?.code).toBe('play')
    expect(player.isPlaying).toBe(false)

    audio.play = () => Promise.reject(new DOMException('format', 'NotSupportedError'))
    await player.play()
    expect(player.error?.code).toBe('file')
  })
})
