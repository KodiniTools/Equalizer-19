<template>
  <section class="lp-section lp-section-alt">
    <!-- Kurzer Erklärtext für die Suche nach „Online-Equalizer“ und der Verweis
         auf den Interaktiven Audio-Equalizer (Abgrenzung beider Tools). -->
    <div class="lp-wrap">
      <div class="lp-intro">
        <h2>{{ t.lp_intro_title }}</h2>
        <p>{{ t.lp_intro_p1 }}</p>
        <p>{{ t.lp_intro_p2 }}</p>
        <p class="lp-intro-other">
          {{ t.lp_intro_other }}
          <a :href="t.lp_intro_other_href">{{ t.lp_intro_other_link }}</a
          >{{ t.lp_intro_other_end }}
        </p>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
  import { injectI18n } from '../../composables/useI18n'

  const { t } = injectI18n()
</script>

<style scoped src="./landing.css"></style>

<style scoped>
  .lp-intro {
    max-width: 760px;
  }

  .lp-intro h2 {
    margin: 0 0 16px;
    font-size: clamp(26px, 3.2vw, 36px);
    line-height: 1.2;
    font-weight: 400;
    letter-spacing: -0.3px;
    color: var(--text-primary);
  }

  .lp-intro p {
    margin: 0 0 14px;
    font-size: 17px;
    line-height: 1.65;
    color: var(--text-secondary);
  }

  .lp-intro .lp-intro-other {
    margin: 22px 0 0;
    padding: 14px 18px;
    border-left: 3px solid var(--accent-primary);
    border-radius: 0 10px 10px 0;
    background: color-mix(in srgb, var(--accent-primary) 8%, transparent);
    font-size: 16px;
  }

  .lp-intro-other a {
    color: var(--text-primary);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .lp-intro-other a:focus-visible {
    outline: 2px solid var(--accent-primary);
    outline-offset: 2px;
    border-radius: 2px;
  }
</style>
