import { computed, nextTick, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { i18nStub } from '../../../__tests__/i18nStub'
import type { Theme } from '../../../composables/useTheme'
import HeroVideo from '../HeroVideo.vue'

type Callback = (entries: { isIntersecting: boolean }[]) => void

describe('HeroVideo', () => {
  let show: Callback
  let play: ReturnType<typeof vi.spyOn>
  let pause: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: Callback) {
          show = cb
        }
        observe() {}
        disconnect() {}
      }
    )
    play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (
      this: HTMLMediaElement
    ) {
      this.dispatchEvent(new Event('play'))
      return Promise.resolve()
    })
    pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function (
      this: HTMLMediaElement
    ) {
      this.dispatchEvent(new Event('pause'))
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  function render(reduced = false) {
    vi.stubGlobal('matchMedia', () => ({ matches: reduced }))
    const theme = ref<Theme>('light')
    const wrapper = mount(HeroVideo, {
      global: {
        provide: {
          ...i18nStub(),
          theme: { currentTheme: computed(() => theme.value), setTheme: () => {} },
        },
      },
    })
    return { wrapper, theme }
  }

  it('lädt beim Seitenaufbau nur das Standbild', () => {
    const video = render().wrapper.find('video')
    expect(video.attributes('preload')).toBe('none')
    expect(video.attributes('autoplay')).toBeUndefined()
    expect(video.attributes('poster')).toMatch(/equalizer-hero-light\.webp$/)
    expect(play).not.toHaveBeenCalled()
  })

  it('spielt nur, solange es sichtbar ist', () => {
    render()
    show([{ isIntersecting: true }])
    expect(play).toHaveBeenCalledTimes(1)
    show([{ isIntersecting: false }])
    expect(pause).toHaveBeenCalledTimes(1)
  })

  it('bleibt nach dem Anhalten von Hand auch beim Zurückscrollen stehen', async () => {
    const { wrapper } = render()
    show([{ isIntersecting: true }])
    await nextTick()
    expect(wrapper.find('button').attributes('aria-label')).toBe('lp_video_pause')
    await wrapper.find('button').trigger('click')
    show([{ isIntersecting: false }])
    show([{ isIntersecting: true }])
    expect(play).toHaveBeenCalledTimes(1)
    expect(wrapper.find('button').attributes('aria-label')).toBe('lp_video_play')
  })

  it('startet bei reduzierter Bewegung erst auf Klick', async () => {
    const { wrapper } = render(true)
    show([{ isIntersecting: true }])
    expect(play).not.toHaveBeenCalled()
    await wrapper.find('button').trigger('click')
    expect(play).toHaveBeenCalledTimes(1)
  })

  it('wechselt mit dem Theme die Fassung', async () => {
    const { wrapper, theme } = render()
    theme.value = 'dark'
    await nextTick()
    expect(wrapper.find('source').attributes('src')).toMatch(/equalizer-hero-dark\.mp4$/)
    expect(wrapper.find('video').classes()).toContain('is-dark')
  })
})
