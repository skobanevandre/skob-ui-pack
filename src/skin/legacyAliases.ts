/**
 * @file src/skin/legacyAliases.ts
 * Переходный слой совместимости: старые имена алиасов (до ролей, 2026-12-11).
 *
 * - skSkinLegacyRoles — 27 имён, у которых есть роль-преемник: значение
 *   берётся из роли ТЕКУЩЕЙ шкурки (следует за сменой темы). wash-soft и
 *   wash-heavy указывают на слоты слияния hover-overlay/pressed-overlay
 *   (решение владельца: уровни 0.05/0.22 слиты в 0.08/0.14 — только
 *   hover-состояния, визуально незначимо).
 * - skSkinLegacyValues — 6 имён без преемника (palette-алиасы base-soft/
 *   graphite/graphite-soft/slate-light и scrollbar-утилиты): фиксированные
 *   значения Luminary, за темой не следуют.
 *
 * Ключи legacy в skinFile-патчах потребителей принимаются с deprecation-
 * warning до 0.10 (ремэп преемников — remapLegacyPatch); в полных шкурках
 * (defaultSkin, темы) запрещены валидатором.
 */
import type { SkSkinRole } from './types'

/** Версия, с которой legacy-ключи в skinFile станут ошибкой валидатора. */
export const SKIN_LEGACY_UNSUPPORTED = '0.10'

/** Старый алиас -> роль-преемник. */
export const skSkinLegacyRoles: Record<string, SkSkinRole> = {
  'silver': 'accent',
  'silver-gradient': 'accent-gradient',
  'base-deep': 'surface-inverse',
  'base-mid': 'surface-base',
  'panel': 'surface-sunken',
  'panel-raised': 'surface-raised',
  'panel-overlay': 'surface-overlay',
  'backdrop': 'surface-backdrop',
  'ivory': 'text-primary',
  'ivory-muted': 'text-secondary',
  'ivory-faint': 'text-disabled',
  'slate-warm': 'text-muted',
  'panel-border': 'border-subtle',
  'panel-border-strong': 'border-strong',
  'wash': 'hover-overlay',
  'wash-soft': 'hover-overlay',
  'wash-strong': 'pressed-overlay',
  'wash-heavy': 'pressed-overlay',
  'error': 'danger',
  'warn': 'warning',
  'check-round': 'radius-xs',
  'item-round': 'radius-s',
  'control-round': 'radius-m',
  'panel-round': 'radius-l',
  'pill-round': 'radius-pill',
  'panel-shadow': 'shadow-1',
  'panel-shadow-strong': 'shadow-overlay',
}

/** Старый алиас -> фиксированное значение (без преемника-роли). */
export const skSkinLegacyValues: Record<string, string> = {
  'base-soft': 'bg-[#1c2128]',
  'graphite': 'bg-[#2a2e35]',
  'graphite-soft': 'bg-[#3d424a]',
  'slate-light': 'bg-[#9ca3af]',
  'scrollbar-none': '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
  'scrollbar-hide': '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
}

/**
 * Значения legacy-алиасов поверх слотов шкурки — добавка к карте подстановки
 * резолвера, чтобы старые токены в pt-строках продолжали работать.
 */
export function legacySkinDefaults(defaults: Record<string, string | undefined>): Record<string, string> {
  const out: Record<string, string> = { ...skSkinLegacyValues }
  for (const [alias, role] of Object.entries(skSkinLegacyRoles)) {
    const value = defaults[role]
    if (value !== undefined) out[alias] = value
  }
  return out
}

export interface SkSkinRemapResult {
  defaults?: Record<string, string>
  /** Выполненные замены «алиас -> роль» — для deprecation-warning. */
  remapped: string[]
}

/**
 * Ремэп ключей defaults патча потребителя: legacy-алиас -> роль-преемник
 * (патч серебра продолжает работать, уже на роли accent). Ключи без
 * преемника (skSkinLegacyValues и неизвестные) проходят как есть — их
 * разбирает validateSkin.
 */
export function remapLegacyPatch(patch: { defaults?: Record<string, string> } | undefined): SkSkinRemapResult {
  if (!patch?.defaults) return { defaults: patch?.defaults, remapped: [] }
  const defaults: Record<string, string> = {}
  const remapped: string[] = []
  for (const [key, value] of Object.entries(patch.defaults)) {
    const role = skSkinLegacyRoles[key]
    if (role) {
      defaults[role] = value
      remapped.push(`${key} -> ${role}`)
    } else {
      defaults[key] = value
    }
  }
  return { defaults, remapped }
}

/** Старые имена, реально встреченные в списке строк (для сборочного warning'а). */
export function usedLegacyTokens(strings: string[]): string[] {
  const names = [...Object.keys(skSkinLegacyRoles), ...Object.keys(skSkinLegacyValues)]
  const found = new Set<string>()
  for (const str of strings) {
    for (const token of str.split(' ')) {
      for (const name of names) {
        if (token === name || token.endsWith(`-${name}`)) found.add(name)
      }
    }
  }
  return [...found].sort()
}
