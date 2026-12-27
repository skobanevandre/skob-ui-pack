import { describe, expect, it, vi, afterEach } from 'vitest'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { addTemplate } from '@nuxt/kit'
import mod, { createTw4InjectPlugin, kitNameFromPath, skinsDtsTemplate } from '../src/module'

const { warn } = vi.hoisted(() => ({ warn: vi.fn() }))

// module.ts при импорте исполняет defineNuxtModule — даём заглушку.
// createResolver резолвит как настоящий: от каталога файла-базы (import.meta
// url модуля), иначе setup не находит src/runtime при прямом вызове в тестах.
vi.mock('@nuxt/kit', () => ({
  logger: { warn, info: vi.fn() },
  defineNuxtModule: (m: unknown) => m,
  createResolver: vi.fn((base: string) => ({
    resolve: (...parts: string[]) => resolve(dirname(fileURLToPath(base)), ...parts),
  })),
  addComponent: vi.fn(),
  addImports: vi.fn(),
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

describe('kitNameFromPath (имя комплекта из пути)', () => {
  it('правило: \\ нормализуется в /, ведущие ./ сняты, расширение снято, сегменты через -', () => {
    expect(kitNameFromPath('./skin/dentraza.ts')).toBe('skin-dentraza')
    expect(kitNameFromPath('./themes/dark/main.ts')).toBe('themes-dark-main')
    expect(kitNameFromPath('./dentraza.ts')).toBe('dentraza')
    expect(kitNameFromPath('skin\\dentraza.mjs')).toBe('skin-dentraza')
    expect(kitNameFromPath('././skin/a.json')).toBe('skin-a')
    expect(kitNameFromPath('a.js')).toBe('a')
  })
})

/** Фейковый nuxt для прямого вызова setup модуля (мок defineNuxtModule — тождество). */
interface FakeNuxt {
  options: {
    rootDir: string
    watch: string[]
    modules: Array<unknown>
    runtimeConfig: { public: Record<string, unknown> }
    build: { transpile: string[] }
  }
  hook: (name: string, fn: (...args: unknown[]) => unknown) => void
}

function makeNuxt(rootDir: string): { nuxt: FakeNuxt; hooks: Map<string, Array<(...args: unknown[]) => unknown>> } {
  const hooks = new Map<string, Array<(...args: unknown[]) => unknown>>()
  const nuxt: FakeNuxt = {
    options: {
      rootDir,
      watch: [],
      modules: [],
      runtimeConfig: { public: {} },
      build: { transpile: [] },
    },
    hook(name, fn) {
      const list = hooks.get(name) ?? []
      list.push(fn)
      hooks.set(name, list)
    },
  }
  return { nuxt, hooks }
}

function makeProject(): string {
  const rootDir = mkdtempSync(join(tmpdir(), 'skob-mod-'))
  dirs.push(rootDir)
  mkdirSync(join(rootDir, 'skin'), { recursive: true })
  return rootDir
}

function writeSkin(rootDir: string, rel: string, defaults: Record<string, string>): string {
  const file = join(rootDir, rel)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, `export default { defaults: ${JSON.stringify(defaults)} }\n`)
  return file
}

async function runSetup(options: Record<string, unknown>, nuxt: FakeNuxt): Promise<void> {
  const setup = (mod as unknown as { setup: (o: Record<string, unknown>, n: unknown) => Promise<void> }).setup
  await setup(options, nuxt)
}

/** Содержимое сгенерированного шаблона skob-ui/skins.mjs (из перехваченного addTemplate). */
function skinsMjsContent(): string {
  const template = vi
    .mocked(addTemplate)
    .mock.calls
    .map((args) => args[0] as { filename: string; getContents: () => string })
    .find((t) => t.filename === 'skob-ui/skins.mjs')
  expect(template, 'addTemplate не вызван для skob-ui/skins.mjs').toBeDefined()
  return template!.getContents()
}

function kitsFromSkinsMjs(content: string): Record<string, unknown> {
  const m = content.match(/export const skSkinKits = (.*)$/s)
  expect(m, 'в skins.mjs нет экспорта skSkinKits').toBeTruthy()
  return JSON.parse(m![1] ?? '{}') as Record<string, unknown>
}

/** Прогнать хук vite:extendConfig и скормить css плагину инжекции — вернуть результат load. */
async function inlineSource(
  hooks: Map<string, Array<(...args: unknown[]) => unknown>>,
  css: string,
): Promise<string | null> {
  const file = writeCss(css)
  const config: { plugins?: unknown[] } = { plugins: [] }
  for (const fn of hooks.get('vite:extendConfig') ?? []) fn(config, { isClient: true })
  const plugin = config.plugins?.find(
    (p) => (p as { name?: string }).name === 'skob-ui:tw4-inject',
  ) as { load: (id: string) => Promise<string | null> } | undefined
  expect(plugin, 'плагин tw4-инжекции не найден в vite:extendConfig').toBeDefined()
  return plugin!.load(file)
}

describe('setup: свои файлы в skins и база baseSkinFile', () => {
  it('свой файл в skins собирает комплект skin-a: и в skins.mjs, и в @source inline', async () => {
    const rootDir = makeProject()
    writeSkin(rootDir, 'skin/a.ts', { accent: 'bg-[#123456]' })
    const { nuxt, hooks } = makeNuxt(rootDir)
    await runSetup({ skins: ['./skin/a.ts'] }, nuxt)
    const kits = kitsFromSkinsMjs(skinsMjsContent())
    expect(Object.keys(kits)).toEqual(['default', 'skin-a'])
    expect(JSON.stringify(kits['skin-a'])).toContain('#123456')
    // классы комплекта — в @source inline TW4: из строк компонентов и defaults
    const css = await inlineSource(hooks, '@import "tailwindcss";\nbody {}')
    expect(css).toContain('@source inline(')
    expect(css).toContain('bg-[#123456]')
  })

  it('смешение: слаг и свой файл — оба комплекта в skins.mjs и в списке классов', async () => {
    const rootDir = makeProject()
    writeSkin(rootDir, 'skin/a.ts', { accent: 'bg-[#123456]' })
    const { nuxt, hooks } = makeNuxt(rootDir)
    await runSetup({ skins: ['light', './skin/a.ts'] }, nuxt)
    const kits = kitsFromSkinsMjs(skinsMjsContent())
    expect(Object.keys(kits)).toEqual(['default', 'light', 'skin-a'])
    expect(JSON.stringify(kits.light)).toContain('#3e4450') // акцент светлой темы
    const css = await inlineSource(hooks, '@import "tailwindcss";')
    expect(css).toContain('#3e4450')
    expect(css).toContain('bg-[#123456]')
  })

  it('опечатка в слаге — ошибка со списком готовых шкурок и подсказкой про путь', async () => {
    const rootDir = makeProject()
    const { nuxt } = makeNuxt(rootDir)
    await expect(runSetup({ skins: ['lght'] }, nuxt)).rejects.toThrow(
      /неизвестная шкурка «lght»\. Готовые шкурки: .*midnight.* расширением \(\.ts, \.js, \.mjs, \.json\)/s,
    )
  })

  it('несуществующий путь — ошибка «не найден» с абсолютным путём и списком готовых', async () => {
    const rootDir = makeProject()
    const { nuxt } = makeNuxt(rootDir)
    // toThrow со строкой (не RegExp): путь из join вставляется как есть —
    // на Windows разделители каталогов не ломают регэксп
    await expect(runSetup({ skins: ['./skin/nope.ts'] }, nuxt)).rejects.toThrow(
      `файл шкурки не найден: ./skin/nope.ts (путь от корня проекта: ${join(rootDir, 'skin', 'nope.ts')}). Готовые шкурки: `,
    )
  })

  it('коллизия имён комплектов: ./a-b.ts и ./a/b.ts — ошибка с обоими элементами', async () => {
    const rootDir = makeProject()
    writeSkin(rootDir, 'a-b.ts', {})
    writeSkin(rootDir, 'a/b.ts', {})
    const { nuxt } = makeNuxt(rootDir)
    await expect(runSetup({ skins: ['./a-b.ts', './a/b.ts'] }, nuxt)).rejects.toThrow(
      /имя комплекта «a-b».*«\.\/a-b\.ts».*«\.\/a\/b\.ts»/s,
    )
  })

  it('имя файла совпало со слагом готовой темы — ошибка', async () => {
    const rootDir = makeProject()
    writeSkin(rootDir, 'light.ts', {})
    const { nuxt } = makeNuxt(rootDir)
    await expect(runSetup({ skins: ['light', './light.ts'] }, nuxt)).rejects.toThrow(
      /два элемента дают одно имя комплекта «light»: «light» и «\.\/light\.ts»/,
    )
    await expect(runSetup({ skins: ['./light.ts'] }, nuxt)).rejects.toThrow(
      /имя комплекта «light» из элемента «\.\/light\.ts» совпало со слагом готовой шкурки/,
    )
  })

  it('зарезервированное имя default и повтор одного элемента — ошибки', async () => {
    const rootDir = makeProject()
    writeSkin(rootDir, 'default.ts', {})
    const { nuxt } = makeNuxt(rootDir)
    await expect(runSetup({ skins: ['./default.ts'] }, nuxt)).rejects.toThrow(
      /имя комплекта «default» зарезервировано за активной шкуркой/,
    )
  })

  it('повтор одного и того же элемента дважды — тоже дубликат', async () => {
    const rootDir = makeProject()
    writeSkin(rootDir, 'skin/a.ts', {})
    const { nuxt } = makeNuxt(rootDir)
    await expect(runSetup({ skins: ['./skin/a.ts', './skin/a.ts'] }, nuxt)).rejects.toThrow(
      /два элемента дают одно имя комплекта «skin-a»: «\.\/skin\/a\.ts» и «\.\/skin\/a\.ts»/,
    )
  })

  it('заведомо невалидное значение роли — ошибка сборки (валидатор дельты файла)', async () => {
    const rootDir = makeProject()
    writeSkin(rootDir, 'skin/bad.ts', { accent: 'hover:bg-[#123456]' })
    const { nuxt } = makeNuxt(rootDir)
    // Путь сравнивается подстрокой с join: оба разделителя каталогов проходят
    await expect(runSetup({ skins: ['./skin/bad.ts'] }, nuxt)).rejects.toThrow(
      `файл шкурки ${join(rootDir, 'skin', 'bad.ts')} некорректен:\n- accent: класс «hover:bg-[#123456]» не начинается с разрешённой утилиты`,
    )
  })

  it('legacy-ключ без роли-преемника — ошибка полной шкурки с именем комплекта', async () => {
    const rootDir = makeProject()
    // scrollbar-none пропускается валидатором дельты (legacy с warning),
    // но в полной шкурке после склейки legacy-ключи запрещены
    writeSkin(rootDir, 'skin/a.ts', { accent: 'bg-[#123456]', 'scrollbar-none': '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden' })
    const { nuxt } = makeNuxt(rootDir)
    await expect(runSetup({ skins: ['./skin/a.ts'] }, nuxt)).rejects.toThrow(
      /своя шкурка «skin-a» \(\.\/skin\/a\.ts\) некорректна:\n- «scrollbar-none»/,
    )
  })

  it('пустая своя шкурка валидна: 37 ролей добираются склейкой с defaultSkin', async () => {
    const rootDir = makeProject()
    mkdirSync(dirname(join(rootDir, 'skin/empty.ts')), { recursive: true })
    writeFileSync(join(rootDir, 'skin/empty.ts'), 'export default {}\n')
    const { nuxt } = makeNuxt(rootDir)
    await expect(runSetup({ skins: ['./skin/empty.ts'] }, nuxt)).resolves.toBeUndefined()
    expect(Object.keys(kitsFromSkinsMjs(skinsMjsContent()))).toContain('skin-empty')
  })

  it('правка своей шкурки перезапускает dev: абсолютный путь в nuxt.options.watch', async () => {
    const rootDir = makeProject()
    const file = writeSkin(rootDir, 'skin/a.ts', { accent: 'bg-[#123456]' })
    const { nuxt } = makeNuxt(rootDir)
    await runSetup({ skins: ['./skin/a.ts'] }, nuxt)
    expect(nuxt.options.watch).toContain(file)
  })

  it('baseSkinFile: база под активной шкуркой и под каждым комплектом, тема перебивает базу', async () => {
    const rootDir = makeProject()
    writeSkin(rootDir, 'skin/base.ts', { 'radius-m': 'rounded-none', accent: 'bg-[#111111]' })
    writeSkin(rootDir, 'skin/act.ts', { accent: 'bg-[#333333]' })
    writeSkin(rootDir, 'skin/a.ts', { accent: 'bg-[#222222]' })
    const { nuxt } = makeNuxt(rootDir)
    await runSetup({
      baseSkinFile: './skin/base.ts',
      skinFile: './skin/act.ts',
      skins: ['./skin/a.ts'],
    }, nuxt)
    const kits = kitsFromSkinsMjs(skinsMjsContent())
    // активная (default): радиус из базы и акцент из skinFile — skinFile перебил базу
    const active = JSON.stringify(kits.default)
    expect(active).toContain('rounded-none')
    expect(active).toContain('#333333')
    expect(active).not.toContain('#111111')
    // комплект своей темы: база (rounded-none) и своя палитра, не база
    const own = JSON.stringify(kits['skin-a'])
    expect(own).toContain('rounded-none')
    expect(own).toContain('#222222')
    expect(own).not.toContain('#111111')
    // база тоже в watch
    expect(nuxt.options.watch).toContain(join(rootDir, 'skin/base.ts'))
  })

  it('невалидная база — ошибка сборки с именем базового файла', async () => {
    const rootDir = makeProject()
    // scrollbar-none пропускается валидатором дельты файла (legacy с warning),
    // но самостоятельная проверка базы (allowLegacy: false) его не пускает;
    // заведомо невалидные значения роли перехватывает раньше loadSkinFile
    writeSkin(rootDir, 'skin/base.ts', { accent: 'bg-[#111111]', 'scrollbar-none': '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden' })
    const { nuxt } = makeNuxt(rootDir)
    await expect(runSetup({ baseSkinFile: './skin/base.ts' }, nuxt)).rejects.toThrow(
      /базовый файл шкурки \.\/skin\/base\.ts некорректен:\n- «scrollbar-none»/,
    )
  })
})
