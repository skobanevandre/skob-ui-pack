import { describe, expect, it, vi, afterEach } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
// module.ts при импорте исполняет defineNuxtModule — vi.mock ниже даёт
// заглушку; vitest поднимает мок выше импортов, поэтому порядок текстом
// не влияет на поведение
import { createTw4InjectPlugin } from '../src/module'

const { warn } = vi.hoisted(() => ({ warn: vi.fn() }))

// module.ts при импорте исполняет defineNuxtModule — даём заглушку
vi.mock('@nuxt/kit', () => ({
  logger: { warn, info: vi.fn() },
  defineNuxtModule: (m: unknown) => m,
  createResolver: vi.fn(),
  addComponent: vi.fn(),
  addImportsDir: vi.fn(),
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

describe('createTw4InjectPlugin (TW4-инжекция)', () => {
  it('G11: упоминание импорта темы в комментарии не блокирует инжекцию', async () => {
    const plugin = createTw4InjectPlugin(runtimeDir, [])
    const comment = '/* тема приедет из модуля: он сам вколачивает @import "skob-ui/theme.css" */'
    const file = writeCss(`${comment}\n@import "tailwindcss";\n\nbody { color: red }`)
    const result = await plugin.load(file)
    // инжекция состоялась — сразу после живого @import "tailwindcss"
    expect(result).toContain('@import "tailwindcss";\n@import "skob-ui/theme.css";\n@source "')
    // комментарий потребителя восстановлен без изменений
    expect(result).toContain(comment)
    expect(warn).not.toHaveBeenCalled()
  })

  it('комментарий ПОСЛЕ импорта tailwindcss тоже не мешает и сохраняется', async () => {
    const plugin = createTw4InjectPlugin(runtimeDir, [])
    const comment = '/* @import "skob-ui/theme.css" добавится сборкой */'
    const file = writeCss(`@import "tailwindcss";\n${comment}\nbody {}`)
    const result = await plugin.load(file)
    expect(result).toContain('@import "tailwindcss";\n@import "skob-ui/theme.css";')
    expect(result).toContain(comment)
    expect(warn).not.toHaveBeenCalled()
  })

  it('настоящий импорт темы — пропуск с warning-ом, не молча', async () => {
    const plugin = createTw4InjectPlugin(runtimeDir, [])
    const file = writeCss('@import "tailwindcss";\n@import "skob-ui/theme.css";\nbody {}')
    const result = await plugin.load(file)
    expect(result).toBeNull()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('уже есть'))
    expect(warn).toHaveBeenCalledWith(expect.stringContaining(file))
  })

  it('импорт темы с одинарными кавычками — тоже дубль', async () => {
    const plugin = createTw4InjectPlugin(runtimeDir, [])
    const file = writeCss(`@import "tailwindcss";\n@import 'skob-ui/theme.css';`)
    const result = await plugin.load(file)
    expect(result).toBeNull()
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('закомментированный @import "tailwindcss" — не точка инжекции', async () => {
    const plugin = createTw4InjectPlugin(runtimeDir, [])
    const file = writeCss('/*\n@import "tailwindcss";\n*/\nbody { color: red }')
    const result = await plugin.load(file)
    expect(result).toBeNull()
    expect(warn).not.toHaveBeenCalled()
  })

  it('файл без @import "tailwindcss" — тихий пропуск', async () => {
    const plugin = createTw4InjectPlugin(runtimeDir, [])
    const file = writeCss('body { color: red }')
    const result = await plugin.load(file)
    expect(result).toBeNull()
    expect(warn).not.toHaveBeenCalled()
  })

  it('классы глобальной темы попадают в @source inline', async () => {
    const plugin = createTw4InjectPlugin(runtimeDir, ['rounded-pill', 'p-4'])
    const file = writeCss('@import "tailwindcss";')
    const result = await plugin.load(file)
    expect(result).toContain('@source inline("rounded-pill p-4");')
  })
})
