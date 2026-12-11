import { describe, expect, it } from 'vitest'
import { fileURLToPath } from 'node:url'
import { loadSkinFile } from '../src/skin/loader'

const stubs = fileURLToPath(new URL('./stubs', import.meta.url))

describe('loadSkinFile', () => {
  it('export default объекта шкурки грузится через jiti', async () => {
    const skin = await loadSkinFile('./skob-skin.fixture.ts', stubs)
    expect(skin.defaults?.panel).toBe('bg-[#101010]')
    expect(skin.components?.button).toEqual({ root: 'rounded-none px-2' })
    expect(skin.components?.card).toEqual({ root: 'border-2 shadow-none' })
  })

  it('чужие ключи, не-строки в defaults и неизвестные компоненты — понятная ошибка', async () => {
    await expect(loadSkinFile('./skob-skin-bad.fixture.ts', stubs)).rejects.toThrow(
      /panel|buttony|extra/,
    )
  })

  it('несуществующий файл — ошибка', async () => {
    await expect(loadSkinFile('./skob-skin-nope.fixture.ts', stubs)).rejects.toThrow()
  })
})
