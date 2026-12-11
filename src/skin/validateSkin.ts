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
import { defaultSkin } from './defaultSkin'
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

/** Ключи формы pt инстанса — в шкурке такая форма секции не нужна. */
const PT_FORM_KEYS = new Set(['class', 'style'])

function typeOf(value: unknown): string {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'массив'
  return typeof value
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Валидатор раздела components патча шкурки: структура сверяется с
 * defaultSkin.components (структура пресетов 1:1 — расхождение ловят тесты
 * defaultSkin против skSkinComponents). Проверяются три формы-ловушки, которые
 * иначе молча игнорируются resolve-функциями:
 * - строка там, где секция-состояние («field: '…'» опустошает секцию —
 *   deepMerge заменит объект секции строкой);
 * - форма pt инстанса { class, style } («field: { class: '…' }» — resolve
 *   читает именованные состояния, ключ class среди них не встречается);
 * - неизвестный ключ секции (опечатка «filed» не доходит ни до одного
 *   элемента).
 * Всё это — ошибки сборки с путём до ключа и человекочитаемой подсказкой.
 * undefined-значения пропускаются (deepMerge трактует их как отсутствие).
 */
export function validateSkinComponents(patch: unknown, reference: unknown = defaultSkin.components): string[] {
  const errors: string[] = []
  const refRoot = isPlainObject(reference) ? reference : {}

  const walk = (patchNode: unknown, refNode: unknown, path: string, refKeys: string[]): void => {
    if (patchNode === undefined) return
    if (isPlainObject(patchNode)) {
      const keys = Object.keys(patchNode)
      if (keys.length > 0 && keys.every((key) => PT_FORM_KEYS.has(key))) {
        const states = refKeys.length ? ` (состояния секции: ${refKeys.join(', ')})` : ''
        errors.push(`${path} — форма { class, style } — это форма pt инстанса; в шкурке секция — строка или объект «состояние → строка»${states}`)
        return
      }
    }
    if (typeof refNode === 'string') {
      if (typeof patchNode !== 'string') {
        errors.push(`${path} — ожидалась строка (секция без состояний), получен ${typeOf(patchNode)}; передайте строку классов целиком`)
      }
      return
    }
    if (!isPlainObject(patchNode)) {
      if (typeof patchNode === 'string') {
        errors.push(`${path} — ожидался объект секции (состояния: ${refKeys.join(', ')}), получена строка. Строка в шкурке заменяет строку одного состояния секции — передайте объект с именем состояния`)
      } else {
        errors.push(`${path} — ожидался объект секции (состояния: ${refKeys.join(', ')}), получен ${typeOf(patchNode)}`)
      }
      return
    }
    for (const [key, child] of Object.entries(patchNode)) {
      const childPath = `${path}.${key}`
      const childRef = (refNode as Record<string, unknown>)[key]
      if (childRef === undefined) {
        errors.push(`${childPath} — неизвестный ключ (известные: ${refKeys.join(', ')})`)
        continue
      }
      walk(child, childRef, childPath, isPlainObject(childRef) ? Object.keys(childRef) : [])
    }
  }

  if (patch === undefined) return errors
  if (!isPlainObject(patch)) {
    return [`components — ожидался объект, получен ${typeOf(patch)}`]
  }
  const knownComponents = Object.keys(refRoot)
  for (const [component, section] of Object.entries(patch)) {
    const componentRef = refRoot[component]
    if (componentRef === undefined) {
      errors.push(`components.${component} — неизвестный компонент (известные: ${knownComponents.join(', ')})`)
      continue
    }
    walk(section, componentRef, `components.${component}`, isPlainObject(componentRef) ? Object.keys(componentRef) : [])
  }
  return errors
}
