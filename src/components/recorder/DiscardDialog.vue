<template>
  <UiDialog
    :open="show"
    :title="t.rec_discard_title"
    icon="alert"
    :close-label="t.rec_discard_keep"
    @close="emit('keep')"
  >
    <p class="discard-text">{{ t.rec_discard_text }}</p>

    <template #footer>
      <UiButton @click="emit('keep')">{{ t.rec_discard_keep }}</UiButton>
      <UiButton variant="primary" @click="emit('discard')">
        <AppIcon name="trash" />
        {{ t.rec_discard_confirm }}
      </UiButton>
    </template>
  </UiDialog>
</template>

<script setup lang="ts">
  import AppIcon from '../AppIcon.vue'
  import { injectI18n } from '../../composables/useI18n'
  import { UiButton, UiDialog } from '../ui'

  /**
   * Rückfrage, bevor eine noch nicht gespeicherte Aufnahme verloren geht
   * („Neue Aufnahme“, Verlassen der Seite). Schließen/Escape = behalten.
   */
  defineProps<{ show: boolean }>()

  const emit = defineEmits<{ keep: []; discard: [] }>()

  const { t } = injectI18n()
</script>

<style scoped>
  .discard-text {
    margin: 0;
    color: var(--text-secondary);
    font-size: 14px;
    line-height: 1.5;
  }
</style>
