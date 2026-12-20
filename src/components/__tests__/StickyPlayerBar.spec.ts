import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { ref } from 'vue'
import { i18nStub } from '../../__tests__/i18nStub'
import StickyPlayerBar from '../StickyPlayerBar.vue'
import { usePlaylistStore, createTrack } from '../../stores/playlist'
import { usePlayerStore } from '../../stores/player'

vi.mock('../../composables/useOutputRecorder', () => ({
  useOutputRecorder: () => ({
    isRecording: ref(false),
    isPaused: ref(false),
    recordingTime: ref(0),
    formattedTime: ref('00:00'),
    lastRecording: ref(null),
    startRecording: vi.fn(),
    stopRecording: vi.fn(),
    pauseRecording: vi.fn(),
    resumeRecording: vi.fn(),
    clearRecording: vi.fn(),
  }),
}))

const stubs = { PlayerTransport: true, VolumeControl: true, RecorderControls: true, Teleport: true }

function mountBar(liveActive = false) {
  const inputSource = liveActive
    ? { isActive: ref(true), activeIsSystem: ref(false), activeLabel: ref('Mic') }
    : null
  return mount(StickyPlayerBar, {
    global: { provide: { ...i18nStub(), inputSource }, stubs },
  })
}

function addTrack(): void {
  vi.stubGlobal('URL', { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} })
  const file = new File(['x'], 'a.mp3', { type: 'audio/mpeg' })
  usePlaylistStore().addTrack(createTrack(1, 'a.mp3', file, file, file.type))
}

describe('StickyPlayerBar: Hinweis-Puls auf den Upload-Tasten', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('pulsiert ohne geladene Dateien und hört mit dem ersten Titel auf', async () => {
    const wrapper = mountBar()
    expect(wrapper.find('.upload-group').classes()).toContain('needs-files')
    addTrack()
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.upload-group').classes()).not.toContain('needs-files')
  })

  it('pulsiert nicht, wenn ein Live-Eingang aktiv ist', () => {
    const wrapper = mountBar(true)
    expect(wrapper.find('.upload-group').classes()).not.toContain('needs-files')
  })
})

describe('StickyPlayerBar: Laden ohne Autoplay', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('fügt gewählte Dateien der Playlist hinzu, startet aber keine Wiedergabe', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} })
    const player = usePlayerStore()
    const play = vi.spyOn(player, 'play')
    const wrapper = mountBar()
    const input = wrapper.find('input[type="file"]:not([webkitdirectory])')
    const file = new File(['x'], 'a.mp3', { type: 'audio/mpeg' })
    Object.defineProperty(input.element, 'files', { value: [file] })
    await input.trigger('change')
    vi.runAllTimers()
    expect(usePlaylistStore().tracks).toHaveLength(1)
    expect(play).not.toHaveBeenCalled()
    vi.useRealTimers()
  })
})
