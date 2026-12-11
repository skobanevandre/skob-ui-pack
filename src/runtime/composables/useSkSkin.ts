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
import type { SkSkinPatch } from '../../skin/types'

const patchRef = shallowRef<SkSkinPatch>({})
let initialized = false

/** Задать патч шкурки поверх дефолтной (модуль при старте, потребитель — на лету). */
export function setSkSkinPatch(patch: SkSkinPatch | undefined): void {
  patchRef.value = patch ?? {}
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
    return resolveSkin(merged, merged.defaults).components
  }).value
}
