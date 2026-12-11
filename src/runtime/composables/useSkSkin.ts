/**
 * @file src/runtime/composables/useSkSkin.ts
 * Активная шкурка skob-ui: дефолтная (defaultSkin) + патч потребителя.
 *
 * Патч приходит из runtimeConfig (опция модуля `skin` / файл `skinFile`) —
 * читается при первом вызове; переключение на лету — setSkSkinPatch(patch):
 * все компоненты, читающие useSkSkin() внутри computed, перекрасятся сами.
 * Вне Nuxt-контекста (юнит-тесты, resolve вне компонента) — дефолтная шкурка.
 */
import { computed, shallowRef } from 'vue'
import { useRuntimeConfig } from '#imports'
import { defaultSkin } from '../../skin/defaultSkin'
import { patchSkin, resolveSkin } from '../../skin/resolveSkin'
import { expandSkinDefaults } from '../../skin/deriveRoles'
import { remapLegacyPatch } from '../../skin/legacyAliases'
import type { SkSkinPatch } from '../../skin/types'

const patchRef = shallowRef<SkSkinPatch>({})
let initialized = false

/** Задать патч шкурки поверх дефолтной (модуль при старте, потребитель — на лету).
 *  Legacy-ключи патча (бывшие алиасы) ремэпятся на роли-преемники — поддержка до 0.10. */
export function setSkSkinPatch(patch: SkSkinPatch | undefined): void {
  const { defaults } = remapLegacyPatch(patch)
  patchRef.value = defaults === undefined ? (patch ?? {}) : { ...patch, defaults }
}

/** Активная шкурка: дефолтная + патч, алиасы подставлены — строки ванильного Tailwind.
 *  Возвращает раздел components (pt-строки по компонентам); defaults — через `skob-ui/skin`. */
export function useSkSkin() {
  if (!initialized) {
    initialized = true
    try {
      const config = useRuntimeConfig()
      setSkSkinPatch((config.public as { skobUi?: { skin?: SkSkinPatch } }).skobUi?.skin)
    } catch {
      // вне Nuxt-контекста — дефолтная шкурка без патча
    }
  }
  return computed(() => {
    const merged = patchSkin(defaultSkin, patchRef.value)
    // Резолв по расширенной карте: слоты + производные (on-*, *-subtle) + legacy-алиасы
    return resolveSkin(merged, expandSkinDefaults(merged.defaults)).components
  }).value
}
