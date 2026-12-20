<template>
  <div
    ref="barRef"
    class="sticky-player"
    :class="{ 'drop-active': isDragOver }"
    role="region"
    :aria-label="currentLanguage === 'de' ? 'Player-Leiste' : 'Player bar'"
    @dragover.prevent="onDragOver"
    @dragleave.prevent="onDragLeave"
    @drop.prevent="handleDrop"
  >
    <!-- Hidden file inputs -->
    <input
      ref="fileInput"
      type="file"
      accept="audio/*"
      multiple
      style="display: none"
      @change="handleFileSelect"
    />
    <input
      ref="folderInput"
      type="file"
      accept="audio/*"
      webkitdirectory
      mozdirectory
      style="display: none"
      @change="handleFileSelect"
    />

    <!-- Full-width progress bar at the top edge of the bar -->
    <div
      class="sp-progress"
      :class="{ disabled: !hasTrack }"
      :title="hasTrack ? t.player_seek_hint : ''"
      @click="handleProgressClick"
    >
      <div class="sp-progress-bar">
        <div class="sp-progress-fill" :style="{ width: (hasTrack ? progress : 0) + '%' }"></div>
      </div>
    </div>

    <div class="sp-body">
      <!-- LEFT: Upload + track info -->
      <div class="sp-section sp-left">
        <div class="upload-group" :class="{ 'needs-files': needsFiles }">
          <UiIconButton :label="t.player_select_files" @click="triggerFileSelect">
            <AppIcon name="file-audio" />
          </UiIconButton>
          <UiIconButton :label="t.player_select_folder" @click="triggerFolderSelect">
            <AppIcon name="folder" />
          </UiIconButton>
        </div>

        <div v-if="inputSource?.isActive.value" class="track-info">
          <span class="track-name">
            <span class="live-dot" aria-hidden="true"></span>{{ t.player_live_input }}
          </span>
          <span class="track-time">{{
            inputSource.activeIsSystem.value ? t.input_system_option : inputSource.activeLabel.value
          }}</span>
        </div>
        <div v-else-if="currentTrack" class="track-info">
          <span class="track-name">{{ currentTrack.name }}</span>
          <span class="track-time">{{ formattedCurrentTime }} / {{ formattedDuration }}</span>
        </div>
        <div v-else class="track-info empty">
          <span class="track-name">{{ hasPlaylist ? trackCountLabel : t.player_no_file }}</span>
        </div>
      </div>

      <!-- CENTER: Transport controls -->
      <PlayerTransport />

      <!-- RIGHT: Volume + Recording / Download -->
      <div class="sp-section sp-right">
        <!-- Volume -->
        <VolumeControl />

        <div class="sp-divider" aria-hidden="true"></div>

        <!-- Recording & Download -->
        <RecorderControls />
      </div>
    </div>

    <!-- Drop overlay hint -->
    <div v-if="isDragOver" class="drop-hint" aria-live="polite">
      <AppIcon name="upload" />
      <span>{{ t.player_drop_hint }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { ref, computed, inject, watch, onMounted, onBeforeUnmount } from 'vue'
  import AppIcon from './AppIcon.vue'
  import { useFileDrop } from '../composables/useFileDrop'
  import { type InputSourceApi } from '../composables/useInputSource'
  import PlayerTransport from './PlayerTransport.vue'
  import VolumeControl from './VolumeControl.vue'
  import RecorderControls from './RecorderControls.vue'
  import { UiIconButton } from './ui'
  import { storeToRefs } from 'pinia'
  import { usePlayerStore } from '../stores/player'
  import { usePlaylistStore } from '../stores/playlist'
  import { useToastStore } from '../stores/toast'
  import { injectI18n } from '../composables/useI18n'

  const emit = defineEmits<{ 'files-selected': [files: File[]] }>()

  const { t, currentLanguage } = injectI18n()
  const audioPlayer = usePlayerStore()
  const playlistStore = usePlaylistStore()
  const { notify } = useToastStore()
  // Live input state (provided by AppPage); optional so the bar also works standalone
  const inputSource = inject<InputSourceApi | null>('inputSource', null)

  const fileInput = ref<HTMLInputElement | null>(null)
  const folderInput = ref<HTMLInputElement | null>(null)
  const barRef = ref<HTMLElement | null>(null)

  // ---- Reserve space for the fixed bar ----
  // The bar overlays the bottom of the viewport. Publishing its real height
  // (it wraps to 2–3 rows on small screens) lets the page add exactly that much
  // bottom padding, so page content and the global footer stay visible.
  let resizeObserver: ResizeObserver | null = null

  function publishBarHeight(): void {
    const height = barRef.value?.offsetHeight ?? 0
    document.documentElement.style.setProperty('--sticky-player-h', `${height}px`)
  }

  onMounted(() => {
    document.body.classList.add('has-sticky-player')
    publishBarHeight()
    if (typeof ResizeObserver !== 'undefined' && barRef.value) {
      resizeObserver = new ResizeObserver(publishBarHeight)
      resizeObserver.observe(barRef.value)
    }
  })

  onBeforeUnmount(() => {
    resizeObserver?.disconnect()
    resizeObserver = null
    document.body.classList.remove('has-sticky-player')
    document.documentElement.style.removeProperty('--sticky-player-h')
  })

  const { tracks, currentTrack, hasTrack, hasPlaylist } = storeToRefs(playlistStore)
  const { progress, formattedCurrentTime, formattedDuration, error } = storeToRefs(audioPlayer)

  /** Hinweis-Puls auf den Upload-Tasten, solange weder Dateien geladen noch ein Live-Eingang aktiv ist */
  const needsFiles = computed(() => !hasPlaylist.value && !inputSource?.isActive.value)

  const trackCountLabel = computed(() =>
    tracks.value.length === 1
      ? t.value.player_track_one
      : t.value.player_tracks_count.replace('{count}', String(tracks.value.length))
  )

  // Playback errors (unplayable file, playback refused) are shown as a toast
  watch(error, (err) => {
    if (!err) return
    notify(
      err.code === 'file' ? t.value.player_error_file : t.value.player_error_play,
      'error',
      6000
    )
  })
  const { addFiles, seekToPercent } = audioPlayer

  // ---- File selection / drag & drop ----
  // Add files to the playlist and announce them. No autoplay: the first track is
  // only loaded (paused); playback starts when the user presses Play or picks a track.
  function addToPlaylist(files: File[]): void {
    addFiles(files)
    emit('files-selected', files)
    notify(t.value.player_tracks_added.replace('{count}', String(files.length)), 'success')
  }

  const { isDragOver, onDragOver, onDragLeave, handleFileSelect, handleDrop } =
    useFileDrop(addToPlaylist)

  function triggerFileSelect(): void {
    fileInput.value?.click()
  }

  function triggerFolderSelect(): void {
    folderInput.value?.click()
  }

  function handleProgressClick(event: MouseEvent): void {
    if (!hasTrack.value) return
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
    const x = event.clientX - rect.left
    const percent = (x / rect.width) * 100
    seekToPercent(percent)
  }
</script>

<style scoped>
  /* Floating glass bar, inset from the viewport edges (see --sticky-player-h in
     style.css for the space reserved below the page) */
  .sticky-player {
    position: fixed;
    left: 12px;
    right: 12px;
    bottom: 12px;
    z-index: 1000;
    max-width: 1600px;
    margin: 0 auto;
    /* Player-Leiste im Konsolen-Look: Anthrazit, Lichtkante, Tiefenschatten */
    border-radius: 18px;
    background: var(--console-bg);
    border: 1px solid var(--console-border);
    color: var(--console-text);
    box-shadow:
      0 20px 40px -10px var(--console-shadow),
      inset 0 1px 0 var(--console-highlight);
    overflow: hidden;
    transition: border-color 0.2s;
  }
  .sticky-player.drop-active {
    border-color: var(--console-gold);
    background: color-mix(in srgb, var(--plate-strip) 85%, var(--console-gold));
  }

  /* Progress bar spans the full width along the top edge */
  .sp-progress {
    width: 100%;
    padding: 0 0 2px;
    cursor: pointer;
  }

  .sp-progress.disabled {
    cursor: default;
  }

  .sp-progress-bar {
    height: 5px;
    background: var(--rail-dark);
    overflow: hidden;
  }
  .sp-progress-fill {
    height: 100%;
    background: var(--rail-blue);
    box-shadow: 0 0 8px var(--rail-glow);
    border-radius: 0 2px 2px 0;
    transition: width 0.1s;
  }

  .sp-body {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 8px 16px 10px;
  }

  .sp-section {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .sp-left {
    flex: 1 1 0;
    min-width: 0;
  }

  .sp-center {
    flex: 0 0 auto;
    justify-content: center;
    gap: 6px;
  }

  .sp-right {
    flex: 1 1 0;
    min-width: 0;
    justify-content: flex-end;
  }

  /* ---- Upload buttons (UiIconButton) ---- */
  .upload-group {
    display: flex;
    gap: 6px;
    flex-shrink: 0;
  }
  /* Dateiauswahl: goldene Tasten (Icon ohne Text, deshalb --on-button-icon) */
  .upload-group .ui-button {
    border-color: var(--button-bg);
    border-radius: 12px;
    background: var(--button-grad);
    color: var(--on-button-icon);
  }
  .upload-group .ui-button:hover:not(:disabled) {
    border-color: var(--button-bg-hover);
    background: var(--button-grad-hover);
    color: var(--on-button-icon);
  }
  /* Solange keine Datei geladen ist: dezent pulsierender Ring in der Zweitfarbe
     (Cyan/Petrol) um beide Tasten; endet mit dem ersten Titel oder Live-Eingang */
  .upload-group.needs-files .ui-button {
    animation: upload-hint 2s ease-in-out infinite;
  }
  .upload-group.needs-files .ui-button:focus-visible {
    animation: none;
  }
  @keyframes upload-hint {
    0%,
    100% {
      box-shadow: 0 0 0 0 color-mix(in srgb, var(--accent-secondary) 0%, transparent);
    }
    50% {
      box-shadow: 0 0 0 5px color-mix(in srgb, var(--accent-secondary) 50%, transparent);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .upload-group.needs-files .ui-button {
      animation: none;
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-secondary) 45%, transparent);
    }
  }

  /* ---- Track info ---- */
  .track-info {
    display: flex;
    flex-direction: column;
    gap: 2px;
    overflow: hidden;
    min-width: 0;
  }

  .track-name {
    font-size: 13px;
    font-weight: 400;
    color: var(--console-text);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .track-time {
    font-size: 11px;
    color: var(--console-muted);
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
  }

  .live-dot {
    display: inline-block;
    width: 7px;
    height: 7px;
    margin-right: 6px;
    border-radius: 50%;
    background: var(--error);
    vertical-align: middle;
  }

  .track-info.empty .track-name {
    color: var(--console-muted);
  }

  /* ---- Divider ---- */
  .sp-divider {
    width: 1px;
    height: 26px;
    background: var(--console-btn-border);
    flex-shrink: 0;
  }

  /* ---- Drop hint overlay ---- */
  .drop-hint {
    position: absolute;
    inset: 4px;
    border: 1px dashed var(--accent-primary);
    border-radius: 12px;
    padding-inline: 12px;
    text-align: center;
    background: color-mix(in srgb, var(--secondary-bg) 94%, var(--accent-primary));
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    color: var(--text-primary);
    font-size: 14px;
    font-weight: 400;
    pointer-events: none;
    z-index: 5;
  }

  .drop-hint .icon {
    width: 20px;
    height: 20px;
    flex-shrink: 0;
    color: var(--accent-primary);
  }

  /* ===== Responsive ===== */
  @media (max-width: 900px) {
    .sp-body {
      flex-wrap: wrap;
      gap: 10px 12px;
    }

    .sp-left {
      order: 1;
      flex: 1 1 100%;
    }

    .sp-center {
      order: 2;
      flex: 0 0 auto;
    }

    .sp-right {
      order: 3;
      flex: 1 1 auto;
    }
  }

  @media (max-width: 600px) {
    .sticky-player {
      left: 8px;
      right: 8px;
      bottom: 8px;
      border-radius: 14px;
    }

    .sp-body {
      padding: 8px 10px 10px;
    }

    .sp-right {
      flex-wrap: wrap;
      justify-content: center;
      gap: 8px;
    }

    .sp-divider {
      display: none;
    }
  }

  @media (max-width: 400px) {
    .sp-body {
      gap: 8px;
    }

    .sp-center {
      gap: 4px;
    }
  }
</style>
