/**
 * @file src/skin/deriveRoles.ts
 * Производные роли шкурки: on-* и *-subtle вычисляются из базовых слотов,
 * в defaults их нет (канон ролей 2026-12-11).
 *
 * - on-accent/on-success/on-warning/on-danger/on-info — цвет текста на заливке:
 *   класс text- от аргумента accent-contrast (тот же контрастный цвет, что у
 *   акцента; в готовых темах это «base-deep» темы — совпадение с прежними
 *   строками байт-в-байт).
 * - success/warning/danger/info-subtle — подложка состояния: цвет статуса с
 *   прозрачностью 0.08 (те же rgba, что стояли литералами в hover'ах).
 *
 * Неразбираемое значение (градиент вместо плоского цвета) — производная не
 * выдаётся, соответствующий токен пройдёт через резолвер как есть.
 */
import { legacySkinDefaults } from './legacyAliases'

/** Аргумент литерального класса: bg-[#fff] -> [#fff] (та же логика, что в resolveSkin). */
function classArg(cls: string): string {
  const bracket = cls.indexOf('[')
  return bracket > -1 ? cls.slice(bracket) : cls
}

/** Плоский цвет из значения слота: bg-[#f87171] / bg-[rgb(248_113_113)] -> каналы; иначе null. */
function parseColor(value: string | undefined): { r: number; g: number; b: number } | null {
  if (!value) return null
  const hex = value.match(/^bg-\[#([0-9a-fA-F]{6})\]$/)
  const h = hex?.[1]
  if (h) {
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
    }
  }
  const rgb = value.match(/^bg-\[rgb\((\d+)_(\d+)_(\d+)(?:\/[\d.]+)?\)\]$/)
  if (rgb) return { r: Number(rgb[1]), g: Number(rgb[2]), b: Number(rgb[3]) }
  return null
}

const STATUS_SLOTS = ['accent', 'success', 'warning', 'danger', 'info'] as const

/**
 * Производные роли поверх слотов шкурки. Чистая функция: вход не мутирует,
 * возвращает только добавленные ключи (on-*, *-subtle).
 */
export function deriveSkinRoles(defaults: Record<string, string | undefined>): Record<string, string> {
  const out: Record<string, string> = {}
  const contrast = defaults['accent-contrast']
  if (contrast && classArg(contrast).startsWith('[#')) {
    for (const status of STATUS_SLOTS) {
      out[`on-${status}`] = `text-${classArg(contrast)}`
    }
  }
  for (const slot of STATUS_SLOTS) {
    if (slot === 'accent') continue // accent-subtle не определён каноном
    const color = parseColor(defaults[slot])
    if (color) out[`${slot}-subtle`] = `bg-[rgba(${color.r},${color.g},${color.b},0.08)]`
  }
  return out
}

/**
 * Полная карта подстановки для resolveSkin: слоты шкурки + производные роли
 * + legacy-алиасы (старые имена алиасов, см. legacyAliases). Вызывается везде,
 * где шкурка резолвится: module.ts (сборка потребителя), useSkSkin (рантайм),
 * генератор сейфлиста сайта.
 */
export function expandSkinDefaults(defaults: Record<string, string | undefined>): Record<string, string | undefined> {
  return {
    ...defaults,
    ...deriveSkinRoles(defaults),
    ...legacySkinDefaults(defaults),
  }
}
