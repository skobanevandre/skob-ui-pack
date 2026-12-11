import { describe, expect, it } from 'vitest'
import { fileURLToPath } from 'node:url'
import { loadSkinFile } from '../src/skin/loader'

const stubs = fileURLToPath(new URL('./stubs', import.meta.url))

describe('loadSkinFile', () => {
  it('export default объекта шкурки грузится через jiti', async () => {
    const { patch } = await loadSkinFile('./skob-skin.fixture.ts', stubs)
    expect(patch.defaults?.['surface-sunken']).toBe('bg-[#101010]')
    expect(patch.components?.button).toEqual({ base: 'rounded-none px-2' })
    expect(patch.components?.card).toEqual({ root: 'border-2 shadow-none' })
  })

  it('legacy-ключ патча — не ошибка, а deprecation-warning с подсказкой роли (ремэп делает модуль)', async () => {
    const { patch, warnings } = await loadSkinFile('./skob-skin-legacy.fixture.ts', stubs)
    expect(patch.defaults?.silver).toBe('bg-[#ff0000]')
    expect(warnings.join(' ')).toContain('silver')
    expect(warnings.join(' ')).toContain('accent')
    expect(warnings.join(' ')).toContain('0.10')
  })

  it('не-строки в defaults и неизвестные компоненты — понятная ошибка', async () => {
    await expect(loadSkinFile('./skob-skin-bad.fixture.ts', stubs)).rejects.toThrow(
      /panel|buttony|extra/,
    )
  })

  it('неверные формы components (строка вместо секции, форма pt, опечатка ключа) — ошибка по каждой', async () => {
    await expect(loadSkinFile('./skob-skin-bad-forms.fixture.ts', stubs)).rejects.toThrow(
      /components\.input\.field — ожидался объект секции/,
    )
    await expect(loadSkinFile('./skob-skin-bad-forms.fixture.ts', stubs)).rejects.toThrow(
      /components\.card\.root — форма \{ class, style \}/,
    )
    await expect(loadSkinFile('./skob-skin-bad-forms.fixture.ts', stubs)).rejects.toThrow(
      /components\.input\.filed — неизвестный ключ/,
    )
  })

  it('несуществующий файл — ошибка', async () => {
    await expect(loadSkinFile('./skob-skin-nope.fixture.ts', stubs)).rejects.toThrow()
  })
})
