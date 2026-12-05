import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Реестр — модульное состояние (custom живёт между вызовами
 * registerSkIcons), поэтому каждый тест получает свежий модуль:
 * vi.resetModules + динамический импорт.
 */
const load = () => import('../src/runtime/utils/skIcons')

beforeEach(() => {
  vi.resetModules()
})

describe('getSkIconDef', () => {
  it('встроенный реестр отдаётся по имени', async () => {
    const { getSkIconDef } = await load()
    expect(getSkIconDef('check')).toEqual(['M20 6 9 21l-5-5'])
  })

  it('неизвестное имя — undefined', async () => {
    const { getSkIconDef } = await load()
    expect(getSkIconDef('nope')).toBeUndefined()
  })
})

describe('registerSkIcons', () => {
  it('добавляет новую иконку — имя становится известно', async () => {
    const { registerSkIcons, getSkIconDef, skIconNames } = await load()
    registerSkIcons({ sparkle: ['M12 3 21 12 12 21 3 12Z'] })
    expect(getSkIconDef('sparkle')).toEqual(['M12 3 21 12 12 21 3 12Z'])
    expect(skIconNames()).toContain('sparkle')
  })

  it('зарегистрированное имя замещает встроенное', async () => {
    const { registerSkIcons, getSkIconDef } = await load()
    registerSkIcons({ check: ['M1 1h22v22H1Z'] })
    expect(getSkIconDef('check')).toEqual(['M1 1h22v22H1Z'])
  })

  it('повторная регистрация того же имени затирает предыдущую', async () => {
    const { registerSkIcons, getSkIconDef } = await load()
    registerSkIcons({ sparkle: ['M1 1h2v2H1Z'] })
    registerSkIcons({ sparkle: ['M3 3h2v2H3Z'] })
    expect(getSkIconDef('sparkle')).toEqual(['M3 3h2v2H3Z'])
  })
})

describe('registerSkIcons со строкой svg', () => {
  it('снимает наружный тег: viewBox и внутренняя разметка', async () => {
    const { registerSkIcons, getSkIconDef } = await load()
    registerSkIcons({ logo: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" fill="currentColor"/></svg>' })
    expect(getSkIconDef('logo')).toEqual({
      viewBox: '0 0 20 20',
      body: '<circle cx="10" cy="10" r="8" fill="currentColor"/>',
    })
  })

  it('без viewBox берёт сетку 24×24', async () => {
    const { registerSkIcons, getSkIconDef } = await load()
    registerSkIcons({ logo: '<svg><path d="M1 1"/></svg>' })
    expect(getSkIconDef('logo')).toEqual({ viewBox: '0 0 24 24', body: '<path d="M1 1"/>' })
  })

  it('svg из нескольких строк: переводы строк и отступы сохраняются', async () => {
    const { registerSkIcons, getSkIconDef } = await load()
    registerSkIcons({ logo: '<svg viewBox="0 0 8 8">\n  <rect x="1" y="1" width="6" height="6"/>\n</svg>' })
    expect(getSkIconDef('logo')).toEqual({
      viewBox: '0 0 8 8',
      body: '<rect x="1" y="1" width="6" height="6"/>',
    })
  })
})

describe('skIconNames', () => {
  it('встроенные плюс зарегистрированные, без повторов', async () => {
    const { registerSkIcons, skIconNames } = await load()
    registerSkIcons({ check: ['M1 1h2v2H1Z'], sparkle: ['M2 2h2v2H2Z'] })
    const names = skIconNames()
    expect(names.filter((name) => name === 'check')).toHaveLength(1)
    expect(names).toContain('sparkle')
  })
})
