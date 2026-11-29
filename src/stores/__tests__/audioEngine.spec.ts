import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { isReactive, isRef } from 'vue'
import {
  useAudioEngineStore,
  masterGainForVolume,
  MASTER_GAIN_AT_FULL_VOLUME,
} from '../audioEngine'
import { EQ_BAND_FREQUENCIES } from '../../utils/presets'

// Minimal fake of the Web Audio API (plain objects, so Vue would proxy them)
function node() {
  return {
    connect() {},
    disconnect() {},
    gain: {
      value: 1,
      setTargetAtTime(v: number) {
        this.value = v
      },
    },
    frequency: { value: 0 },
    Q: { value: 1 },
  }
}

class FakeAudioContext {
  state = 'running'
  currentTime = 0
  destination = node()
  createAnalyser = () => node()
  createDynamicsCompressor = () => ({
    ...node(),
    threshold: { value: 0 },
    ratio: { value: 1 },
    knee: { value: 0 },
    attack: { value: 0 },
    release: { value: 0 },
    reduction: -4.2,
  })
  createGain = () => node()
  createBiquadFilter = () => node()
  resume = () => Promise.resolve()
  close = () => Promise.resolve()
}

describe('audioEngine store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    window.AudioContext = FakeAudioContext as unknown as typeof AudioContext
  })

  it('hält die Parameter reaktiv, die Audio-Nodes aber roh', () => {
    const engine = useAudioEngineStore()
    engine.initAudioContext()
    expect(engine.isInitialized).toBe(true)
    expect(isReactive(engine.eqBands)).toBe(true)
    expect(isReactive(engine.dynamics)).toBe(true)
    for (const n of [
      engine.audioContext,
      engine.gainNode,
      engine.analyserNode,
      engine.dynamicsNode,
    ]) {
      expect(isReactive(n)).toBe(false)
      expect(isRef(n)).toBe(false)
    }
    expect(engine.eqFilters).toHaveLength(EQ_BAND_FREQUENCIES.length)
    expect(engine.eqFilters.every((f) => !isReactive(f))).toBe(true)
  })

  it('schreibt Band-Änderungen in Parameter und Filter', () => {
    const engine = useAudioEngineStore()
    engine.initAudioContext()
    engine.updateEqBand(3, 6)
    expect(engine.eqBands[3].gain).toBe(6)
    expect(engine.eqFilters[3].gain.value).toBe(6)
    engine.toggleEqBypass()
    expect(engine.eqBypass).toBe(true)
  })

  it('getGainReduction liefert die Absenkung des Kompressors, 0 ohne Engine oder im Bypass', () => {
    const engine = useAudioEngineStore()
    expect(engine.getGainReduction()).toBe(0)
    engine.initAudioContext()
    expect(engine.getGainReduction()).toBe(-4.2)
    engine.toggleDynamics()
    expect(engine.getGainReduction()).toBe(0)
  })

  it('Lautstärkeregler setzt die Ausgangsverstärkung (Standard 80 % = 0,7)', () => {
    expect(masterGainForVolume(0.8)).toBeCloseTo(0.7)
    expect(masterGainForVolume(1)).toBe(MASTER_GAIN_AT_FULL_VOLUME)
    expect(masterGainForVolume(-1)).toBe(0)
    expect(masterGainForVolume(Number.NaN)).toBe(0)

    const engine = useAudioEngineStore()
    expect(engine.masterGain).toBeCloseTo(0.7)
    engine.initAudioContext()
    engine.setOutputVolume(0.4)
    expect(engine.masterGain).toBeCloseTo(0.35)
  })

  it('Stummschalten schaltet nur die Lautsprecher stumm, zusammen mit Mithören', () => {
    const engine = useAudioEngineStore()
    engine.initAudioContext()
    const monitor = engine.monitorNode!
    engine.setSpeakerMuted(true)
    expect(monitor.gain.value).toBe(0)
    // Master gain (recording tap) is untouched
    expect(engine.masterGain).toBeCloseTo(0.7)
    engine.setSpeakerMuted(false)
    expect(monitor.gain.value).toBe(1)
    engine.setMonitorEnabled(false)
    expect(monitor.gain.value).toBe(0)
    engine.setSpeakerMuted(true)
    engine.setMonitorEnabled(true)
    expect(monitor.gain.value).toBe(0)
    engine.setSpeakerMuted(false)
    expect(monitor.gain.value).toBe(1)
  })
})
