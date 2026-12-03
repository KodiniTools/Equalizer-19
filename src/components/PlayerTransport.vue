<template>
  <div class="sp-section sp-center">
    <UiIconButton
      variant="ghost"
      :pressed="isShuffle"
      class="mode"
      :label="t.player_shuffle"
      @click="toggleShuffle"
    >
      <AppIcon name="shuffle" />
    </UiIconButton>

    <UiIconButton
      variant="ghost"
      :label="t.player_prev"
      :disabled="!canPlayPrevious"
      @click="playPrevious"
    >
      <AppIcon name="prev" />
    </UiIconButton>

    <UiIconButton
      variant="primary"
      size="md"
      round
      class="play"
      :label="isPlaying ? t.pause : t.play"
      :aria-pressed="isPlaying"
      @click="togglePlayPause"
    >
      <AppIcon v-if="isLoading" name="spinner" spin />
      <AppIcon v-else-if="isPlaying" name="pause" />
      <AppIcon v-else name="play" />
    </UiIconButton>

    <UiIconButton variant="ghost" :label="t.stop" @click="stop">
      <AppIcon name="stop" />
    </UiIconButton>

    <UiIconButton variant="ghost" :label="t.player_next" :disabled="!canPlayNext" @click="playNext">
      <AppIcon name="next" />
    </UiIconButton>

    <UiIconButton
      variant="ghost"
      :pressed="repeatMode !== 'off'"
      class="mode"
      :label="repeatTitle"
      @click="cycleRepeat"
    >
      <AppIcon name="repeat" />
      <span v-if="repeatMode === 'one'" class="repeat-one" aria-hidden="true">1</span>
    </UiIconButton>
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import AppIcon from './AppIcon.vue'
  import { UiIconButton } from './ui'
  import { storeToRefs } from 'pinia'
  import { usePlayerStore } from '../stores/player'
  import { usePlaylistStore } from '../stores/playlist'
  import { injectI18n } from '../composables/useI18n'

  const { t } = injectI18n()
  const audioPlayer = usePlayerStore()
  const playlist = usePlaylistStore()
  const { isPlaying, isLoading } = storeToRefs(audioPlayer)
  const { canPlayNext, canPlayPrevious, isShuffle, repeatMode } = storeToRefs(playlist)
  const { stop, togglePlayPause, playNext, playPrevious } = audioPlayer
  const { toggleShuffle, cycleRepeat } = playlist

  const repeatTitle = computed(() => {
    if (repeatMode.value === 'all') return t.value.player_repeat_all
    if (repeatMode.value === 'one') return t.value.player_repeat_one
    return t.value.player_repeat_off
  })
</script>

<style scoped>
  /* ---- Transport controls (UiIconButton): Konsolentasten, Play als goldener Knopf ---- */
  .sp-center .ui-button {
    border: 1px solid var(--console-btn-border);
    border-radius: 12px;
    background: var(--console-btn);
    color: var(--console-text);
    box-shadow: inset 0 1px 0 var(--console-highlight);
  }
  .sp-center .ui-button:hover:not(:disabled) {
    border-color: var(--console-btn-border-hover);
    background: var(--console-btn-hover);
    color: var(--console-text);
  }
  .sp-center .ui-button:focus-visible {
    outline-color: var(--console-gold);
  }
  /* Shuffle / Repeat „an“: goldene Schrift auf der Konsolentaste */
  .sp-center .ui-button.is-on {
    border-color: var(--console-btn-border-hover);
    background: var(--console-btn);
    color: var(--console-gold);
  }
  .sp-center .ui-button.play {
    width: 46px;
    height: 46px;
    margin: 0 4px;
    border-color: var(--knob-border);
    background: var(--knob-fill);
    color: var(--on-knob);
    box-shadow: 0 3px 6px var(--shadow-overlay);
  }
  .sp-center .ui-button.play:hover:not(:disabled) {
    border-color: var(--knob-border);
    background: var(--knob-fill-hover);
    color: var(--on-knob);
    box-shadow: 0 3px 6px var(--shadow-overlay);
  }

  .play .icon {
    width: 18px;
    height: 18px;
  }

  /* Shuffle / repeat mode buttons */
  .mode {
    position: relative;
  }

  .repeat-one {
    position: absolute;
    top: 0;
    right: 1px;
    font-size: 11px;
    font-weight: 400;
    line-height: 1;
    color: var(--console-gold);
    background: var(--plate-strip);
    border-radius: 50%;
    width: 11px;
    height: 11px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  @media (max-width: 600px) {
    .sp-center .ui-button.play {
      width: 44px;
      height: 44px;
    }
  }
</style>
