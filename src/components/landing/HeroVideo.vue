<template>
  <figure class="hero-video">
    <video
      ref="video"
      :key="currentTheme"
      class="hero-video-media"
      :class="`is-${currentTheme}`"
      :poster="`${base}-${currentTheme}.webp`"
      width="1440"
      height="1080"
      muted
      loop
      playsinline
      disablepictureinpicture
      preload="none"
      role="img"
      :aria-label="t.lp_video_label"
      @play="playing = true"
      @pause="playing = false"
    >
      <source :src="`${base}-${currentTheme}.mp4`" type="video/mp4" />
    </video>
    <button
      type="button"
      class="hero-video-toggle"
      :aria-label="playing ? t.lp_video_pause : t.lp_video_play"
      @click="toggle"
    >
      <AppIcon :name="playing ? 'pause' : 'play'" size="14" />
    </button>
  </figure>
</template>

<script setup lang="ts">
  import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
  import AppIcon from '../AppIcon.vue'
  import { injectI18n } from '../../composables/useI18n'
  import { injectTheme } from '../../composables/useTheme'

  /**
   * 3D loop of the equalizer (rendered in Blender) for the landing page hero.
   * One file per theme: the light one has a white ground (CSS `multiply`), the
   * dark one a black ground (`screen`), so both melt into the page background.
   *
   * The poster shows at once; the video itself is only fetched after the page
   * has loaded and while it is on screen. With `prefers-reduced-motion` it
   * stays a still image until the visitor presses play.
   */
  const base = `${import.meta.env.BASE_URL}video/equalizer-hero`

  const { t } = injectI18n()
  const { currentTheme } = injectTheme()

  const video = ref<HTMLVideoElement | null>(null)
  const playing = ref(false)
  /** What the visitor wants; scrolling away pauses without changing it. */
  let wanted = true
  let visible = false
  let observer: IntersectionObserver | null = null

  function sync(): void {
    const el = video.value
    if (!el) return
    if (wanted && visible) {
      // Vue sets `muted` as a property only after mount; autoplay needs it.
      el.muted = true
      // Rejected when autoplay is blocked (e.g. battery saver): the poster stays.
      el.play()?.catch(() => {})
    } else {
      el.pause()
    }
  }

  function toggle(): void {
    wanted = !playing.value
    visible = true
    sync()
  }

  function observe(): void {
    if (!video.value) return
    observer?.disconnect()
    observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting
        sync()
      },
      { threshold: 0.2 }
    )
    observer.observe(video.value)
  }

  onMounted(() => {
    wanted = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (typeof IntersectionObserver === 'undefined') return
    if (document.readyState === 'complete') observe()
    else window.addEventListener('load', observe, { once: true })
  })

  // The theme switch replaces the <video> element (key): watch the new one.
  watch(currentTheme, async () => {
    playing.value = false
    await nextTick()
    if (observer) observe()
  })

  onBeforeUnmount(() => {
    window.removeEventListener('load', observe)
    observer?.disconnect()
  })
</script>

<style scoped>
  .hero-video {
    position: relative;
    margin: 0;
  }

  .hero-video-media {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 4 / 3;
  }

  /* Weißer bzw. schwarzer Grund des Videos verschwindet im Seitenhintergrund */
  .hero-video-media.is-light {
    mix-blend-mode: multiply;
  }

  .hero-video-media.is-dark {
    mix-blend-mode: screen;
  }

  .hero-video-toggle {
    position: absolute;
    right: 4px;
    bottom: 4px;
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    padding: 0;
    border: 1px solid var(--console-btn-border);
    border-radius: 50%;
    background: var(--console-btn);
    color: var(--console-text);
    cursor: pointer;
    opacity: 0.75;
    transition: opacity 0.2s ease;
  }

  .hero-video-toggle:hover,
  .hero-video-toggle:focus-visible {
    opacity: 1;
  }

  .hero-video-toggle:focus-visible {
    outline: 2px solid var(--console-gold);
    outline-offset: 2px;
  }
</style>
