/**
 * @file src/theme/loader.ts
 * Загрузка файла глобальной темы потребителя (опция модуля `themeFile`).
 *
 * Файл лежит у потребителя и написан на TS/ESM (`export default { ... }
 * satisfies SkThemeConfig`) — читается jiti в setup модуля, а не в рантайме:
 * классы темы должны попасть в safelist TW3 и `@source inline` TW4
 * до сборки CSS, иначе Tailwind их не скомпилирует.
 */
import { resolve } from 'node:path'
import { createJiti } from 'jiti'
import { skThemeComponents } from './types'
import type { SkThemeConfig } from './types'

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Вытащить объект темы из загруженного модуля. jiti возвращает плоскую
 * обёртку c interop: у ESM `export default { … }` и CJS
 * `module.exports = { … }` тема лежит в `default`, а у модуля БЕЗ явного
 * default jiti сам подставляет в `default` весь экспорт — по форме такие
 * случаи неотличимы. Поэтому кандидат проверяется содержимым: ключи темы —
 * только имена компонентов; чужой модуль и опечатка в имени отсекаются.
 */
function themeFromModule(mod: unknown): Record<string, unknown> | null {
  if (!isPlainObject(mod)) {
    return null
  }
  const m = mod as Record<PropertyKey, unknown> & { default?: unknown }
  const candidate = isPlainObject(m.default) ? m.default : m
  const known = skThemeComponents as readonly string[]
  const keys = Object.keys(candidate).filter((key) => key !== 'default' && key !== '__esModule')
  if (keys.every((key) => known.includes(key))) {
    return candidate
  }
  return null
}

/**
 * Слияние двух тем: инлайн поверх файла. Переопределение по компоненту
 * целиком — секция либо целиком из файла, либо целиком из nuxt.config;
 * миксовать классы одной секции из двух мест не имеет смысла.
 */
export function mergeTheme(inline: SkThemeConfig, file: SkThemeConfig): SkThemeConfig {
  return { ...file, ...inline }
}

/** Загрузить файл темы: путь (от корня проекта или абсолютный), объект — из `export default`. */
export async function loadThemeFile(path: string, resolveFrom: string): Promise<SkThemeConfig> {
  const filePath = resolve(resolveFrom, path)
  const jiti = createJiti(import.meta.url)
  const loaded: unknown = await jiti.import(filePath)
  const theme = themeFromModule(loaded)
  if (!theme) {
    throw new Error(
      `skob-ui: файл темы ${filePath} не экспортирует объект темы. ` +
      'Ожидается `export default { ... } satisfies SkThemeConfig`, ключи — компоненты: ' +
      `${skThemeComponents.join(', ')}.`
    )
  }
  return theme as SkThemeConfig
}
