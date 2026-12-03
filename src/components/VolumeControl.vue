<template>
  <div class="volume">
    <UiIconButton
      variant="ghost"
      :label="t.player_mute"
      :aria-pressed="isMuted"
      @click="toggleMute"
    >
      <AppIcon v-if="isMuted" name="volume-mute" />
      <AppIcon v-else-if="volume > 0.5" name="volume-high" />
      <AppIcon v-else name="volume-low" />
    </UiIconButton>
    <input
      type="range"
      min="0"
      max="100"
      :value="volume * 100"
      class="ui-range vol-slider"
      :title="t.player_vol_hint"
      :aria-label="t.a11y_volume.replace('{val}', String(Math.round(volume * 100)))"
      :aria-valuenow="Math.round(volume * 100)"
      aria-valuemin="0"
      aria-valuemax="100"
      @input="handleVolumeChange"
    />
  </div>
</template>

<script setup lang="ts">
  import AppIcon from './AppIcon.vue'
  import { UiIconButton } from './ui'
  import { storeToRefs } from 'pinia'
  import { usePlayerStore } from '../stores/player'
  import { injectI18n } from '../composables/useI18n'

  const { t } = injectI18n()
  const audioPlayer = usePlayerStore()
  const { volume, isMuted } = storeToRefs(audioPlayer)
  const { setVolume, toggleMute } = audioPlayer

  function handleVolumeChange(event: Event): void {
    const value = parseInt((event.target as HTMLInputElement).value, 10) / 100
    setVolume(value)
  }
</script>

<style scoped src="./ui/range.css"></style>

<style scoped>
  /* ---- Volume ---- */
  .volume {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }
  /* Stummschalten: Konsolentaste */
  .volume .ui-button {
    border: 1px solid var(--console-btn-border);
    border-radius: 12px;
    background: var(--console-btn);
    color: var(--console-text);
    box-shadow: inset 0 1px 0 var(--console-highlight);
  }
  .volume .ui-button:hover:not(:disabled) {
    border-color: var(--console-btn-border-hover);
    background: var(--console-btn-hover);
    color: var(--console-text);
  }
  .volume .ui-button:focus-visible {
    outline-color: var(--console-gold);
  }

  .vol-slider {
    width: 80px;
    margin: 2px;
  }

  @media (max-width: 600px) {
    .vol-slider {
      width: 60px;
    }

    /* Bleibt in der Sticky-Leiste auch auf Smartphones schmal */
    .vol-slider::-webkit-slider-thumb {
      width: 18px;
      height: 12px;
    }
    .vol-slider::-moz-range-thumb {
      width: 18px;
      height: 12px;
    }
  }
</style>
