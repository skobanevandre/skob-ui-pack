import { describe, expect, it } from 'vitest'
import { defaultSkin } from '../src/skin/defaultSkin'
import { patchSkin, resolveSkin } from '../src/skin/resolveSkin'
import { skSkinComponents } from '../src/skin/types'
import { skSkins } from '../src/skins/themes'

/** Имена алиасов, оставшиеся в строке после резолва, — признак недоразолвленной строки. */
const ALIAS_NAMES = Object.keys(defaultSkin.defaults)

function unresolvedTokens(str: string): string[] {
  return str.split(' ').filter((token) =>
    ALIAS_NAMES.some((alias) => token === alias || token.endsWith(`-${alias}`)),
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
  it('defaults — непустые литеральные классы, компоненты перечислены полностью', () => {
    expect(Object.keys(defaultSkin.defaults).length).toBeGreaterThan(20)
    for (const [alias, value] of Object.entries(defaultSkin.defaults)) {
      expect(value, alias).toMatch(/^[\w[\]#(),.:/_&\s-]+$/)
      expect(value, alias).not.toContain('var(--')
    }
    expect(Object.keys(defaultSkin.components).sort()).toEqual([...skSkinComponents].sort())
  })

  it('после резолва в строках шкурки не остаётся алиасов — ванильный Tailwind', () => {
    const resolved = resolveSkin(defaultSkin, defaultSkin.defaults)
    const strings = collectStrings(resolved.components)
    expect(strings.length).toBeGreaterThan(300)
    for (const str of strings) {
      expect(unresolvedTokens(str), str).toEqual([])
    }
  })

  it('вариант без утилиты над радиусом — литерал: skipLink-фокус даёт rounded-[10px]', () => {
    const resolved = resolveSkin(defaultSkin, defaultSkin.defaults) as typeof defaultSkin
    expect(resolved.components.skipLink.root).toContain('focus:rounded-[10px]')
    expect(resolved.components.skipLink.root).not.toContain('-round')
    expect(resolved.components.skipLink.root).not.toContain('focus:rounded-[]')
  })

  it('алиас подставляется с любой головой: bg-panel, text-ivory, focus-within:border-silver', () => {
    const resolved = resolveSkin(defaultSkin, defaultSkin.defaults) as typeof defaultSkin
    expect(resolved.components.input.field.base).toContain('bg-[rgb(22_26_32/0.55)]')
    expect(resolved.components.input.label).toContain('text-[#e5e7eb]')
    expect(resolved.components.input.field.normal).toContain('focus-within:border-[#b0b8c4]')
    expect(resolved.components.checkbox.box.base).toContain('rounded-[5px]')
    expect(resolved.components.card.root).toContain('shadow-[0_8px_30px_rgb(0_0_0/0.35)]')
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
  it('дельта по алиасам: перекрывается значение, остальное добирается из дефолта', () => {
    const patched = patchSkin(defaultSkin, { defaults: { panel: 'bg-[#000000]' } })
    expect(patched.defaults.panel).toBe('bg-[#000000]')
    expect(patched.defaults.silver).toBe(defaultSkin.defaults.silver)
  })

  it('дельта по секциям: строка секции заменяется целиком, остальные остаются', () => {
    const patched = patchSkin(defaultSkin, { components: { card: { root: 'rounded-none' } } })
    expect((patched.components as Record<string, Record<string, string>>).card!.root).toBe('rounded-none')
    expect((patched.components as Record<string, Record<string, string>>).card!.body).toBe(defaultSkin.components.card.body)
  })

  it('резолв после патча: новый алиас подставляется в строки шкурки', () => {
    const patched = patchSkin(defaultSkin, {
      defaults: { panel: 'bg-[#123456]' },
    })
    const resolved = resolveSkin(patched, patched.defaults) as typeof defaultSkin
    expect(resolved.components.input.field.base).toContain('bg-[#123456]')
  })

  it('undefined-патч — база без изменений', () => {
    expect(patchSkin(defaultSkin, undefined)).toEqual(defaultSkin)
  })
})

describe('skSkins: восемь готовых шкурок', () => {
  it('каждая шкурка — полный набор алиасов и резолвится без остатка', () => {
    expect(Object.keys(skSkins)).toHaveLength(7) // default — сама база, не в реестре
    for (const [slug, patch] of Object.entries(skSkins)) {
      const merged = patchSkin(defaultSkin, patch)
      const resolved = resolveSkin(merged, merged.defaults)
      for (const str of collectStrings((resolved as typeof defaultSkin).components)) {
        expect(unresolvedTokens(str), `${slug}: ${str}`).toEqual([])
      }
    }
  })

  it('midnight: крупнее радиусы и синее серебро; carbon: без теней', () => {
    const midnightMerged = patchSkin(defaultSkin, skSkins.midnight!)
    const midnight = resolveSkin(midnightMerged, midnightMerged.defaults) as typeof defaultSkin
    expect(midnight.components.input.field.base).toContain('rounded-[14px]')
    expect(midnight.components.input.field.base).toContain('bg-[rgb(13_18_34/0.5)]')

    const carbonMerged = patchSkin(defaultSkin, skSkins.carbon!)
    const carbon = resolveSkin(carbonMerged, carbonMerged.defaults) as typeof defaultSkin
    expect(carbon.components.card.root).toContain('shadow-none')
    expect(carbon.defaults['panel-shadow']).toBe('shadow-none')
  })

  it('light-семейство: тёмный текст на светлых панелях, градиент кнопки пересчитан', () => {
    const paperMerged = patchSkin(defaultSkin, skSkins.paper!)
    const paper = resolveSkin(paperMerged, paperMerged.defaults) as typeof defaultSkin
    expect(paper.components.input.label).toContain('text-[#26211a]')
    expect(paper.components.button.severities.default.filled.bg)
      .toBe('bg-[linear-gradient(135deg,#4e463b,#6f6557)]')
  })
})
