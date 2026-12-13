<template>
  <component
    :is="tag"
    v-bind="rootProps"
    :class="[
      'ui-button',
      `ui-button--${variant}`,
      `ui-button--${size}`,
      { 'ui-button--round': round, 'ui-button--block': block, 'is-on': pressed === true },
    ]"
    :aria-pressed="pressed === null ? undefined : pressed"
  >
    <slot />
  </component>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import { RouterLink, type RouteLocationRaw } from 'vue-router'
  import type { UiButtonVariant, UiSize } from './types'

  /**
   * Textbutton des Design-Systems. Ersetzt das frühere globale .btn-System.
   *
   * - `variant`: secondary (Standard, neutrale Fläche) · primary · outline (beide helles
   *   Gold, --button-grad; Schrift dunkel bzw. im Light-Theme weiß mit Umriss) · ghost · danger
   * - `size`: sm (30 px) · md (36 px) · lg (44 px)
   * - `pressed`: true/false setzt aria-pressed und den Zustand „an“ (.is-on);
   *   primary/secondary werden dann zur Akzentfläche, ghost zur getönten Fläche
   * - `to` rendert als RouterLink, `href` als Link, sonst <button>
   *
   * Icons (AppIcon) kommen als Kinder in den Default-Slot. Weitere Attribute
   * (title, aria-label, disabled, @click) fallen auf das native Element durch.
   */
  const props = withDefaults(
    defineProps<{
      variant?: UiButtonVariant
      size?: UiSize
      type?: 'button' | 'submit' | 'reset'
      pressed?: boolean | null
      round?: boolean
      block?: boolean
      href?: string
      to?: RouteLocationRaw | null
    }>(),
    {
      variant: 'secondary',
      size: 'md',
      type: 'button',
      pressed: null,
      round: false,
      block: false,
      href: '',
      to: null,
    }
  )

  const tag = computed(() => (props.to ? RouterLink : props.href ? 'a' : 'button'))

  /** Nur die Attribute des jeweiligen Elements, damit kein `href: undefined` den RouterLink stört. */
  const rootProps = computed<Record<string, unknown>>(() => {
    if (props.to) return { to: props.to }
    if (props.href) return { href: props.href }
    return { type: props.type }
  })
</script>

<style scoped>
  .ui-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 36px;
    padding: 0 14px;
    border-radius: 10px;
    border: 1px solid var(--border-strong);
    background: linear-gradient(180deg, var(--card-bg), var(--secondary-bg));
    color: var(--text-primary);
    font-family: inherit;
    font-size: 13px;
    font-weight: 400;
    line-height: 1;
    text-decoration: none;
    white-space: nowrap;
    cursor: pointer;
    flex-shrink: 0;
    transition:
      background-color 0.2s ease,
      border-color 0.2s ease,
      color 0.2s ease,
      box-shadow 0.2s ease;
  }

  .ui-button:hover:not(:disabled) {
    background: var(--hover-bg);
    border-color: var(--border-strong);
    color: var(--text-primary);
  }

  .ui-button:focus-visible {
    outline: 2px solid var(--accent-primary);
    outline-offset: 2px;
  }

  .ui-button:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .ui-button :deep(.icon) {
    width: 14px;
    height: 14px;
  }

  /* ---- Varianten ---- */
  /* Primär und Outline: die eine Button-Farbe (helles Gold); die Schrift ist im
     Dark-Theme dunkel, im Light-Theme weiß mit 1-px-Umriss (--on-button-stroke) */
  .ui-button--primary,
  .ui-button--outline {
    background: var(--button-grad);
    border-color: var(--button-bg);
    color: var(--on-button);
  }

  /* Schrift-Umriss im Light-Theme (--on-button-stroke, im Dark-Theme transparent):
     ohne paint-order liegt der 1-px-Strich halb auf dem Buchstaben; mit paint-order
     wird er hinter die Füllung gemalt, 2 px ergeben dann 1 px sichtbaren Umriss. */
  .ui-button--primary,
  .ui-button--outline,
  .ui-button.is-on {
    -webkit-text-stroke: 1px var(--on-button-stroke);
  }

  @supports (paint-order: stroke fill) {
    .ui-button--primary,
    .ui-button--outline,
    .ui-button.is-on {
      -webkit-text-stroke-width: 2px;
      paint-order: stroke fill;
    }
  }

  .ui-button--primary:hover:not(:disabled),
  .ui-button--outline:hover:not(:disabled) {
    background: var(--button-grad-hover);
    border-color: var(--button-bg-hover);
    color: var(--on-button);
  }

  .ui-button--ghost {
    background: transparent;
    border-color: transparent;
    color: var(--text-secondary);
  }

  .ui-button--ghost:hover:not(:disabled) {
    background: var(--hover-bg);
    border-color: transparent;
  }

  .ui-button--danger {
    background: transparent;
    border-color: color-mix(in srgb, var(--error) 50%, transparent);
    color: var(--error);
  }

  .ui-button--danger:hover:not(:disabled) {
    background: var(--error);
    border-color: var(--error);
    color: var(--on-status);
  }

  /* ---- Größen ---- */
  .ui-button--sm {
    height: 30px;
    padding: 0 10px;
    font-size: 12px;
  }

  .ui-button--sm :deep(.icon) {
    width: 13px;
    height: 13px;
  }

  .ui-button--lg {
    height: 44px;
    padding: 0 22px;
    font-size: 15px;
    border-radius: 10px;
    gap: 8px;
  }

  .ui-button--lg :deep(.icon) {
    width: 16px;
    height: 16px;
  }

  .ui-button--round {
    border-radius: 50%;
  }

  .ui-button--block {
    width: 100%;
  }

  /* ---- Zustand „an“ (aria-pressed): Vollfläche für Schalter … ---- */
  .ui-button.is-on {
    background: var(--button-grad);
    border-color: var(--button-bg);
    color: var(--on-button);
  }

  .ui-button.is-on:hover:not(:disabled) {
    background: var(--button-grad-hover);
    border-color: var(--button-bg-hover);
    color: var(--on-button);
  }

  /* … und getönte Fläche für Modus-Buttons (Shuffle, Repeat) */
  .ui-button--ghost.is-on {
    background: color-mix(in srgb, var(--accent-primary) 20%, transparent);
    border-color: transparent;
    color: var(--accent-primary);
    -webkit-text-stroke: 0;
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent-primary) 55%, transparent);
  }

  .ui-button--ghost.is-on:hover:not(:disabled) {
    background: color-mix(in srgb, var(--accent-primary) 30%, transparent);
    color: var(--accent-primary);
  }
</style>
