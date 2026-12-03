<template>
  <div class="eq-header">
    <UiIconButton :pressed="!bypassed" :label="t.a11y_eq_bypass" @click="emit('toggle-bypass')">
      <AppIcon name="power" />
    </UiIconButton>

    <select
      class="preset-select"
      :value="modelValue"
      :aria-label="t.a11y_eq_select_preset"
      @change="onChange"
    >
      <option value="">{{ t.eq_preset_none }}</option>
      <optgroup :label="t.eq_builtin_group">
        <option v-for="(_, name) in EQ_PRESETS" :key="name" :value="name">{{ name }}</option>
      </optgroup>
      <optgroup v-if="customPresets.length" :label="t.eq_custom_group">
        <option v-for="p in customPresets" :key="p.id" :value="p.id">{{ p.name }}</option>
      </optgroup>
    </select>

    <!-- Delete custom preset -->
    <UiIconButton
      v-if="isCustomSelected"
      class="delete-btn"
      :label="t.eq_preset_delete"
      @click="emit('delete')"
    >
      <AppIcon name="trash" />
    </UiIconButton>

    <!-- Save preset button -->
    <UiIconButton
      v-if="!saving"
      class="save-btn"
      :label="t.eq_preset_save_title"
      @click="emit('save')"
    >
      <AppIcon name="save" />
    </UiIconButton>

    <UiIconButton class="reset-btn" :label="t.reset" @click="emit('reset')">
      <AppIcon name="undo" />
    </UiIconButton>
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import AppIcon from '../AppIcon.vue'
  import { EQ_PRESETS } from '../../utils/presets'
  import { isCustomPresetId, type CustomPreset } from '../../composables/useCustomPresets'
  import { injectI18n } from '../../composables/useI18n'
  import { UiIconButton } from '../ui'

  /**
   * Kopfzeile des Equalizers: Bypass, Preset-Auswahl (eingebaut + eigene),
   * Löschen/Speichern eigener Presets, Reset. Hält keinen Zustand selbst.
   */
  const props = withDefaults(
    defineProps<{
      /** Gewähltes Preset: Name eines eingebauten, ID eines eigenen oder '' (Custom) */
      modelValue?: string
      customPresets?: readonly CustomPreset[]
      bypassed?: boolean
      /** Speichern-Formular offen: blendet den Speichern-Button aus */
      saving?: boolean
    }>(),
    { modelValue: '', customPresets: () => [], bypassed: false, saving: false }
  )

  const emit = defineEmits<{
    'update:modelValue': [value: string]
    change: [value: string]
    'toggle-bypass': []
    delete: []
    save: []
    reset: []
  }>()

  const { t } = injectI18n()

  const isCustomSelected = computed(() => isCustomPresetId(props.modelValue))

  // Erst den Wert nach oben geben, dann die Änderung melden (wie v-model + @change)
  function onChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value
    emit('update:modelValue', value)
    emit('change', value)
  }
</script>

<style scoped>
  .eq-header {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 8px;
  }

  /* Preset-Auswahl und Tasten im Konsolen-Look (Anthrazit mit Lichtkante) */
  .preset-select {
    flex: 1;
    min-height: 36px;
    padding: 5px 12px;
    border: 1px solid var(--console-btn-border);
    border-radius: 10px;
    font-size: 13px;
    cursor: pointer;
    background: var(--console-btn);
    color: var(--console-text);
    box-shadow: inset 0 1px 0 var(--console-highlight);
    transition: all 0.2s ease;
    min-width: 0;
  }
  .preset-select option,
  .preset-select optgroup {
    background: var(--plate-strip);
    color: var(--console-text);
  }
  .preset-select:hover,
  .preset-select:focus {
    border-color: var(--console-btn-border-hover);
    background: var(--console-btn-hover);
    outline: none;
  }
  .eq-header .ui-button {
    border-color: var(--console-btn-border);
    background: var(--console-btn);
    color: var(--console-text);
    box-shadow: inset 0 1px 0 var(--console-highlight);
  }
  .eq-header .ui-button:hover:not(:disabled) {
    border-color: var(--console-btn-border-hover);
    background: var(--console-btn-hover);
    color: var(--console-text);
  }
  .eq-header .ui-button:focus-visible {
    outline-color: var(--console-gold);
  }
  /* Ein/Aus: goldener Knopf wie die Play-Taste */
  .eq-header .ui-button.is-on {
    border-color: var(--knob-border);
    background: var(--knob-fill);
    color: var(--on-knob);
  }
  .eq-header .ui-button.is-on:hover:not(:disabled) {
    border-color: var(--knob-border);
    background: var(--knob-fill-hover);
    color: var(--on-knob);
  }

  .eq-header .ui-button.delete-btn:hover:not(:disabled) {
    background: var(--error);
    border-color: var(--error);
    color: #ffffff;
  }

  @media (max-width: 600px) {
    .eq-header {
      gap: 5px;
    }

    .preset-select {
      font-size: 12px;
      padding: 6px 8px;
    }
  }
</style>
