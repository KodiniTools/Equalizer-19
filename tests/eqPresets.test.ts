// @vitest-environment node
import { test } from 'vitest'
import assert from 'node:assert/strict'
import { COMP_PRESETS, EQ_BAND_FREQUENCIES, EQ_PRESETS } from '../src/utils/presets'

const GENRES = [
  'Rock',
  'Pop',
  'Jazz',
  'Classical',
  'Electronic',
  'Dance',
  'Hip-Hop',
  'R&B',
  'Funk',
  'Metal',
  'Blues',
  'Country',
  'Acoustic',
  'Latin',
  'Reggae',
  'Lounge',
]

test('every EQ preset has one gain per band within ±8 dB', () => {
  for (const [name, gains] of Object.entries(EQ_PRESETS)) {
    assert.equal(gains.length, EQ_BAND_FREQUENCIES.length, name)
    for (const g of gains) assert.ok(Math.abs(g) <= 8, `${name}: ${g} dB`)
  }
})

test('EQ presets are moderate: no preset averages more than 3 dB of boost', () => {
  for (const [name, gains] of Object.entries(EQ_PRESETS)) {
    const mean = gains.reduce((a, b) => a + b, 0) / gains.length
    assert.ok(mean <= 3, `${name}: mean ${mean.toFixed(2)} dB`)
  }
})

test('bass lifts peak above 20 Hz (no sub-rumble peak)', () => {
  for (const [name, gains] of Object.entries(EQ_PRESETS)) {
    if (name === 'Flat' || gains[0] <= 0) continue
    assert.ok(Math.max(...gains.slice(1, 5)) >= gains[0], `${name}: peak at 20 Hz`)
  }
})

test('every genre has both an EQ and a compressor preset', () => {
  for (const genre of GENRES) {
    assert.ok(genre in EQ_PRESETS, `EQ: ${genre}`)
    assert.ok(genre in COMP_PRESETS, `Comp: ${genre}`)
  }
})

test('compressor presets stay in sane full-mix ranges', () => {
  for (const [name, p] of Object.entries(COMP_PRESETS)) {
    assert.ok(p.th <= -6 && p.th >= -40, `${name}: threshold`)
    assert.ok(p.kn >= 0 && p.kn <= 40, `${name}: knee`)
    assert.ok(p.ra >= 1 && p.ra <= 20, `${name}: ratio`)
    assert.ok(p.at >= 0.5 && p.at <= 50, `${name}: attack`)
    assert.ok(p.re >= 50 && p.re <= 300, `${name}: release`)
  }
})
