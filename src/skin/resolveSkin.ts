/**
 * @file src/skin/resolveSkin.ts
 * Резолвер шкурки: детерминированная подстановка алиасов в pt-строки.
 *
 * Правила подстановки (одни и те же для дефолтной шкурки и патча потребителя):
 * - строка разбирается по пробелам на классы-токены;
 * - токен, совпадающий с именем алиаса, заменяется на его значение целиком
 *   («control-round» → «rounded-xl»);
 * - токен вида «голова-алиас» (голова — цепочка вариантов и утилиты:
 *   bg, border, hover:bg, focus-within:border…) заменяется на голову и
 *   аргумент значения: «focus-within:border-panel» при
 *   defaults.panel = «bg-[#0d1117]» → «focus-within:border-[#0d1117]».
 *   Аргумент значения — часть после головы самого значения: bg-[#fff] → [#fff],
 *   rounded-xl → xl, shadow-none → none;
 * - совпадений нет — токен проходит как есть (неизвестные классы не ломаются).
 * Совпадение ищется по самому длинному алиасу: panel-border сильнее panel.
 * После резолва все строки — ванильный Tailwind; никакого CSS шкурка не несёт.
 */
import type { SkSkinPatch } from './types'

/** Голова класса: цепочка вариантов (hover:, focus-visible:) и имя утилиты. */
const HEAD_RE = /^([A-Za-z][A-Za-z0-9-]*:)*[A-Za-z][A-Za-z0-9-]*$/

/** Аргумент литерального класса: bg-[#fff] → [#fff], rounded-xl → xl, shadow-none → none. */
function classArg(cls: string): string {
  const bracket = cls.indexOf('[')
  if (bracket > -1) return cls.slice(bracket)
  const dash = cls.indexOf('-')
  return dash > -1 ? cls.slice(dash + 1) : cls
}

function resolveString(str: string, aliases: string[], defaults: Record<string, string | undefined>): string {
  return str.split(' ').map((token) => {
    if (!token) return token
    for (const alias of aliases) {
      if (token === alias) return defaults[alias]
      const tail = `-${alias}`
      if (token.endsWith(tail)) {
        const value = defaults[alias]
        if (value === undefined) continue
        const head = token.slice(0, token.length - tail.length)
        if (!HEAD_RE.test(head)) continue
        const args = value.split(' ').map((cls) => `${head}-${classArg(cls)}`)
        return args.join(' ')
      }
    }
    return token
  }).join(' ')
}

/** Глубокая подстановка алиасов: строки заменяются, объекты проходятся.
 *  Карта может быть расширенной (производные роли, legacy-алиасы) —
 *  отсутствующие значения пропускают токен как есть. */
export function resolveSkin<S>(skin: S, defaults: Record<string, string | undefined>): S {
  const aliases = Object.keys(defaults).sort((a, b) => b.length - a.length)
  const walk = (node: unknown): unknown => {
    if (typeof node === 'string') return resolveString(node, aliases, defaults)
    if (Array.isArray(node)) return node.map(walk)
    if (node && typeof node === 'object') {
      return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, walk(v)]))
    }
    return node
  }
  return walk(skin) as S
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function deepMerge(base: unknown, patch: unknown): unknown {
  if (patch === undefined) return base
  if (isPlainObject(base) && isPlainObject(patch)) {
    const out: Record<string, unknown> = { ...base }
    for (const [key, value] of Object.entries(patch)) {
      out[key] = key in base ? deepMerge(base[key], value) : value
    }
    return out
  }
  return patch
}

/**
 * Патч поверх шкурки: defaults смешиваются по алиасам, components — глубоко
 * по секциям. Патч выше дефолта, значения патча побеждают; недостающее
 * добирается из базы. Полная замена — патч с полными разделами.
 */
export function patchSkin<P extends { defaults?: Record<string, string>; components?: unknown }>(
  base: P,
  patch: SkSkinPatch | undefined,
): P {
  if (!patch) return base
  return {
    ...base,
    defaults: { ...base.defaults, ...patch.defaults },
    components: deepMerge(base.components, patch.components),
  } as P
}
