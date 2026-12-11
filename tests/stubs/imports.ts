/**
 * Заглушка '#imports' для юнит-тестов вне Nuxt.
 * Патч шкурки тесты задают через __setSkobUiSkin, отключение
 * Nuxt-контекста — через __setNoNuxtContext.
 */
import { ref } from 'vue'
import type { SkSkinPatch } from '../../src/skin/types'

let skin: SkSkinPatch | undefined
let noContext = false
/** Локаль из runtimeConfig (задаётся крюком __setSkobUiLocale). */
let locale: string | undefined

/** Состояния useState по ключам — как в Nuxt, одно на ключ.
 *  Значение — настоящий Vue-ref: компоненты читают состояние в computed и
 *  шаблонах, где работает только реактивный источник (раньше был плоский
 *  объект — настоящий computed кэшировал навсегда и переключение locale
 *  на лету переставало быть видимым). */
const stateMap = new Map<string, { value: unknown }>()

export function useRuntimeConfig() {
  if (noContext) {
    throw new Error('Nuxt-контекста нет (заглушка tests/stubs/imports.ts)')
  }
  return { public: { skobUi: { skin, locale } } }
}

export function useState<T>(key: string, init?: () => T) {
  if (!stateMap.has(key)) {
    stateMap.set(key, ref(init ? init() : (undefined as T)))
  }
  return stateMap.get(key) as { value: T }
}

/**
 * computed — настоящий из Vue: объекты-компоненты читают его в ШАБЛОНАХ,
 * где разворачивание работает только по __v_isRef. Раньше стоял самодельный
 * без кэша — рендер-тесты (confirmDialogRender) падали на dict.common.
 */
export { computed } from 'vue'

/** Тестовый крюк: задать патч шкурки (опция модуля skin/skinFile). */
export function __setSkobUiSkin(next: SkSkinPatch | undefined) {
  skin = next
}

/** Тестовый крюк: задать локаль в runtimeConfig (опция модуля). */
export function __setSkobUiLocale(next: string | undefined) {
  locale = next
}

/** Тестовый крюк: имитировать вызов вне Nuxt (useRuntimeConfig кидает). */
export function __setNoNuxtContext(next: boolean) {
  noContext = next
}

/** Тестовый крюк: очистить все useState-состояния. */
export function __resetStates() {
  stateMap.clear()
}
