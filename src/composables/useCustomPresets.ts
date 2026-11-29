import { ref } from 'vue'

const STORAGE_KEY = 'eq19_custom_presets'
const CUSTOM_PREFIX = '__custom__'

/** A user-defined EQ preset; `gains` holds one dB value per band. */
export interface CustomPreset {
  id: string
  name: string
  gains: number[]
}

/** The part of the Storage interface the composable uses (injectable for tests). */
export type PresetStorage = Pick<Storage, 'getItem' | 'setItem'>

/**
 * True for ids created by addPreset (distinguishes them from built-in preset names).
 */
export function isCustomPresetId(id: unknown): id is string {
  return typeof id === 'string' && id.startsWith(CUSTOM_PREFIX)
}

/** localStorage, or null where reading it throws (blocked storage, sandboxed frames). */
function defaultStorage(): PresetStorage | null {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

/**
 * User-defined EQ presets ({ id, name, gains[] }) persisted in localStorage.
 *
 * @param storage storage backend, injectable for tests
 */
export function useCustomPresets(storage: PresetStorage | null = defaultStorage()) {
  const customPresets = ref<CustomPreset[]>([])

  function loadCustomPresets(): void {
    try {
      const raw = storage?.getItem(STORAGE_KEY)
      if (raw) customPresets.value = JSON.parse(raw) as CustomPreset[]
    } catch {
      customPresets.value = []
    }
  }

  /** Write the list to storage; false when storage is missing, full or blocked. */
  function persist(): boolean {
    if (!storage) return false
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(customPresets.value))
      return true
    } catch (error) {
      console.error('Saving custom presets failed:', error)
      return false
    }
  }

  function findPreset(id: string): CustomPreset | undefined {
    return customPresets.value.find((p) => p.id === id)
  }

  /**
   * Store a new preset and return it, or null if it could not be saved (the
   * list is left unchanged then, so nothing appears that would vanish on reload).
   */
  function addPreset(name: string, gains: number[]): CustomPreset | null {
    const preset: CustomPreset = { id: `${CUSTOM_PREFIX}${Date.now()}`, name, gains }
    customPresets.value.push(preset)
    if (persist()) return preset
    customPresets.value = customPresets.value.filter((p) => p.id !== preset.id)
    return null
  }

  /**
   * Remove a preset by id. Returns the removed preset, or null if unknown.
   */
  function removePreset(id: string): CustomPreset | null {
    const preset = findPreset(id)
    if (!preset) return null
    customPresets.value = customPresets.value.filter((p) => p.id !== id)
    persist()
    return preset
  }

  return { customPresets, loadCustomPresets, findPreset, addPreset, removePreset }
}
