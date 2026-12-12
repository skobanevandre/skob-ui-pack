/**
 * @file src/skin/loader.ts
 * Загрузка файла шкурки потребителя (опция модуля `skinFile`).
 *
 * Файл лежит у потребителя и написан на TS/ESM или JSON
 * (`export default { defaults: …, components: … } satisfies SkSkinPatch`) —
 * читается jiti в setup модуля, а не в рантайме: литеральные классы патча
 * должны попасть в исходники, которые сканирует Tailwind, до сборки CSS.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createJiti } from 'jiti'
import { validateSkin, validateSkinComponents } from './validateSkin'
import type { SkSkinPatch } from './types'

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function skinFromModule(mod: unknown, file: string): { patch: SkSkinPatch; warnings: string[] } {
  if (!isPlainObject(mod)) {
    throw new Error(`skob-ui: файл шкурки ${file} не экспортирует объект. Ожидается \`export default { defaults, components } satisfies SkSkinPatch\`.`)
  }
  const m = mod as Record<PropertyKey, unknown> & { default?: unknown }
  const candidate = (isPlainObject(m.default) ? m.default : m) as Record<string, unknown>
  const patch: SkSkinPatch = {}
  const errors: string[] = []
  const defaultsValue = candidate.defaults
  if (defaultsValue !== undefined) {
    if (!isPlainObject(defaultsValue)) {
      errors.push(`defaults — ожидался объект, получен ${typeof defaultsValue}`)
    } else {
      for (const [name, section] of Object.entries(defaultsValue)) {
        if (typeof section !== 'string') errors.push(`defaults.${name} — ожидалась строка, получен ${typeof section}`)
      }
      patch.defaults = defaultsValue as SkSkinPatch['defaults']
    }
  }
  const componentsValue = candidate.components
  if (componentsValue !== undefined) {
    if (!isPlainObject(componentsValue)) {
      errors.push(`components — ожидался объект, получен ${typeof componentsValue}`)
    } else {
      patch.components = componentsValue as SkSkinPatch['components']
      // Структура секций — против defaultSkin.components: строка там, где
      // секция-состояние, форма pt { class, style } и опечатка в ключе —
      // ошибки с путём и подсказкой, а не молчаливый noop у resolve.
      errors.push(...validateSkinComponents(componentsValue))
    }
  }
  const unknownKeys = Object.keys(candidate).filter((key) => key !== 'defaults' && key !== 'components')
  if (unknownKeys.length) {
    errors.push(`неизвестные разделы: ${unknownKeys.join(', ')} (ожидались defaults и components)`)
  }
  // Роли: ключи из enum, значения с разрешёнными утилитами. Патч — дельта
  // (requireAll: false); legacy-ключи потребителей разрешены с warning'ом до 0.10.
  const validation = validateSkin(patch, { requireAll: false, allowLegacy: true })
  errors.push(...validation.errors)
  if (errors.length) {
    throw new Error(`skob-ui: файл шкурки ${file} некорректен:\n- ${errors.join('\n- ')}`)
  }
  return { patch, warnings: validation.warnings }
}

/** Загрузить файл шкурки: путь (от корня проекта или абсолютный), патч — из `export default`. */
export async function loadSkinFile(path: string, resolveFrom: string): Promise<{ patch: SkSkinPatch; warnings: string[] }> {
  const filePath = resolve(resolveFrom, path)
  let loaded: unknown
  if (filePath.endsWith('.json')) {
    // JSON — мимо jiti (G18): нативный импорт JSON кэшируется Node на весь
    // процесс (ESM-кэш опциями jiti не отключается), и повторная загрузка
    // после правки файла отдавала старую шкурку. Читаем с диска как данные.
    loaded = JSON.parse(readFileSync(filePath, 'utf8'))
  } else {
    // Кэши jiti выключены (G18): moduleCache у jiti общий между инстансами и
    // переживает рестарт Nuxt внутри того же процесса — после правки skinFile
    // setup перезапускался, но jiti.import отдавал старый модуль, и шкурка
    // оставалась прежней до убийства процесса dev. Файл читается один раз за
    // setup — кэшировать нечего.
    const jiti = createJiti(import.meta.url, { moduleCache: false, fsCache: false })
    loaded = await jiti.import(filePath)
  }
  return skinFromModule(loaded, filePath)
}
