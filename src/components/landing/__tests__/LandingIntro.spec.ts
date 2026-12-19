import { computed, ref } from 'vue'
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import LandingIntro from '../LandingIntro.vue'
import de from '../../../i18n/de'
import en from '../../../i18n/en'

const mountIn = (texts: Record<string, string>) =>
  mount(LandingIntro, {
    global: { provide: { i18n: { t: computed(() => texts), currentLanguage: ref('de') } } },
  })

describe('LandingIntro', () => {
  it('erklärt den Online-Equalizer und verlinkt auf Deutsch den Interaktiven Equalizer', () => {
    const wrapper = mountIn(de as unknown as Record<string, string>)
    expect(wrapper.get('h2').text()).toContain('Online-Equalizer')
    const link = wrapper.get('.lp-intro-other a')
    expect(link.attributes('href')).toBe('/audioequalizer/')
    expect(wrapper.get('.lp-intro-other').text()).toMatch(/Interaktive Audio-Equalizer gedacht\.$/)
  })

  it('verlinkt auf Englisch die englische Fassung des Interaktiven Equalizers', () => {
    const wrapper = mountIn(en as unknown as Record<string, string>)
    expect(wrapper.get('h2').text()).toContain('Online equalizer')
    expect(wrapper.get('.lp-intro-other a').attributes('href')).toBe('/audioequalizer/?lang=en')
    expect(wrapper.get('.lp-intro-other').text()).toMatch(/Interactive Audio Equalizer is for\.$/)
  })
})
