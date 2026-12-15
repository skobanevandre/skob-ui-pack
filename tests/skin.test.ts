import { describe, expect, it } from 'vitest'
import { defaultSkin } from '../src/skin/defaultSkin'
import { deriveSkinRoles, expandSkinDefaults } from '../src/skin/deriveRoles'
import { remapLegacyPatch, usedLegacyTokens } from '../src/skin/legacyAliases'
import { patchSkin, resolveSkin } from '../src/skin/resolveSkin'
import { skSkinComponents, skSkinRoles } from '../src/skin/types'
import { validateSkin, validateSkinComponents } from '../src/skin/validateSkin'
import { skSkins } from '../src/skins/themes'
import { skTwMerge } from '../src/runtime/utils/skTwMerge'

/**
 * Имена, оставшиеся в строке после резолва, — признак недорезолвленной строки.
 * Проверяем по расширенной карте (слоты + производные + legacy) — именно так
 * резолвит модуль и useSkSkin.
 */
const EXPANDED = expandSkinDefaults(defaultSkin.defaults)
const KNOWN_NAMES = Object.keys(EXPANDED)

function unresolvedTokens(str: string): string[] {
  return str.split(' ').filter((token) =>
    KNOWN_NAMES.some((alias) => token === alias || token.endsWith(`-${alias}`)),
  )
}

/** Все строки дерева (включая вложенные объекты). */
function collectStrings(node: unknown, out: string[] = []): string[] {
  if (typeof node === 'string') out.push(node)
  else if (Array.isArray(node)) node.forEach((v) => collectStrings(v, out))
  else if (node && typeof node === 'object') Object.values(node).forEach((v) => collectStrings(v, out))
  return out
}

describe('defaultSkin', () => {
  it('defaults — ровно 37 слотов-ролей, литеральные классы, компоненты перечислены полностью', () => {
    expect([...Object.keys(defaultSkin.defaults)].sort()).toEqual([...skSkinRoles].sort())
    expect(Object.keys(defaultSkin.defaults)).toHaveLength(37)
    for (const [role, value] of Object.entries(defaultSkin.defaults)) {
      expect(value, role).toMatch(/^[\w[\]#(),.:/_&\s-]+$/)
      expect(value, role).not.toContain('var(--')
    }
    expect(Object.keys(defaultSkin.components).sort()).toEqual([...skSkinComponents].sort())
  })

  it('валидатор: дефолтная шкурка и все темы полны (NOT NULL) и без ошибок', () => {
    expect(validateSkin(defaultSkin, { requireAll: true }).errors).toEqual([])
    for (const [slug, patch] of Object.entries(skSkins)) {
      const merged = patchSkin(defaultSkin, patch)
      expect(validateSkin(merged, { requireAll: true }).errors, slug).toEqual([])
    }
  })

  it('после резолва в строках шкурки не остаётся ролей/алиасов — ванильный Tailwind', () => {
    const resolved = resolveSkin(defaultSkin, EXPANDED)
    const strings = collectStrings(resolved.components)
    expect(strings.length).toBeGreaterThan(300)
    for (const str of strings) {
      expect(unresolvedTokens(str), str).toEqual([])
    }
  })

  it('вариант без утилиты над радиусом — литерал: skipLink-фокус даёт rounded-[10px]', () => {
    const resolved = resolveSkin(defaultSkin, EXPANDED) as typeof defaultSkin
    expect(resolved.components.skipLink.root).toContain('focus:rounded-[10px]')
    expect(resolved.components.skipLink.root).not.toContain('-round')
    expect(resolved.components.skipLink.root).not.toContain('focus:rounded-[]')
  })

  it('роли подставляются с любой головой: bg-surface-sunken, text-primary, focus-within:border-accent', () => {
    const resolved = resolveSkin(defaultSkin, EXPANDED) as typeof defaultSkin
    expect(resolved.components.input.field.base).toContain('bg-[rgb(22_26_32/0.55)]')
    expect(resolved.components.input.label).toContain('text-[#e5e7eb]')
    expect(resolved.components.input.field.normal).toContain('focus-within:border-[#b0b8c4]')
    expect(resolved.components.checkbox.box.base).toContain('rounded-[5px]')
    expect(resolved.components.card.root).toContain('shadow-[0_8px_30px_rgb(0_0_0/0.35)]')
  })

  it('размеры текста — слоты: caption/body/title резолвятся в text-xs/sm/base', () => {
    const resolved = resolveSkin(defaultSkin, EXPANDED) as typeof defaultSkin
    expect(resolved.components.label.root).toContain('text-xs')
    expect(resolved.components.input.input).toContain('text-sm')
    expect(resolved.components.card.headerTitle).toContain('text-base')
    expect(EXPANDED['text-size-caption']).toBe('text-xs')
    expect(EXPANDED['text-size-body']).toBe('text-sm')
    expect(EXPANDED['text-size-title']).toBe('text-base')
  })
})

describe('биндинги вариантов (п.5 контракта ролей)', () => {
  const resolved = resolveSkin(defaultSkin, EXPANDED) as typeof defaultSkin
  const button = defaultSkin.components.button as typeof defaultSkin.components.button

  it('button-primary (severity default, filled): accent-gradient + on-accent + radius-pill', () => {
    expect(button.severities.default.filled.bg).toBe('accent-gradient')
    expect(button.severities.default.filled.text).toBe('text-on-accent')
    expect(button.geometry.default).toContain('radius-pill')
    expect(resolved.components.button.severities.default.filled.bg).toBe('bg-[linear-gradient(135deg,#b0b8c4,#9ca3af)]')
  })

  it('button-secondary: прозрачный фон, border-subtle, text-secondary, hover-overlay', () => {
    // Отступление от буквы п.5 осознанное: сохранены текущие значения
    // (secondary-текст серый, рамка та же, что у card — border-subtle).
    expect(button.severities.secondary.filled.bg).toBe('')
    expect(button.severities.secondary.filled.border).toBe('border-subtle')
    expect(button.severities.secondary.filled.text).toBe('text-secondary')
    expect(button.severities.secondary.filled.hoverBg).toBe('hover:bg-hover-overlay')
  })

  it('button-danger (severity error): danger + on-danger; warn -> warning', () => {
    // Проп severity не переименовывался (API): error/warn — имена вариантов,
    // danger/warning — роли, в которые они красятся.
    expect(button.severities.error.filled.bg).toBe('bg-danger')
    expect(button.severities.error.filled.text).toBe('text-on-danger')
    expect(button.severities.warn.filled.bg).toBe('bg-warning')
    expect(button.severities.warn.filled.text).toBe('text-on-warning')
    expect(button.severities.error.text.hoverBg).toBe('hover:bg-danger-subtle')
  })

  it('badge-info: info-subtle + text-info (новая severity info)', () => {
    const badge = defaultSkin.components.badge as typeof defaultSkin.components.badge
    expect(badge.severities.info.filled.bg).toBe('info-subtle')
    expect(badge.severities.info.filled.text).toBe('text-info')
  })

  it('card: surface-raised + border-subtle + shadow-1 + radius-l', () => {
    const root = defaultSkin.components.card.root
    expect(root).toContain('surface-raised')
    expect(root).toContain('border-subtle')
    expect(root).toContain('shadow-1')
    expect(root).toContain('radius-l')
  })

  it('toaster: info-иконка — роль info (значение = серебро акцента)', () => {
    const toaster = defaultSkin.components.toaster as typeof defaultSkin.components.toaster
    expect(toaster.severities.info).toBe('text-info')
    expect(resolved.components.toaster.severities.info).toBe('text-[#b0b8c4]')
  })

  it('фокус-обводка живёт в шкурке: цвет — focus-ring, толщина/offset — классы компонентов', () => {
    expect(defaultSkin.defaults['focus-ring']).toMatch(/^ring-\[/)
    expect(button.base).toContain('focus-visible:outline-[2px]')
    expect(button.base).toContain('focus-visible:outline-focus-ring')
  })
})

describe('resolveSkin: правила подстановки', () => {
  const defaults = {
    panel: 'bg-[#0d1117]',
    'wash-strong': 'bg-[rgb(1_2_3/0.14)]',
    'control-round': 'rounded-xl',
    'pill-round': 'rounded-[9999px]',
    none: 'shadow-none',
  }

  it('канонический пример: focus-within:border-panel -> focus-within:border-[#0d1117]', () => {
    expect(resolveSkin({ a: 'focus-within:border-panel' }, defaults).a)
      .toBe('focus-within:border-[#0d1117]')
  })

  it('босой алиас заменяется значением целиком; радиус — завершённым классом', () => {
    expect(resolveSkin({ a: 'control-round' }, defaults).a).toBe('rounded-xl')
    expect(resolveSkin({ a: 'border pill-round' }, defaults).a).toBe('border rounded-[9999px]')
  })

  it('самый длинный алиас побеждает: wash-strong, не wash', () => {
    expect(resolveSkin({ a: 'hover:bg-wash-strong' }, defaults).a).toBe('hover:bg-[rgb(1_2_3/0.14)]')
  })

  it('неизвестные классы проходят как есть', () => {
    const str = 'flex items-center bg-red-500 hover:bg-blue-600 rounded-full'
    expect(resolveSkin({ a: str }, defaults).a).toBe(str)
  })

  it('несколько классов в значении: босой алиас разворачивается целиком', () => {
    expect(resolveSkin({ a: 'control-round' }, { 'control-round': 'rounded-lg shadow-md' }).a)
      .toBe('rounded-lg shadow-md')
  })

  it('голова-вариант с утилитой: focus:shadow-panel-shadow -> focus:shadow-[…]', () => {
    expect(resolveSkin({ a: 'focus:shadow-panel-shadow' }, {
      'panel-shadow': 'shadow-[0_8px_30px_rgb(0_0_0/0.35)]',
    }).a).toBe('focus:shadow-[0_8px_30px_rgb(0_0_0/0.35)]')
  })
})

describe('patchSkin', () => {
  it('дельта по ролям: перекрывается значение, остальное добирается из дефолта', () => {
    const patched = patchSkin(defaultSkin, { defaults: { 'surface-sunken': 'bg-[#000000]' } })
    expect(patched.defaults['surface-sunken']).toBe('bg-[#000000]')
    expect(patched.defaults.accent).toBe(defaultSkin.defaults.accent)
  })

  it('дельта по секциям: строка патча дополняет базу, конфликт решает tailwind-merge', () => {
    const patched = patchSkin(defaultSkin, { components: { card: { root: 'rounded-none' } } })
    const merged = (patched.components as Record<string, Record<string, string>>).card!
    expect(merged.root).toContain('rounded-none')
    expect(merged.root).toContain('shadow-1') // неконфликтующие классы базы дописаны
    expect(merged.body).toBe(defaultSkin.components.card.body) // соседняя секция не задета
    // после резолва конфликт радиусов решён в пользу патча
    const resolved = resolveSkin(patched, expandSkinDefaults(patched.defaults)) as typeof defaultSkin
    expect(resolved.components.card.root).toContain('rounded-none')
    expect(resolved.components.card.root).not.toContain('rounded-[14px]')
    expect(resolved.components.card.root).toContain('p-6')
  })

  it('резолв после патча: новая роль подставляется в строки шкурки', () => {
    const patched = patchSkin(defaultSkin, { defaults: { 'surface-sunken': 'bg-[#123456]' } })
    const resolved = resolveSkin(patched, expandSkinDefaults(patched.defaults)) as typeof defaultSkin
    expect(resolved.components.input.field.base).toContain('bg-[#123456]')
  })

  it('undefined-патч — база без изменений', () => {
    expect(patchSkin(defaultSkin, undefined)).toEqual(defaultSkin)
  })

  it('legacy-ключ патча ремэпится на роль-преемника', () => {
    const remapped = remapLegacyPatch({ defaults: { silver: 'bg-[#ff0000]', 'нет-такого': 'x' } })
    expect(remapped.defaults).toEqual({ accent: 'bg-[#ff0000]', 'нет-такого': 'x' })
    expect(remapped.remapped).toEqual(['silver -> accent'])
    const patched = patchSkin(defaultSkin, { defaults: remapped.defaults })
    expect(patched.defaults.accent).toBe('bg-[#ff0000]')
  })
})

describe('каскад: патч дополняет строку шкурки, конфликты решает tailwind-merge', () => {
  // Мини-шкура по сценарию владельца: база с зелёной обводкой через роль,
  // патч несёт толщину 3px и красный цвет, pt-слой проверяется в passThrough.
  const miniBase = {
    defaults: { 'focus-ring': 'outline-green-500' },
    components: {
      button: {
        base: 'inline-flex px-5 uppercase focus-visible:outline-[2px] focus-visible:outline-focus-ring',
      },
    },
  }

  it('сценарий владельца, слои 1+2: толщина патча дополнила базу, база цела', () => {
    const patched = patchSkin(miniBase as never, {
      components: { button: { base: 'focus-visible:outline-[3px]' } },
    })
    const resolved = resolveSkin(patched, patched.defaults as Record<string, string>) as typeof miniBase
    const base = (resolved.components as { button: { base: string } }).button.base
    expect(base).toContain('focus-visible:outline-[3px]') // толщина патча
    expect(base).toContain('focus-visible:outline-green-500') // цвет дефолта ещё на месте
    expect(base).not.toContain('focus-visible:outline-[2px]') // дефолтная толщина снята как конфликт
    expect(base).toContain('inline-flex') // неконфликтующие классы базы целы
    expect(base).toContain('px-5')
  })

  it('цвет в патче перебивает цвет дефолта после подстановки ролей (при одном варианте)', () => {
    const patched = patchSkin(miniBase as never, {
      components: { button: { base: 'focus-visible:outline-red-500' } },
    })
    const resolved = resolveSkin(patched, patched.defaults as Record<string, string>) as typeof miniBase
    const base = (resolved.components as { button: { base: string } }).button.base
    expect(base).toContain('focus-visible:outline-red-500')
    expect(base).not.toContain('outline-green-500')
    expect(base).toContain('inline-flex')
  })

  it('патч с токеном роли: focus-visible:outline-danger поверх focus-visible:outline-focus-ring оставляет цвет danger', () => {
    const patched = patchSkin(defaultSkin, {
      components: { button: { base: 'focus-visible:outline-danger' } },
    })
    const resolved = resolveSkin(patched, expandSkinDefaults(patched.defaults)) as typeof defaultSkin
    // токен резолвится в литерал роли danger (bg-[#f87171] → outline-[#f87171])
    expect(resolved.components.button.base).toContain('focus-visible:outline-[#f87171]')
    expect(resolved.components.button.base).not.toContain('focus-visible:outline-[#b0b8c4]')
    expect(resolved.components.button.base).toContain('focus-visible:outline-[2px]') // толщина не конфликт
  })
})

describe('skTwMerge: переопределение конфликта font-size → leading', () => {
  it('leading-none при text-[11px] сохраняется: arbitrary text задаёт только font-size, .leading-* в CSS позже', () => {
    expect(skTwMerge('leading-none text-[11px]')).toBe('leading-none text-[11px]')
  })

  it('конфликты внутри одной группы работают как раньше: text-sm → text-lg, leading-none → leading-6', () => {
    expect(skTwMerge('text-sm text-lg')).toBe('text-lg')
    expect(skTwMerge('leading-none leading-6')).toBe('leading-6')
  })

  it('после резолва в button.base остаётся leading-none (высота строки кнопки не теряется)', () => {
    const resolved = resolveSkin(defaultSkin, expandSkinDefaults(defaultSkin.defaults)) as typeof defaultSkin
    expect(resolved.components.button.base).toContain('leading-none')
    expect(resolved.components.button.base).toContain('text-[11px]')
  })
})

describe('skSkins: семь готовых шкурок', () => {
  it('каждая шкурка — полный набор слотов и резолвится без остатка', () => {
    expect(Object.keys(skSkins)).toHaveLength(7) // default — сама база, не в реестре
    for (const [slug, patch] of Object.entries(skSkins)) {
      expect(Object.keys(patch.defaults ?? {}).sort(), slug).toEqual([...skSkinRoles].sort())
      const merged = patchSkin(defaultSkin, patch)
      const resolved = resolveSkin(merged, expandSkinDefaults(merged.defaults))
      for (const str of collectStrings((resolved as typeof defaultSkin).components)) {
        expect(unresolvedTokens(str), `${slug}: ${str}`).toEqual([])
      }
    }
  })

  it('midnight: крупнее радиусы и синее серебро; carbon: без теней', () => {
    const midnightMerged = patchSkin(defaultSkin, skSkins.midnight!)
    const midnight = resolveSkin(midnightMerged, expandSkinDefaults(midnightMerged.defaults)) as typeof defaultSkin
    expect(midnight.components.input.field.base).toContain('rounded-[14px]')
    expect(midnight.components.input.field.base).toContain('bg-[rgb(13_18_34/0.5)]')

    const carbonMerged = patchSkin(defaultSkin, skSkins.carbon!)
    const carbon = resolveSkin(carbonMerged, expandSkinDefaults(carbonMerged.defaults)) as typeof defaultSkin
    expect(carbon.components.card.root).toContain('shadow-none')
    expect(carbon.defaults['shadow-1']).toBe('shadow-none')
    expect(carbon.defaults['shadow-2']).toBe('shadow-none')
  })

  it('light-семейство: тёмный текст на светлых панелях, градиент кнопки пересчитан', () => {
    const paperMerged = patchSkin(defaultSkin, skSkins.paper!)
    const paper = resolveSkin(paperMerged, expandSkinDefaults(paperMerged.defaults)) as typeof defaultSkin
    expect(paper.components.input.label).toContain('text-[#26211a]')
    expect(paper.components.button.severities.default.filled.bg)
      .toBe('bg-[linear-gradient(135deg,#4e463b,#6f6557)]')
  })

  it('light не потерял радиусы: явные слоты совпадают с прежним фолбэком дефолта', () => {
    const light = patchSkin(defaultSkin, skSkins.light!)
    expect(light.defaults['radius-xs']).toBe(defaultSkin.defaults['radius-xs'])
    expect(light.defaults['radius-pill']).toBe(defaultSkin.defaults['radius-pill'])
  })
})

describe('deriveSkinRoles: производные роли', () => {
  it('on-* — text- от accent-contrast, для всех статусов', () => {
    const derived = deriveSkinRoles({ 'accent-contrast': 'bg-[#0f1115]' })
    expect(derived).toEqual({
      'on-accent': 'text-[#0f1115]',
      'on-success': 'text-[#0f1115]',
      'on-warning': 'text-[#0f1115]',
      'on-danger': 'text-[#0f1115]',
      'on-info': 'text-[#0f1115]',
    })
  })

  it('*-subtle — цвет статуса с прозрачностью 0.08', () => {
    const derived = deriveSkinRoles({ success: 'bg-[#4ade80]', warning: 'bg-[rgb(251_191_36)]', danger: 'bg-[linear-gradient(135deg,#f00,#900)]' })
    expect(derived['success-subtle']).toBe('bg-[rgba(74,222,128,0.08)]')
    expect(derived['warning-subtle']).toBe('bg-[rgba(251,191,36,0.08)]')
    expect(derived['danger-subtle']).toBeUndefined() // градиент не разбирается
  })
})

describe('validateSkin', () => {
  it('полная шкурка проходит без замечаний', () => {
    const v = validateSkin(defaultSkin, { requireAll: true })
    expect(v.errors).toEqual([])
    expect(v.warnings).toEqual([])
  })

  it('неизвестный ключ — ошибка в обоих режимах', () => {
    const v = validateSkin({ defaults: { silver: 'bg-[#f00]' } }, { allowLegacy: false })
    expect(v.errors.join(' ')).toContain('silver')
    expect(v.errors.join(' ')).toContain('accent')
  })

  it('NOT NULL: отсутствующий слот — ошибка при requireAll', () => {
    const v = validateSkin({ defaults: { accent: 'bg-[#fff]' } }, { requireAll: true })
    expect(v.errors.filter((e) => e.includes('surface-base'))).toHaveLength(1)
    const v2 = validateSkin({ defaults: { accent: 'bg-[#fff]' } }, {})
    expect(v2.errors).toEqual([])
  })

  it('transition в значении — поведение, ошибка', () => {
    const v = validateSkin({ defaults: { accent: 'bg-[#fff] transition-colors duration-200' } })
    expect(v.errors).toHaveLength(2)
    expect(v.errors.join(' ')).toContain('поведение')
  })

  it('утилита вне белого списка и голое arbitrary — ошибки', () => {
    const v = validateSkin({ defaults: { accent: 'w-10 [scrollbar-width:none]' } })
    expect(v.errors).toHaveLength(2)
  })

  it('ring- в теме — только ring-[…] (контракт голов)', () => {
    const bad = validateSkin({ defaults: { 'focus-ring': 'ring-2' } })
    expect(bad.errors.join(' ')).toContain('ring-[')
    const good = validateSkin({ defaults: { 'focus-ring': 'ring-[#b0b8c4]' } })
    expect(good.errors).toEqual([])
  })

  it('legacy-ключ: allowLegacy — предупреждение, без — ошибка', () => {
    const patched = { defaults: { wash: 'bg-[rgb(9_9_9/0.5)]' } }
    const soft = validateSkin(patched, { allowLegacy: true })
    expect(soft.errors).toEqual([])
    expect(soft.warnings.join(' ')).toContain('hover-overlay')
    expect(soft.warnings.join(' ')).toContain('0.10')
    const hard = validateSkin(patched, {})
    expect(hard.errors.join(' ')).toContain('hover-overlay')
  })
})

describe('validateSkinComponents: формы патча components', () => {
  it('корректный патч (строки на местах строк, секции на местах секций) — без ошибок', () => {
    expect(validateSkinComponents({
      input: { field: { normal: 'border-border-default focus-within:border-accent' } },
      card: { root: 'rounded-none' },
      button: { severities: { default: { filled: { bg: 'accent-gradient' } } } },
    })).toEqual([])
  })

  it('строка вместо секции-состояния — ошибка с путём и известными состояниями (ловушка из живого прогона)', () => {
    const errs = validateSkinComponents({ input: { field: 'border-x' } })
    expect(errs).toHaveLength(1)
    expect(errs[0]).toContain('components.input.field')
    expect(errs[0]).toContain('base, normal, error, disabled')
  })

  it('форма pt инстанса { class, style } в шкурке — ошибка (ловушка из живого прогона)', () => {
    const errs = validateSkinComponents({ input: { field: { class: 'border-x' } } })
    expect(errs.join(' ')).toContain('pt инстанса')
    // та же форма на месте секции без состояний — тоже ошибка
    const errs2 = validateSkinComponents({ card: { root: { class: 'x' } } })
    expect(errs2.join(' ')).toContain('pt инстанса')
  })

  it('опечатка в ключе секции — ошибка, а не молчаливый noop (ловушка из живого прогона)', () => {
    const errs = validateSkinComponents({ input: { filed: 'border-x' } })
    expect(errs).toHaveLength(1)
    expect(errs[0]).toContain('components.input.filed')
    expect(errs[0]).toContain('root, wrapper, field') // подсказка со списком известных ключей
    // и на уровне состояний секции
    const errs2 = validateSkinComponents({ input: { field: { normaly: 'border-x' } } })
    expect(errs2.join(' ')).toContain('components.input.field.normaly')
    expect(errs2.join(' ')).toContain('base, normal')
  })

  it('неизвестный компонент — ошибка со списком известных', () => {
    const errs = validateSkinComponents({ inputy: { root: 'x' } })
    expect(errs).toHaveLength(1)
    expect(errs[0]).toContain('неизвестный компонент')
    expect(errs[0]).toContain('button')
  })

  it('объект вместо строки (секция без состояний) и не-строки в листе — ошибки', () => {
    const errs = validateSkinComponents({ card: { root: { normal: 'x' } }, label: { root: 42 } })
    expect(errs).toHaveLength(2)
    expect(errs[0]).toContain('components.card.root')
    expect(errs[1]).toContain('number')
  })

  it('undefined-значение — noop (deepMerge так же трактует), не ошибка', () => {
    expect(validateSkinComponents({ input: { field: { normal: undefined } } })).toEqual([])
  })

  it('глубокий путь в сообщении: severities.default.filled', () => {
    const errs = validateSkinComponents({ button: { severities: { default: { filledy: { bg: 'x' } } } } })
    expect(errs.join(' ')).toContain('components.button.severities.default.filledy')
  })
})

describe('usedLegacyTokens', () => {
  it('находит старые имена в сырых строках, новые не считает', () => {
    const found = usedLegacyTokens([
      'bg-panel hover:text-ivory focus:rounded-[10px] scrollbar-none',
      'bg-surface-sunken text-primary',
    ])
    expect(found).toEqual(['ivory', 'panel', 'scrollbar-none'])
  })
})
