import { describe, expect, it } from 'vitest'
import { fileURLToPath } from 'node:url'
import { loadThemeFile, mergeTheme } from '../src/theme/loader'

const stubs = fileURLToPath(new URL('./stubs', import.meta.url))

describe('loadThemeFile', () => {
  it('export default объекта темы грузится через jiti', async () => {
    const theme = await loadThemeFile('./skob-theme.fixture.ts', stubs)
    expect(theme.button?.root).toContain('rounded-none')
    expect(theme.card?.root).toContain('border-2')
  })

  it('файл без export default — понятная ошибка, а не пространство имён', async () => {
    await expect(loadThemeFile('./skob-theme-empty.fixture.ts', stubs)).rejects.toThrow(/export default/)
  })

  it('несуществующий файл — ошибка', async () => {
    await expect(loadThemeFile('./skob-theme-nope.fixture.ts', stubs)).rejects.toThrow()
  })
})

describe('mergeTheme', () => {
  it('инлайн поверх файла: совпадающий компонент берётся из nuxt.config', () => {
    const merged = mergeTheme(
      { button: { root: 'rounded-none' } },
      { button: { root: 'rounded-pill' }, card: { root: 'border-2' } },
    )
    expect(merged.button?.root).toBe('rounded-none')
    expect(merged.card?.root).toBe('border-2')
  })

  it('пустой инлайн — чистый файл', () => {
    const merged = mergeTheme({}, { button: { root: 'rounded-none' } })
    expect(merged).toEqual({ button: { root: 'rounded-none' } })
  })
})
