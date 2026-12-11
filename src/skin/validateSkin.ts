/**
 * @file src/skin/validateSkin.ts
 * Валидатор раздела defaults шкурки (канон ролей 2026-12-11).
 * Детерминированный: возвращает списки ошибок и предупреждений, ничего не
 * бросает — решение о падении сборки принимает вызывающий.
 *
 * Два режима (options):
 * - полная шкурка (defaultSkin, готовые темы, merged у потребителя):
 *   requireAll: true — все 37 слотов обязаны присутствовать (NOT NULL),
 *   legacy-ключи запрещены;
 * - skinFile-патч потребителя: requireAll: false (дельта), allowLegacy: true —
 *   legacy-ключи дают deprecation-warning («поддержка до 0.10»), с 0.10 станут
 *   ошибкой.
 *
 * Значения: каждый класс значения обязан начинаться с разрешённой утилиты
 * (bg-, text-, border-, ring-, p-, px-, py-, m-, mx-, my-, gap-, rounded-,
 * shadow-); запрещены transition-/duration-/ease-/transform/flex/grid/z-/w-/h-
 * (поведение — не тема) и голые arbitrary-свойства («[…]»); ring- значения —
 * только в форме ring-[…] (контракт голов хранения).
 */
import { skSkinLegacyRoles, skSkinLegacyValues, SKIN_LEGACY_UNSUPPORTED } from './legacyAliases'
import { skSkinRoles } from './types'
import type { SkSkinRole } from './types'

export interface SkSkinValidationOptions {
  /** Требовать все слоты (полная шкурка). По умолчанию false — патч-дельта. */
  requireAll?: boolean
  /** Разрешать legacy-ключи с deprecation-warning (режим skinFile-патча). */
  allowLegacy?: boolean
}

export interface SkSkinValidation {
  errors: string[]
  warnings: string[]
}

const ALLOWED_UTILITY = new Set(['bg', 'text', 'border', 'ring', 'p', 'px', 'py', 'm', 'mx', 'my', 'gap', 'rounded', 'shadow'])
const FORBIDDEN_UTILITY = new Set(['transition', 'duration', 'ease', 'transform', 'flex', 'grid', 'z', 'w', 'h'])

function checkValue(role: string, value: string, errors: string[]): void {
  for (const cls of value.split(' ')) {
    if (!cls) continue
    const m = cls.match(/^([a-z]+)-/)
    const utility = m ? m[1] : ''
    if (!utility) {
      errors.push(`${role}: класс «${cls}» не начинается с разрешённой утилиты`)
      continue
    }
    if (FORBIDDEN_UTILITY.has(utility)) {
      errors.push(`${role}: класс «${cls}» — поведение (анимация/слой/структура) в шкурке запрещено`)
      continue
    }
    if (!ALLOWED_UTILITY.has(utility)) {
      errors.push(
        `${role}: утилита «${utility}-» класса «${cls}» не разрешена (разрешены: bg-, text-, border-, ring-, p-, px-, py-, m-, mx-, my-, gap-, rounded-, shadow-)`,
      )
      continue
    }
    if (utility === 'ring' && !cls.startsWith('ring-[')) {
      errors.push(`${role}: ring- значение — только в форме ring-[…], получено «${cls}»`)
    }
  }
}

/** Проверить раздел defaults шкурки/патча. */
export function validateSkin(skin: { defaults?: Record<string, string> }, options: SkSkinValidationOptions = {}): SkSkinValidation {
  const { requireAll = false, allowLegacy = false } = options
  const errors: string[] = []
  const warnings: string[] = []
  const defaults = skin.defaults ?? {}
  const roles = new Set<string>(skSkinRoles)
  for (const [key, value] of Object.entries(defaults)) {
    if (roles.has(key)) {
      checkValue(key, value, errors)
      continue
    }
    const successor = skSkinLegacyRoles[key]
    if (successor) {
      const msg = `«${key}» устарел -> используйте роль «${successor}», поддержка legacy-ключей до ${SKIN_LEGACY_UNSUPPORTED}`
      if (allowLegacy) warnings.push(msg)
      else errors.push(msg)
      continue
    }
    if (key in skSkinLegacyValues) {
      const msg = `«${key}» устарел (роль-преемника нет, значение зафиксировано), поддержка legacy-ключей до ${SKIN_LEGACY_UNSUPPORTED}`
      if (allowLegacy) warnings.push(msg)
      else errors.push(msg)
      continue
    }
    errors.push(`${key}: неизвестный ключ defaults — ключи шкурки: роли из skSkinRoles (${skSkinRoles.length} шт.)`)
  }
  if (requireAll) {
    for (const role of skSkinRoles as readonly SkSkinRole[]) {
      if (!(role in defaults)) errors.push(`${role}: обязательный слот отсутствует (NOT NULL)`)
    }
  }
  return { errors, warnings }
}
