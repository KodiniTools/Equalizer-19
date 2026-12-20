<template>
  <div class="heq" role="group" :aria-label="t.lp_demo_title">
    <div class="heq-head">
      <b>{{ t.lp_demo_title }}</b>
      <span class="heq-name mono" aria-live="polite">{{ presetLabel }}</span>
    </div>

    <div class="heq-presets" role="toolbar" :aria-label="t.lp_demo_presets">
      <UiButton
        v-for="name in presetNames"
        :key="name"
        size="sm"
        :pressed="name === activePreset"
        class="heq-chip"
        @click="loadPreset(name)"
      >
        {{ name }}
      </UiButton>
    </div>

    <div class="heq-stage">
      <svg
        class="heq-curve"
        :viewBox="`0 0 ${W} ${H}`"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <clipPath :id="`${uid}-up`">
            <rect x="0" y="0" :width="W" :height="curve.mid" />
          </clipPath>
          <clipPath :id="`${uid}-dn`">
            <rect x="0" :y="curve.mid" :width="W" :height="H - curve.mid" />
          </clipPath>
        </defs>
        <line
          v-for="g in curve.grid"
          :key="g.db"
          class="heq-grid"
          x1="0"
          :x2="W"
          :y1="g.y"
          :y2="g.y"
        />
        <line class="heq-zero" x1="0" :x2="W" :y1="curve.mid" :y2="curve.mid" />
        <path class="heq-fill boost" :d="curve.area" :clip-path="`url(#${uid}-up)`" />
        <path class="heq-fill cut" :d="curve.area" :clip-path="`url(#${uid}-dn)`" />
        <path class="heq-line boost" :d="curve.line" :clip-path="`url(#${uid}-up)`" />
        <path class="heq-line cut" :d="curve.line" :clip-path="`url(#${uid}-dn)`" />
      </svg>

      <div class="heq-bands">
        <input
          v-for="(freq, i) in EQ_BAND_FREQUENCIES"
          :key="freq"
          type="range"
          class="heq-slider"
          :class="{ boost: gains[i] > 0, cut: gains[i] < 0 }"
          min="-12"
          max="12"
          step="0.5"
          :value="gains[i]"
          :aria-label="`${formatFrequency(freq)} Hz`"
          :aria-valuetext="`${formatGain(gains[i])} dB`"
          @input="setGain(i, $event)"
        />
      </div>
    </div>

    <div class="heq-foot mono">
      <span>20 Hz</span>
      <span>±12 dB</span>
      <span>20 kHz</span>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue'
  import { EQ_BAND_FREQUENCIES, EQ_PRESETS, formatFrequency } from '../../utils/presets'
  import { buildEqCurve, formatGain } from '../../utils/eqCurve'
  import { injectI18n } from '../../composables/useI18n'
  import { UiButton } from '../ui'

  /**
   * Interactive 19-band demo for the landing page. Uses the real preset data
   * from presets.ts, so what the visitor sees here is what the app does.
   * Purely visual: nothing here touches the audio engine.
   */
  const props = withDefaults(
    defineProps<{
      /** Preset shown on first paint. */
      initialPreset?: string
    }>(),
    { initialPreset: 'V-Shape' }
  )

  const { t } = injectI18n()

  const W = 380
  const H = 110
  // Unique ids keep the SVG clip paths from colliding if the demo renders twice.
  const uid = `heq-${Math.random().toString(36).slice(2, 8)}`

  /** Demo chips: a representative selection, the app itself offers all presets */
  const HERO_PRESETS = [
    'Flat',
    'Rock',
    'Pop',
    'Jazz',
    'Classical',
    'Electronic',
    'Hip-Hop',
    'Metal',
    'Bass Boost',
    'V-Shape',
  ]
  const presetNames = HERO_PRESETS.filter((name) => name in EQ_PRESETS)
  const activePreset = ref<string | null>(props.initialPreset)
  const gains = ref<number[]>([...(EQ_PRESETS[props.initialPreset] || EQ_PRESETS.Flat)])

  const curve = computed(() => buildEqCurve(gains.value, { w: W, h: H }))
  const presetLabel = computed(() => activePreset.value || t.value.lp_demo_custom)

  function loadPreset(name: string): void {
    gains.value = [...EQ_PRESETS[name]]
    activePreset.value = name
  }

  function setGain(i: number, event: Event): void {
    const next = [...gains.value]
    next[i] = Number((event.target as HTMLInputElement).value)
    gains.value = next
    activePreset.value = null
  }
</script>

<style scoped>
  /* Konsolen-Look wie die Werkzeugseite (Equalizer.vue, EqCurveEditor.vue):
     Anthrazit-Konsole in beiden Themes, Spektrum-Display mit Blende,
     goldene Reglerköpfe, Anhebung gold, Absenkung blau. */
  .heq {
    display: grid;
    gap: 12px;
    min-width: 0;
    padding: 16px;
    background: var(--console-bg);
    border: 1px solid var(--console-border);
    border-radius: 22px;
    color: var(--console-text);
    box-shadow:
      0 30px 60px -20px var(--console-shadow),
      inset 0 1px 0 var(--console-highlight);
  }

  .mono {
    font-family: var(--font-mono);
  }

  .heq-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    font-size: 13px;
    color: var(--console-muted);
  }

  .heq-head b {
    font-weight: 400;
    color: var(--console-text);
  }

  .heq-name {
    font-size: 12px;
    color: var(--console-gold);
  }

  .heq-presets {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  /* Preset-Chips als Konsolentasten, die aktive als goldener Knopf */
  .heq-chip {
    height: 28px;
    padding: 0 10px;
    font-size: 12px;
    border-color: var(--console-btn-border);
    background: var(--console-btn);
    color: var(--console-text);
    box-shadow: inset 0 1px 0 var(--console-highlight);
  }

  .heq-chip:hover:not(:disabled) {
    border-color: var(--console-btn-border-hover);
    background: var(--console-btn-hover);
    color: var(--console-text);
  }

  .heq-chip:focus-visible {
    outline-color: var(--console-gold);
  }

  .heq-chip.is-on {
    border-color: var(--knob-border);
    background: var(--knob-fill);
    color: var(--on-knob);
    -webkit-text-stroke: 0;
  }

  .heq-chip.is-on:hover:not(:disabled) {
    border-color: var(--knob-border);
    background: var(--knob-fill-hover);
    color: var(--on-knob);
  }

  /* Bildschirm in der Blende: outline + Schatten liegen außerhalb der Box,
     der Rand hält den Platz dafür frei (wie .eq-stage der Werkzeugseite) */
  .heq-stage {
    position: relative;
    height: 150px;
    margin: 8px 8px 10px;
    background: var(--screen-bg);
    border: 1px solid var(--screen-border);
    border-radius: 6px;
    outline: 8px solid var(--screen-bezel);
    box-shadow:
      0 0 0 9px var(--screen-bezel-edge),
      0 2px 8px 9px var(--shadow-overlay);
  }

  .heq-curve {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
    pointer-events: none;
  }

  .heq-grid {
    stroke: var(--screen-grid);
    stroke-width: 1;
  }

  .heq-zero {
    stroke: var(--screen-zero);
    stroke-width: 1;
    stroke-dasharray: 3 4;
  }

  .heq-fill {
    opacity: 0.22;
  }

  .heq-fill.boost {
    fill: var(--console-gold);
  }

  .heq-fill.cut {
    fill: var(--console-cut);
  }

  .heq-line {
    fill: none;
    stroke-width: 2.5;
    stroke-linejoin: round;
    stroke-linecap: round;
  }

  .heq-line.boost {
    stroke: var(--console-gold);
  }

  .heq-line.cut {
    stroke: var(--console-cut);
  }

  .heq-bands {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template-columns: repeat(19, 1fr);
    gap: 2px;
  }

  .heq-slider {
    -webkit-appearance: none;
    appearance: none;
    writing-mode: vertical-lr;
    direction: rtl;
    width: 100%;
    height: 100%;
    margin: 0;
    padding: 0;
    background: transparent;
    border: 1px solid transparent;
    border-radius: 3px;
    cursor: pointer;
  }

  .heq-slider:hover {
    border-color: var(--console-btn-border);
  }

  .heq-slider:focus-visible {
    outline: 2px solid var(--console-gold);
    outline-offset: 2px;
    border-radius: 4px;
  }

  /* Dunkle Schiene, goldener Reglerkopf quer zur Schiene */
  .heq-slider::-webkit-slider-runnable-track {
    width: 4px;
    border-radius: 2px;
    background: var(--rail-dark);
    box-shadow: inset 0 1px 2px var(--rail-shadow);
  }

  .heq-slider::-moz-range-track {
    width: 4px;
    border-radius: 2px;
    background: var(--rail-dark);
    box-shadow: inset 0 1px 2px var(--rail-shadow);
  }

  .heq-slider::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 16px;
    height: 9px;
    margin-left: -6px;
    border-radius: 2px;
    background: var(--knob-fill);
    border: 1px solid var(--knob-border);
    box-shadow: 0 2px 4px var(--shadow-overlay);
    transition:
      transform 0.2s ease,
      filter 0.2s ease;
  }

  .heq-slider:hover::-webkit-slider-thumb {
    transform: scale(1.15);
    filter: brightness(1.08);
  }

  .heq-slider::-moz-range-thumb {
    width: 16px;
    height: 9px;
    border-radius: 2px;
    background: var(--knob-fill);
    border: 1px solid var(--knob-border);
    box-shadow: 0 2px 4px var(--shadow-overlay);
    transition:
      transform 0.2s ease,
      filter 0.2s ease;
  }

  .heq-slider:hover::-moz-range-thumb {
    transform: scale(1.15);
    filter: brightness(1.08);
  }

  .heq-slider.cut::-webkit-slider-thumb {
    background: var(--console-cut);
    border-color: var(--plate-chip-cut);
  }

  .heq-slider.cut::-moz-range-thumb {
    background: var(--console-cut);
    border-color: var(--plate-chip-cut);
  }

  .heq-foot {
    display: flex;
    justify-content: space-between;
    font-size: 11px;
    color: var(--console-muted);
  }

  @media (max-width: 600px) {
    .heq {
      padding: 12px;
      border-radius: 18px;
    }

    .heq-stage {
      height: 130px;
      margin: 6px 6px 8px;
      outline-width: 6px;
      box-shadow:
        0 0 0 7px var(--screen-bezel-edge),
        0 2px 8px 7px var(--shadow-overlay);
    }

    .heq-slider::-webkit-slider-thumb {
      width: 18px;
      height: 10px;
      margin-left: -7px;
    }

    .heq-slider::-moz-range-thumb {
      width: 18px;
      height: 10px;
    }
  }
</style>
