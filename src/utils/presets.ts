/**
 * Center frequencies of the 19 EQ bands (Hz), logarithmically spaced in
 * roughly half-octave steps from 20 Hz to 20 kHz.
 * Single source of truth for the audio engine, the UI and the presets below.
 */
export const EQ_BAND_FREQUENCIES: readonly number[] = [
  20, 30, 45, 63, 90, 135, 200, 300, 450, 630, 900, 1350, 2000, 3000, 4500, 6300, 9000, 13500,
  20000,
]

/**
 * Default Q (quality factor) of every EQ band. Matches the ~half-octave band
 * spacing above so adjacent bands overlap only moderately (Q ≈ 2.5 ≙ ~0.57 oct).
 */
export const EQ_BAND_Q = 2.5

/**
 * Human-readable band frequency: 630 → "630", 1350 → "1.4k", 2000 → "2k".
 */
export function formatFrequency(freq: number): string {
  if (freq >= 1000) {
    const k = freq / 1000
    return (Number.isInteger(k) ? k.toString() : k.toFixed(1)) + 'k'
  }
  return freq.toString()
}

/** Engine dynamics settings; attack / release in seconds. */
export interface DynamicsSettings {
  threshold: number
  knee: number
  ratio: number
  attack: number
  release: number
}

export type DynamicsKey = keyof DynamicsSettings

/**
 * Default dynamics compressor settings (moderate, to prevent clipping).
 */
export const DEFAULT_DYNAMICS: Readonly<DynamicsSettings> = Object.freeze({
  threshold: -30, // dB (higher = less compression)
  knee: 20, // dB (smoother transition)
  ratio: 4, // ratio (gentler compression)
  attack: 0.003, // seconds
  release: 0.25, // seconds
})

// Gains in dB, one value per band in EQ_BAND_FREQUENCIES:
//  20  30  45  63  90 135 200 300 450 630 900 1.35k 2k 3k 4.5k 6.3k 9k 13.5k 20k
// Guidelines: boosts stay within ±6 dB (Bass/Treble Boost ±7), the sub band
// (20 Hz) is never the peak of a bass lift (rumble, headroom), the low mids
// (200–450 Hz) are the usual place to clean up mud, presence lives at 2–4.5 kHz
// and air at 9–13.5 kHz. Genre curves follow common mastering practice.
export const EQ_PRESETS: Record<string, readonly number[]> = {
  Flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  // Guitar-driven: punch at 45–90 Hz, slight low-mid cleanup, bite at 2–6 kHz
  Rock: [2, 3, 4, 3, 2, 0, -1, -1, -1, 0, 0, 1, 2, 3, 3, 3, 2, 2, 1],
  // Tight low end, forward vocals at 1–3 kHz, soft highs
  Pop: [-1, 0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 2, 2, 1, 1, 0, -1, -1, -1],
  // Warm bass, open mids, gentle air for cymbals and room
  Jazz: [1, 2, 3, 2, 1, 0, -1, -1, 0, 0, 0, 1, 1, 2, 2, 2, 2, 1, 1],
  // Natural balance: a touch of weight below 90 Hz, cleaner low mids, air for strings
  Classical: [1, 2, 2, 1, 0, 0, 0, -1, -1, -1, 0, 0, 1, 2, 2, 3, 3, 3, 2],
  // Synth bass at 30–63 Hz (not 20 Hz), scooped low mids, crisp highs
  Electronic: [2, 4, 5, 4, 2, -1, -2, -2, -1, 0, 1, 1, 2, 2, 3, 4, 4, 3, 2],
  // Four-on-the-floor: kick and sub at 45–63 Hz, mids back, bright but not harsh
  Dance: [3, 5, 5, 4, 2, 0, -1, -2, -2, -1, 0, 0, 1, 2, 3, 3, 3, 2, 1],
  // 808 and kick at 45–63 Hz, vocal presence at 2–4.5 kHz, hi-hats kept smooth
  'Hip-Hop': [3, 5, 6, 5, 3, 1, 0, -1, -1, 0, 0, 0, 1, 2, 2, 2, 1, 1, 0],
  // Warm, round bass, smooth mids, silky highs for vocals
  'R&B': [2, 4, 5, 4, 2, 1, 0, 0, 0, 0, 0, 1, 2, 2, 1, 1, 2, 2, 1],
  // Bass and drums tight at 45–90 Hz, slap and horns at 2–4.5 kHz
  Funk: [1, 3, 4, 4, 3, 1, 0, 0, 0, 0, 1, 1, 2, 3, 3, 2, 1, 1, 0],
  // Scooped mids, tight lows, aggressive bite at 3–6.3 kHz
  Metal: [2, 3, 4, 3, 1, -1, -2, -2, -1, 0, 0, 0, 1, 3, 4, 4, 3, 2, 1],
  // Warm body for guitar and voice at 90–200 Hz and 900 Hz–2 kHz, no harsh top
  Blues: [1, 2, 3, 3, 2, 1, 0, 0, 0, 1, 2, 2, 2, 2, 1, 1, 1, 0, 0],
  // Clear vocals and acoustic guitar at 2–4.5 kHz, modest low end
  Country: [0, 1, 2, 2, 1, 0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 2, 2, 1, 0],
  // Body without boom, string detail and air at 4.5–13.5 kHz
  Acoustic: [0, 1, 2, 2, 1, 0, 0, 0, 0, 0, 1, 1, 2, 2, 2, 3, 3, 2, 1],
  // Percussion and brass: lively 2–6.3 kHz, moderate warmth below 90 Hz
  Latin: [1, 2, 3, 3, 2, 1, 0, 0, 0, 0, 1, 1, 2, 3, 3, 3, 2, 2, 1],
  // Heavy, deep bass at 30–90 Hz, laid-back mids, soft highs
  Reggae: [3, 5, 6, 5, 3, 1, 0, -1, -1, -1, 0, 0, 0, 1, 2, 2, 1, 0, 0],
  // Soft and warm: gentle low lift, relaxed low mids, subtle air
  Lounge: [2, 3, 3, 2, 1, 0, 0, -1, -1, 0, 0, 0, 0, 1, 1, 2, 2, 2, 1],
  Vocal: [-3, -3, -2, -1, 0, 0, 1, 1, 2, 2, 2, 3, 3, 2, 2, 1, 0, -1, -2],
  // Peak at 45–63 Hz, not at 20 Hz: more weight, less rumble and clipping
  'Bass Boost': [4, 6, 7, 6, 4, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  'Treble Boost': [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 4, 4, 4, 4],
  // Bass and treble up, mids down; the low lift peaks at 30–45 Hz, not at 20 Hz
  'V-Shape': [3, 5, 5, 4, 2, 0, -1, -2, -3, -3, -2, -1, 0, 1, 2, 3, 4, 4, 3],
}

/** Compressor preset as stored: threshold, knee, ratio, attack / release in ms. */
export interface CompPreset {
  th: number
  kn: number
  ra: number
  at: number
  re: number
}

// Full-mix compression (the app processes the whole mix, not single tracks):
// attack 3–20 ms lets transients through, release ≥ 50 ms avoids pumping on
// bass-heavy material (shorter releases distort low frequencies in the
// WebAudio compressor), knee widens for transparent genres.
export const COMP_PRESETS: Record<string, CompPreset> = {
  // Basic
  Gentle: { th: -18, kn: 8, ra: 2, at: 10, re: 100 },
  Medium: { th: -24, kn: 15, ra: 4, at: 5, re: 50 },
  Heavy: { th: -30, kn: 20, ra: 8, at: 2, re: 80 },

  // Genre
  Rock: { th: -22, kn: 10, ra: 5, at: 5, re: 60 },
  Pop: { th: -20, kn: 12, ra: 3.5, at: 8, re: 80 },
  Jazz: { th: -16, kn: 15, ra: 2, at: 15, re: 120 },
  Classical: { th: -14, kn: 20, ra: 1.5, at: 20, re: 150 },
  Electronic: { th: -28, kn: 6, ra: 6, at: 3, re: 60 },
  Dance: { th: -26, kn: 6, ra: 5, at: 8, re: 70 },
  'Hip-Hop': { th: -26, kn: 8, ra: 5, at: 10, re: 80 },
  'R&B': { th: -22, kn: 12, ra: 3.5, at: 10, re: 120 },
  Funk: { th: -22, kn: 8, ra: 4, at: 6, re: 90 },
  Metal: { th: -24, kn: 6, ra: 6, at: 3, re: 60 },
  Blues: { th: -18, kn: 14, ra: 2.5, at: 15, re: 140 },
  Country: { th: -20, kn: 12, ra: 3, at: 12, re: 120 },
  Acoustic: { th: -16, kn: 16, ra: 2, at: 20, re: 180 },
  Latin: { th: -22, kn: 10, ra: 4, at: 5, re: 80 },
  Reggae: { th: -22, kn: 8, ra: 4, at: 15, re: 150 },
  Lounge: { th: -18, kn: 16, ra: 2.5, at: 20, re: 200 },

  // Instrument / Voice
  Vocal: { th: -20, kn: 12, ra: 3, at: 8, re: 80 },
  Drums: { th: -24, kn: 6, ra: 6, at: 2, re: 60 },
  Bass: { th: -22, kn: 10, ra: 4, at: 12, re: 100 },
  Podcast: { th: -18, kn: 14, ra: 3, at: 10, re: 90 },

  // Mastering
  Master: { th: -16, kn: 10, ra: 2.5, at: 3, re: 100 },
  Limiter: { th: -6, kn: 0, ra: 20, at: 0.5, re: 50 },
}

export interface CompPresetGroup {
  /** translation key of the group label */
  labelKey: string
  presets: string[]
}

/**
 * Compressor preset groups (label = translation key) in display order.
 */
export const COMP_PRESET_GROUPS: readonly CompPresetGroup[] = [
  { labelKey: 'comp_cat_basic', presets: ['Gentle', 'Medium', 'Heavy'] },
  {
    labelKey: 'comp_cat_genre',
    presets: [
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
    ],
  },
  { labelKey: 'comp_cat_instrument', presets: ['Vocal', 'Drums', 'Bass', 'Podcast'] },
  { labelKey: 'comp_cat_mastering', presets: ['Master', 'Limiter'] },
]

/**
 * Convert a COMP_PRESETS entry (attack / release in ms) to engine dynamics
 * settings (attack / release in seconds).
 */
export function compPresetToDynamics(preset: CompPreset): DynamicsSettings {
  return {
    threshold: preset.th,
    ratio: preset.ra,
    knee: preset.kn,
    attack: preset.at / 1000,
    release: preset.re / 1000,
  }
}

/**
 * Name of the compressor preset whose values equal the given dynamics
 * settings, or '' when they match none (e.g. after manual adjustments).
 */
export function findCompPreset(dynamics: Partial<DynamicsSettings> | null | undefined): string {
  if (!dynamics) return ''
  const same = (a: number, b: number | undefined): boolean =>
    b !== undefined && Math.abs(a - b) < 1e-9
  for (const [name, preset] of Object.entries(COMP_PRESETS)) {
    const target = compPresetToDynamics(preset)
    if ((Object.keys(target) as DynamicsKey[]).every((key) => same(target[key], dynamics[key]))) {
      return name
    }
  }
  return ''
}
