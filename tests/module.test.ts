import { describe, expect, it, vi, afterEach } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, dirname } from 'node:path'
// module.ts при импорте исполняет defineNuxtModule — vi.mock ниже даёт
// заглушку; vitest поднимает мок выше импортов, поэтому порядок текстом
// не влияет на поведение
import { createTw4InjectPlugin, skinsDtsTemplate } from '../src/module'

const { warn } = vi.hoisted(() => ({ warn: vi.fn() }))

// module.ts при импорте исполняет defineNuxtModule — даём заглушку
vi.mock('@nuxt/kit', () => ({
  logger: { warn, info: vi.fn() },
  defineNuxtModule: (m: unknown) => m,
  createResolver: vi.fn(),
  addComponent: vi.fn(),
  addImportsDir: vi.fn(),
  addTemplate: vi.fn(),
}))

const runtimeDir = '/tmp/skob-fixture/node_modules/skob-ui/src/runtime'

const dirs: string[] = []
function writeCss(content: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'skob-tw4-'))
  dirs.push(dir)
  const file = join(dir, 'main.css')
  writeFileSync(file, content)
  return file
}

afterEach(() => {
  vi.clearAllMocks()
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

function expectedSource(cssFile: string): string {
  const rel = relative(dirname(cssFile), runtimeDir).replace(/\\/g, '/')
  return `@source "${rel.startsWith('.') ? rel : `./${rel}`}";`
}

describe('createTw4InjectPlugin (@source-инжекция)', () => {
  it('@source на runtime-каталог вколачивается после @import "tailwindcss"', async () => {
    const plugin = createTw4InjectPlugin(runtimeDir)
    const file = writeCss('@import "tailwindcss";\n\nbody { color: red }')
    const result = await plugin.load(file)
    expect(result).toContain(`@import "tailwindcss";\n${expectedSource(file)}`)
    expect(warn).not.toHaveBeenCalled()
  })

  it('повторная инжекция — тихий дубль-контроль: та же строка @source не дублируется', async () => {
    const plugin = createTw4InjectPlugin(runtimeDir)
    const probe = writeCss('@import "tailwindcss";\nbody {}')
    const file = writeCss(`@import "tailwindcss";\n${expectedSource(probe)}\nbody {}`)
    const result = await plugin.load(file)
    expect(result).toBeNull()
    expect(warn).not.toHaveBeenCalled()
  })

  it('G11: упоминание @source в комментарии не считается существующей инжекцией', async () => {
    const plugin = createTw4InjectPlugin(runtimeDir)
    const comment = `/* модуль сам добавит @source "${runtimeDir}" */`
    const file = writeCss(`${comment}\n@import "tailwindcss";\nbody {}`)
    const result = await plugin.load(file)
    // ровно одна инжекция: комментарий замаскирован и не учтён
    // (считаем вхождения вне восстановленного комментария)
    const withoutComment = result!.replace(comment, '')
    expect(withoutComment.match(/@source/g)).toHaveLength(1)
    // комментарий потребителя восстановлен без изменений
    expect(result).toContain(comment)
  })

  it('закомментированный @import "tailwindcss" — не точка инжекции', async () => {
    const plugin = createTw4InjectPlugin(runtimeDir)
    const file = writeCss('/*\n@import "tailwindcss";\n*/\nbody { color: red }')
    const result = await plugin.load(file)
    expect(result).toBeNull()
  })

  it('классы резолвнутой шкурки попадают в @source inline', async () => {
    const plugin = createTw4InjectPlugin(runtimeDir, ['rounded-[9999px]', 'text-[#e5e7eb]'])
    const file = writeCss('@import "tailwindcss";')
    const result = await plugin.load(file)
    expect(result).toContain('@source inline("rounded-[9999px] text-[#e5e7eb]");')
  })

  it('файл без @import "tailwindcss" — тихий пропуск', async () => {
    const plugin = createTw4InjectPlugin(runtimeDir)
    const file = writeCss('body { color: red }')
    const result = await plugin.load(file)
    expect(result).toBeNull()
    expect(warn).not.toHaveBeenCalled()
  })
})

describe('skinsDtsTemplate (типы к skins.mjs)', () => {
  it('файл — именно d.mts: для .mjs TS подхватывает только эту пару, сосед d.ts игнорирует', () => {
    expect(skinsDtsTemplate.filename).toBe('skob-ui/skins.d.mts')
  })

  it('индексная подпись Record<string, …> легализует строковый индекс, default остаётся известным', () => {
    expect(skinsDtsTemplate.contents).toContain(
      'Record<string, SkSkinKitComponents> & { default: SkSkinKitComponents }',
    )
  })

  it('тип раздела components — сабпас skob-ui/skin, не копия структуры', () => {
    expect(skinsDtsTemplate.contents).toContain("typeof import('skob-ui/skin')['defaultSkin']['components']")
  })
})
