/**
 * @file src/skin/loader.ts
 * Загрузка файла шкурки потребителя (опция модуля `skinFile`).
 *
 * Файл лежит у потребителя и написан на TS/ESM или JSON
 * (`export default { defaults: …, components: … } satisfies SkSkinPatch`) —
 * читается jiti в setup модуля, а не в рантайме: литеральные классы патча
 * должны попасть в исходники, которые сканирует Tailwind, до сборки CSS.
 */
import { resolve } from 'node:path'
import { createJiti } from 'jiti'
import { validateSkin } from './validateSkin'
import { skSkinComponents } from './types'
import type { SkSkinPatch } from './types'

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Значения шкурки — строки или вложенные объекты со строками (секции pt). */
function validSection(value: unknown, path: string, errors: string[]): void {
  if (typeof value === 'string') return
  if (isPlainObject(value)) {
    for (const [key, child] of Object.entries(value)) {
      validSection(child, `${path}.${key}`, errors)
    }
    return
  }
  errors.push(`${path} — ожидалась строка или объект, получен ${typeof value}`)
}

function skinFromModule(mod: unknown, file: string): { patch: SkSkinPatch; warnings: string[] } {
  if (!isPlainObject(mod)) {
    throw new Error(`skob-ui: файл шкурки ${file} не экспортирует объект. Ожидается \`export default { defaults, components } satisfies SkSkinPatch\`.`)
  }
  const m = mod as Record<PropertyKey, unknown> & { default?: unknown }
  const candidate = (isPlainObject(m.default) ? m.default : m) as Record<string, unknown>
  const patch: SkSkinPatch = {}
  const errors: string[] = []
  for (const key of ['defaults', 'components'] as const) {
    const value = candidate[key]
    if (value === undefined) continue
    if (!isPlainObject(value)) {
      errors.push(`defaults/components — ожидался объект, получен ${typeof value}`)
      continue
    }
    for (const [name, section] of Object.entries(value)) {
      if (key === 'defaults') {
        if (typeof section !== 'string') errors.push(`defaults.${name} — ожидалась строка, получен ${typeof section}`)
      } else if (!(skSkinComponents as readonly string[]).includes(name)) {
        errors.push(`components.${name} — неизвестный компонент. Известные: ${skSkinComponents.join(', ')}`)
      } else {
        validSection(section, `components.${name}`, errors)
      }
    }
    patch[key] = value as never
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
  const jiti = createJiti(import.meta.url)
  const loaded: unknown = await jiti.import(filePath)
  return skinFromModule(loaded, filePath)
}
