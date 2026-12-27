/**
 * Порядок слоёв (ревью 0.9.11): панели выпадающих полей (Select, Autocomplete,
 * SuggestInput, DatePicker, TimePicker) должны быть выше диалога — иначе
 * открытое поле в форме внутри SkDialog уводит панель под слой 8000, и
 * выбрать значение нельзя. Уровень 9985 — как у Popover/DropdownMenu/ContextMenu,
 * тосты (9990) поверх панелей. Роль surface-overlay — фон этих панелей —
 * сплошная: полупрозрачный фон просвечивал текстом под календарём.
 * Чистая проверка строк шкурки, без рендера.
 */
import { describe, expect, it } from 'vitest'
import { defaultSkin } from '../src/skin/defaultSkin'
import { skSkins } from '../src/skins/themes'

/** Числовой слой из классовой строки: z-[9985] → 9985, без слоя — 0 */
const zOf = (cls: string | undefined): number => {
  const match = /z-\[(\d+)\]/.exec(cls ?? '')
  return match ? Number(match[1]) : 0
}

describe('слои: панели полей выше диалога', () => {
  const popups = ['select', 'autocomplete', 'suggestInput', 'datePicker', 'timePicker'] as const
  const modals = ['dialog', 'confirmDialog', 'commandPalette'] as const

  it('панели полей на слое 9985 — как Popover, DropdownMenu и ContextMenu', () => {
    for (const key of popups) {
      expect(zOf(defaultSkin.components[key].panel), `слой панели ${key}`).toBe(9985)
    }
    expect(zOf(defaultSkin.components.popover.panel)).toBe(9985)
    expect(zOf(defaultSkin.components.dropdownMenu.panel)).toBe(9985)
    expect(zOf(defaultSkin.components.contextMenu.panel)).toBe(9985)
  })

  it('модальные слои (8000) ниже панелей полей', () => {
    for (const key of modals) {
      expect(zOf(defaultSkin.components[key].panelWrapper), `слой ${key}`).toBe(8000)
    }
  })

  it('тосты (9990) поверх панелей полей', () => {
    expect(zOf(defaultSkin.components.toaster.root.base)).toBeGreaterThan(9985)
  })

  it('фон панелей surface-overlay — сплошной цвет, без дробной альфы, у дефолта и всех тем', () => {
    const overlays = [
      ['default', defaultSkin.defaults['surface-overlay'] ?? ''],
      ...Object.entries(skSkins).map(([slug, patch]) => [slug, patch.defaults?.['surface-overlay'] ?? ''] as const),
    ] as const
    for (const [slug, value] of overlays) {
      // «/1» — легальная запись непрозрачного цвета; ловим дробную альфу (/0.95)
      expect(value, `фон оверлея «${slug}» не должен быть полупрозрачным`).not.toMatch(/\/\d*\.\d+/)
    }
  })
})
