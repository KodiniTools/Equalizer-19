<template>
  <div class="app-page">
    <!-- Notification System -->
    <Notification />

    <!-- Shared Files Banner -->
    <div v-if="sharedBanner" class="shared-banner" :class="'shared-banner-' + sharedBanner.type">
      <AppIcon :name="bannerIcon" size="18" />
      <span>{{ sharedBanner.message }}</span>
    </div>

    <!-- Main Content -->
    <main class="app-main">
      <div class="container main-layout app-frame">
        <!-- Console header: tool name, way back to the landing page, undo/redo, help -->
        <header class="app-topbar">
          <div class="app-brand">
            <span class="app-brand-badge" aria-hidden="true">19</span>
            <h1 class="app-brand-title">Equalizer 19</h1>
            <nav :aria-label="t.app_back_home">
              <router-link to="/" class="page-link app-back">
                <span aria-hidden="true">←</span> {{ t.app_back_home }}
              </router-link>
            </nav>
          </div>
          <div class="app-topbar-tools">
            <HistoryControls />
            <router-link to="/faq" class="page-link">{{ t.app_help }}</router-link>
            <ThemeToggle />
          </div>
        </header>

        <!-- Narrow screens: one section at a time instead of three stacked columns -->
        <UiSegmentedControl
          :model-value="activeTab"
          class="app-tabs"
          :options="tabOptions"
          :label="t.app_tabs_label"
          variant="surface"
          size="lg"
          block
          @update:model-value="onTabChange"
        />

        <div class="grid-three-column">
          <!-- Left Column: Playlist -->
          <div class="column-left" :class="{ 'is-active': activeTab === 'source' }">
            <!-- Input source: playlist or live audio input -->
            <InputSource />

            <!-- Playlist -->
            <Playlist />
          </div>

          <!-- Center Column: Equalizer & Visualizer -->
          <div class="column-center" :class="{ 'is-active': activeTab === 'eq' }">
            <!-- Equalizer: curve editor with the live spectrum behind it -->
            <Equalizer />

            <!-- Input / Output Level Meter -->
            <AudioMeter />
          </div>

          <!-- Right Column: Dynamics Processor (incl. presets) -->
          <div class="column-right" :class="{ 'is-active': activeTab === 'dynamics' }">
            <DynamicsProcessor />
          </div>
        </div>
      </div>

      <!-- Links to the other KodiniTools audio tools -->
      <RelatedTools />
    </main>

    <!-- Persistent sticky player bar (playback + recording + download) -->
    <StickyPlayerBar @files-selected="handleFilesSelected" />
  </div>
</template>

<script setup lang="ts">
  import { ref, computed, watch, provide, onMounted } from 'vue'
  import AppIcon from '../components/AppIcon.vue'
  import { useRoute, useRouter } from 'vue-router'
  import {
    getSharedFiles,
    clearSharedFiles,
    isReceivableSource,
  } from '../utils/sharedFileRepository'

  import Notification from '../components/Notification.vue'
  import StickyPlayerBar from '../components/StickyPlayerBar.vue'
  import Equalizer from '../components/Equalizer.vue'
  import AudioMeter from '../components/AudioMeter.vue'
  import DynamicsProcessor from '../components/DynamicsProcessor.vue'
  import Playlist from '../components/Playlist.vue'
  import InputSource from '../components/InputSource.vue'
  import ThemeToggle from '../components/ui/ThemeToggle.vue'
  import HistoryControls from '../components/HistoryControls.vue'
  import { useInputSource } from '../composables/useInputSource'
  import { useAudioEngineStore } from '../stores/audioEngine'
  import { usePlayerStore } from '../stores/player'
  import { useToastStore } from '../stores/toast'
  import RelatedTools from '../components/RelatedTools.vue'
  import { UiSegmentedControl } from '../components/ui'
  import type { UiSegmentedOption } from '../components/ui'
  import { injectI18n } from '../composables/useI18n'
  import type { TranslationKey } from '../i18n'
  import type { IconName } from '../utils/icons'

  const route = useRoute()
  const router = useRouter()

  const { t } = injectI18n()
  const audioEngine = useAudioEngineStore()
  const audioPlayer = usePlayerStore()
  const { notify } = useToastStore()

  // Live audio input as alternative source; stopped automatically when leaving the app
  const inputSource = useInputSource(audioEngine, audioPlayer)
  provide('inputSource', inputSource)

  type BannerType = 'success' | 'error' | 'warning' | 'info'
  interface Banner {
    type: BannerType
    message: string
  }
  const sharedBanner = ref<Banner | null>(null)

  // Section shown on narrow screens (< 900px); all three are visible otherwise.
  // Components stay mounted, so audio and keyboard shortcuts keep working.
  type TabKey = 'source' | 'eq' | 'dynamics'
  const TABS: ReadonlyArray<{ key: TabKey; label: TranslationKey }> = [
    { key: 'source', label: 'app_tab_source' },
    { key: 'eq', label: 'app_tab_eq' },
    { key: 'dynamics', label: 'app_tab_dynamics' },
  ]
  const tabOptions = computed<UiSegmentedOption<TabKey>[]>(() =>
    TABS.map((tab) => ({ value: tab.key, label: t.value[tab.label] }))
  )
  const activeTab = ref<TabKey>('eq')
  let sharedFilesHandled = false

  function onTabChange(value: string | number): void {
    activeTab.value = value as TabKey
  }

  const BANNER_ICONS: Readonly<Record<BannerType, IconName>> = {
    success: 'success',
    error: 'error',
    warning: 'warning',
    info: 'info',
  }
  const bannerIcon = computed<IconName>(() =>
    sharedBanner.value ? BANNER_ICONS[sharedBanner.value.type] : 'info'
  )

  const handleFilesSelected = (files: File[]): void => {
    notify(t.value.player_tracks_added.replace('{count}', String(files.length)), 'success')
  }

  const BANNER_HIDE_MS = 5000

  // Show the shared-files banner; autoHide removes it after BANNER_HIDE_MS
  function showBanner(type: BannerType, message: string, autoHide = true): void {
    sharedBanner.value = { type, message }
    if (autoHide) {
      setTimeout(() => {
        sharedBanner.value = null
      }, BANNER_HIDE_MS)
    }
  }

  async function loadSharedFiles(): Promise<void> {
    if (sharedFilesHandled) return
    sharedFilesHandled = true

    try {
      const records = await getSharedFiles()

      if (!records?.length) {
        showBanner('warning', t.value.sharedFilesEmpty)
        return
      }

      showBanner(
        'info',
        t.value.sharedFilesLoading.replace('{count}', String(records.length)),
        false
      )

      const { processed } = await audioPlayer.handleSharedFiles(records)

      if (processed > 0) {
        sharedBanner.value = {
          type: 'success',
          message: t.value.sharedFilesLoaded.replace('{count}', String(processed)),
        }
        await clearSharedFiles()
        setTimeout(() => {
          sharedBanner.value = null
        }, BANNER_HIDE_MS)
      } else {
        showBanner('warning', t.value.sharedFilesEmpty)
      }
    } catch (err) {
      console.error('Error loading shared files:', err)
      showBanner('error', t.value.sharedFilesError)
    }
  }

  onMounted(() => {
    // Initialize audio context on first user interaction
    const init = () => {
      audioEngine.initAudioContext()
      document.removeEventListener('click', init)
    }
    document.addEventListener('click', init, { once: true })
  })

  // Primary: after router is ready
  router.isReady().then(() => {
    if (isReceivableSource(route.query.source)) loadSharedFiles()
  })

  // Fallback: route watcher
  watch(
    () => route.query.source,
    (s) => {
      if (isReceivableSource(s)) loadSharedFiles()
    }
  )
</script>

<style scoped>
  .app-page {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    /* Werkzeugseite flach wie im Interaktiven Audioequalizer (Lichtverläufe nur auf der Startseite) */
    background: var(--primary-bg);
  }

  /* Main Content */
  .app-main {
    flex: 1;
    padding: 12px 12px 32px;
    /* Space below the fixed player bar is reserved on <body> (has-sticky-player) */
  }

  /* Frame around header and the three columns: no surface of its own since the
     Konsolen-Look, the equalizer console carries the depth */
  .app-frame {
    padding: 14px;
  }

  /* Top bar: tool name + back link / undo-redo / help, without a surface like the
     workspace title of the Interaktiver Audioequalizer */
  .app-topbar {
    padding: 10px 4px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    margin-bottom: 14px;
  }

  .app-brand {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .app-brand-badge {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: 8px;
    background: var(--hero-title-blue);
    color: var(--on-button);
    font-size: 12px;
    font-weight: 400;
    letter-spacing: -0.02em;
    flex-shrink: 0;
  }

  .app-brand-title {
    margin: 0;
    font-size: clamp(1.4rem, 2.4vw, 1.9rem);
    font-weight: 400;
    letter-spacing: -0.02em;
    color: var(--hero-title-accent);
    white-space: nowrap;
  }

  .app-back {
    margin-left: 6px;
  }

  .app-topbar-tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
  }

  /* Segment control: hidden on wide screens where all columns fit */
  .ui-segmented.app-tabs {
    display: none;
    margin-bottom: 12px;
  }

  @media (max-width: 900px) {
    .ui-segmented.app-tabs {
      display: grid;
    }

    .grid-three-column > :not(.is-active) {
      display: none;
    }
  }

  /* Small screens: the frame costs more space than it gives */
  @media (max-width: 600px) {
    .app-main {
      padding: 0 0 24px;
    }

    .app-frame {
      padding: 10px;
      border-radius: 0;
      border-left: 0;
      border-right: 0;
    }

    .app-brand-title {
      font-size: 14px;
    }

    .app-back {
      margin-left: 0;
    }
  }

  @media (max-width: 400px) {
    .app-frame {
      padding: 8px;
    }
  }

  /* Shared Files Banner */
  .shared-banner {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px 18px;
    margin: 12px 16px 0;
    border-radius: 10px;
    font-size: 13px;
    font-weight: 400;
    animation: slideIn 0.3s ease-out;
  }

  .shared-banner .icon {
    flex-shrink: 0;
  }

  .shared-banner-success {
    background: rgba(74, 222, 128, 0.12);
    border: 1px solid rgba(74, 222, 128, 0.3);
    color: var(--success);
  }

  .shared-banner-error {
    background: rgba(239, 68, 68, 0.12);
    border: 1px solid rgba(239, 68, 68, 0.3);
    color: var(--error);
  }

  .shared-banner-warning {
    background: rgba(245, 158, 11, 0.12);
    border: 1px solid rgba(245, 158, 11, 0.3);
    color: var(--warning);
  }

  .shared-banner-info {
    background: rgba(1, 79, 153, 0.12);
    border: 1px solid rgba(1, 79, 153, 0.3);
    color: var(--accent-secondary);
  }

  @keyframes slideIn {
    from {
      opacity: 0;
      transform: translateY(-10px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
</style>
