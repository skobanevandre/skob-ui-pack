/**
 * Заглушка '#imports' для юнит-тестов вне Nuxt.
 * Тему уровня 2 тесты задают через __setSkobUiTheme, отключение
 * Nuxt-контекста — через __setNoNuxtContext.
 */
import type { SkThemeConfig } from '../../src/theme/types'

let theme: SkThemeConfig = {}
let noContext = false
/** Локаль из runtimeConfig (задаётся крюком __setSkobUiLocale). */
let locale: string | undefined

/** Состояния useState по ключам — как в Nuxt, одно на ключ. */
const stateMap = new Map<string, { value: unknown }>()

export function useRuntimeConfig() {
  if (noContext) {
    throw new Error('Nuxt-контекста нет (заглушка tests/stubs/imports.ts)')
  }
  return { public: { skobUi: { theme, locale } } }
}

export function useState<T>(key: string, init?: () => T): { value: T } {
  if (!stateMap.has(key)) {
    stateMap.set(key, { value: init ? init() : (undefined as T) })
  }
  return stateMap.get(key) as { value: T }
}

/** Минимальный computed: без кэша — вычисление на каждое чтение (тестам хватает). */
export function computed<T>(getter: () => T): { readonly value: T } {
  return { get value() { return getter() } }
}

/** Тестовый крюк: задать тему уровня 2. */
export function __setSkobUiTheme(next: SkThemeConfig) {
  theme = next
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
