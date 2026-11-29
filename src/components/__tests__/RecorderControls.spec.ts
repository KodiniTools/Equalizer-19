import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { ref } from 'vue'
import { i18nStub } from '../../__tests__/i18nStub'
import RecorderControls from '../RecorderControls.vue'
import { useAudioEngineStore } from '../../stores/audioEngine'

// Recorder state the component sees; the tests set it directly
const isRecording = ref(false)
const hasRecording = ref(false)
const startRecording = vi.fn(async () => true)
const discardRecording = vi.fn()
const cleanup = vi.fn()

vi.mock('../../composables/useOutputRecorder', () => ({
  useOutputRecorder: () => ({
    isRecording,
    isPaused: ref(false),
    recordingFormat: ref('wav'),
    webmSupported: false,
    bitDepth: ref(16),
    bitDepths: [16, 24, 32],
    hasRecording,
    recordingTime: ref(0),
    setAudioEngine: vi.fn(),
    startRecording,
    pauseRecording: vi.fn(),
    resumeRecording: vi.fn(),
    stopRecording: vi.fn(),
    saveRecordingAs: vi.fn(),
    supportsFolderPicker: false,
    setFormat: vi.fn(),
    setBitDepth: vi.fn(),
    discardRecording,
    cleanup,
  }),
}))

// Route-leave guard registered by the component
let leaveGuard: (() => Promise<boolean> | boolean) | null = null
vi.mock('vue-router', () => ({
  onBeforeRouteLeave: (guard: () => Promise<boolean> | boolean) => {
    leaveGuard = guard
  },
}))

const global = { provide: i18nStub(), stubs: { Teleport: true } }

// Each test unmounts its component, so no beforeunload listener outlives it
enableAutoUnmount(afterEach)

function button(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('button').find((b) => b.text() === text)!
}

describe('RecorderControls', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    isRecording.value = false
    hasRecording.value = false
    leaveGuard = null
    vi.clearAllMocks()
  })

  it('legt beim ersten Klick auf Aufnahme den AudioContext an (E7)', async () => {
    const engine = useAudioEngineStore()
    const init = vi.spyOn(engine, 'initAudioContext').mockImplementation(() => {})
    const wrapper = mount(RecorderControls, { global })

    await wrapper.find('button.rec').trigger('click')
    await flushPromises()

    expect(init).toHaveBeenCalledTimes(1)
    expect(startRecording).toHaveBeenCalledTimes(1)
    expect(init.mock.invocationCallOrder[0]).toBeLessThan(
      startRecording.mock.invocationCallOrder[0]
    )
  })

  it('fragt vor „Neue Aufnahme“ nach und verwirft nur nach Bestätigung (E3)', async () => {
    hasRecording.value = true
    const wrapper = mount(RecorderControls, { global })

    await wrapper.find('button.new').trigger('click')
    expect(wrapper.text()).toContain('rec_discard_text')
    await button(wrapper, 'rec_discard_keep').trigger('click')
    await flushPromises()
    expect(discardRecording).not.toHaveBeenCalled()
    expect(wrapper.text()).not.toContain('rec_discard_text')

    await wrapper.find('button.new').trigger('click')
    await button(wrapper, 'rec_discard_confirm').trigger('click')
    await flushPromises()
    expect(discardRecording).toHaveBeenCalledTimes(1)
  })

  it('hält das Verlassen der Seite mit ungespeicherter Aufnahme an (E3)', async () => {
    const wrapper = mount(RecorderControls, { global })
    expect(leaveGuard).toBeTypeOf('function')

    // Nothing recorded: leave freely
    expect(await leaveGuard!()).toBe(true)

    // Recorded but not saved: ask, "keep" stays on the page
    hasRecording.value = true
    const pending = leaveGuard!()
    await flushPromises()
    await button(wrapper, 'rec_discard_keep').trigger('click')
    expect(await pending).toBe(false)

    // Running take: "discard" leaves
    hasRecording.value = false
    isRecording.value = true
    const leaving = leaveGuard!()
    await flushPromises()
    await button(wrapper, 'rec_discard_confirm').trigger('click')
    expect(await leaving).toBe(true)

    // Reload / tab close asks via beforeunload
    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)

    wrapper.unmount()
    expect(cleanup).toHaveBeenCalledTimes(1)
    const after = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(after)
    expect(after.defaultPrevented).toBe(false)
  })
})
