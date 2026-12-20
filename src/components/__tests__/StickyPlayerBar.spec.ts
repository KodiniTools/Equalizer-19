import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { ref } from 'vue'
import { i18nStub } from '../../__tests__/i18nStub'
import StickyPlayerBar from '../StickyPlayerBar.vue'
import { usePlaylistStore, createTrack } from '../../stores/playlist'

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
