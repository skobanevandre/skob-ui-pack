import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { computed } from 'vue'
import { buildSkinKit } from '../src/skin/kits'
import { defaultSkin } from '../src/skin/defaultSkin'
import { expandSkinDefaults } from '../src/skin/deriveRoles'
import { skSkins } from '../src/skins/themes'
import { loadSkinFile } from '../src/skin/loader'
import { createTw4InjectPlugin, skinClassList } from '../src/module'
import { setSkSkin, setSkSkinPatch, useSkSkin } from '../src/runtime/composables/useSkSkin'
import { skSkinKits } from '#build/skob-ui/skins.mjs'
import { __resetStates } from './stubs/imports'
import type { SkSkinPatch } from '../src/skin/types'

// Шпион-счётчик на резолвере — счётчик правила сборки шкурки: после
// показа страницы (вызовов useSkSkin/setSkSkin) он расти не должен.
const resolveCalls = vi.hoisted(() => ({ n: 0 }))

vi.mock('../src/skin/resolveSkin', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/skin/resolveSkin')>()
  return {
    ...actual,
    resolveSkin: (...args: Parameters<typeof actual.resolveSkin>) => {
      resolveCalls.n++
      return actual.resolveSkin(...args)
    },
  }
})

// module.ts при импорте исполняет defineNuxtModule — даём заглушку
// (тот же приём, что в module.test.ts)
vi.mock('@nuxt/kit', () => ({
  logger: { warn: vi.fn(), info: vi.fn() },
  defineNuxtModule: (m: unknown) => m,
  createResolver: vi.fn(),
  addComponent: vi.fn(),
  addImportsDir: vi.fn(),
  addTemplate: vi.fn(),
}))

const runtimeDir = '/tmp/skob-fixture/node_modules/skob-ui/src/runtime'

const dirs: string[] = []
function writeCss(content: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'skob-kits-'))
  dirs.push(dir)
  const file = join(dir, 'main.css')
  writeFileSync(file, content)
  return file
}

function collectStrings(node: unknown, out: string[] = []): string[] {
  if (typeof node === 'string') out.push(node)
  else if (Array.isArray(node)) node.forEach((v) => collectStrings(v, out))
  else if (node && typeof node === 'object') Object.values(node).forEach((v) => collectStrings(v, out))
  return out
}

beforeEach(() => {
  __resetStates()
})

describe('setSkSkinPatch — предупреждение (один раз за сессию)', () => {
  it('dev: два вызова подряд — одно предупреждение', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    setSkSkinPatch({ defaults: { accent: 'bg-[#101010]' } })
    setSkSkinPatch(undefined)
    const warnings = warn.mock.calls.filter((args) => String(args[0]).includes('setSkSkinPatch'))
    expect(warnings).toHaveLength(1)
    warn.mockRestore()
  })
})

describe('buildSkinKit (сборка комплектов до показа страницы)', () => {
  it('активная шкурка: патч потребителя подставлен в строки, ролей в комплекте не осталось', () => {
    const kit = buildSkinKit({ defaults: { accent: 'bg-[#112233]' } })
    const json = JSON.stringify(kit)
    // роль accent попала в строки (checkbox.selected — bg-accent)
    expect(json).toContain('#112233')
    // неразрешённых токенов роли в комплекте нет — всё ванильный Tailwind
    expect(json).not.toContain('bg-accent')
  })

  it('готовая шкурка (light): роли светлой темы подставлены', () => {
    const kit = buildSkinKit(skSkins.light as SkSkinPatch)
    const json = JSON.stringify(kit)
    expect(json).toContain('#3e4450') // акцент светлой темы (bg-accent в строках)
    expect(json).not.toContain('bg-accent')
  })

  it('комплект — те же строки, что у сегодняшней семантики setSkSkinPatch(skSkins.light)', () => {
    const kit = buildSkinKit(skSkins.light as SkSkinPatch)
    const expected = collectStrings(kit).sort().join(' ')
    expect(expected).toContain('bg-[#3e4450]') // акцент светлой темы
    // структура секций сохранена (раздел components не сплющен)
    expect(Object.keys(kit)).toEqual(Object.keys(defaultSkin.components))
  })
})

describe('skinClassList — классы всех комплектов для Tailwind', () => {
  /** Список классов как в module.setup: строки комплектов + голые значения расширенной карты. */
  function combinedClasses(): string[] {
    const all: Array<{ defaults: Record<string, string>; components: unknown }> = [
      { defaults: defaultSkin.defaults, components: buildSkinKit() },
    ]
    for (const patch of Object.values(skSkins)) {
      const p = patch as SkSkinPatch
      all.push({ defaults: { ...defaultSkin.defaults, ...p.defaults }, components: buildSkinKit(p) })
    }
    return [...new Set([
      ...all.map((kit) => skinClassList(kit.components)),
      ...all.flatMap((kit) => Object.values(expandSkinDefaults(kit.defaults))).flatMap(
        (value) => typeof value === 'string' ? value.split(' ') : [],
      ),
    ].flat().filter(Boolean))]
  }

  it('объединённый список содержит классы дефолтной и готовых шкурок без дублей', () => {
    const classes = combinedClasses()
    const light = skinClassList(buildSkinKit(skSkins.light as SkSkinPatch))
    for (const cls of light) expect(classes).toContain(cls)
    // роль без потребителей в строках (surface-base, G22) — всё равно в списке
    expect(classes).toContain('bg-[#f3f5f8]')
    expect(classes).toContain('bg-[#b0b8c4]') // дефолтный accent
    expect(new Set(classes).size).toBe(classes.length)
  })

  it('классы всех комплектов — в одном @source inline (TW4)', async () => {
    const plugin = createTw4InjectPlugin(runtimeDir, combinedClasses())
    const file = writeCss('@import "tailwindcss";\nbody {}')
    const result = await plugin.load(file)
    expect(result).toContain('@source inline(')
    expect(result).toContain('bg-[#f3f5f8]')
    expect(result).toContain('bg-[#b0b8c4]')
  })
})

describe('правило сборки: рантайм выбирает готовое', () => {
  it('useSkSkin/setSkSkin не вызывают resolveSkin; ссылки стабильны', () => {
    setSkSkinPatch({ defaults: { accent: 'bg-[#101010]' } }) // редактор: резолв здесь
    expect(resolveCalls.n).toBeGreaterThan(0) // шпион работает
    resolveCalls.n = 0
    setSkSkin('default')
    const a = useSkSkin()
    setSkSkin('light')
    const b = useSkSkin()
    setSkSkin('default')
    const c = useSkSkin()
    expect(resolveCalls.n).toBe(0)
    expect(a).toBe(c)
    expect(b).toBe(skSkinKits.light)
    expect(useSkSkin()).toBe(useSkSkin())
  })

  it('переключение реактивно: computed компонента видит новый комплект', () => {
    const baseClass = computed(() => (useSkSkin().button as { base: string }).base)
    expect(baseClass.value).toBe((skSkinKits.default.button as { base: string }).base)
    setSkSkin('light')
    expect(baseClass.value).toBe((skSkinKits.light.button as { base: string }).base)
    setSkSkin('default')
    expect(baseClass.value).toBe((skSkinKits.default.button as { base: string }).base)
  })

  it('setSkSkin на шкурку вне сборки не переключает и ругается в консоль с подсказкой', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const before = useSkSkin()
    setSkSkin('paper')
    expect(useSkSkin()).toBe(before)
    expect(error).toHaveBeenCalledTimes(1)
    expect(String(error.mock.calls[0]?.[0])).toContain('Готовые шкурки')
    error.mockRestore()
  })

  it('setSkSkinPatch резолвит комплект один раз на вызов, повторные useSkSkin — без сборки', () => {
    resolveCalls.n = 0
    setSkSkinPatch({ defaults: { accent: 'bg-[#0a0a0a]' } })
    const patched = useSkSkin()
    expect(resolveCalls.n).toBe(1)
    expect(useSkSkin()).toBe(patched)
    expect(resolveCalls.n).toBe(1)
  })
})

describe('G18: правка skinFile подхватывается рестартом dev', () => {
  it('TS: повторная загрузка после правки файла читает новое содержимое', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'skob-g18-'))
    try {
      const file = join(dir, 'skin.ts')
      writeFileSync(file, 'export default { defaults: { accent: "bg-[#111111]" } }\n')
      const first = await loadSkinFile(file, dir)
      expect(first.patch.defaults?.accent).toBe('bg-[#111111]')
      writeFileSync(file, 'export default { defaults: { accent: "bg-[#222222]" } }\n')
      const second = await loadSkinFile(file, dir)
      expect(second.patch.defaults?.accent).toBe('bg-[#222222]')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('JSON: повторная загрузка после правки файла читает новое содержимое', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'skob-g18-'))
    try {
      const file = join(dir, 'skin.json')
      writeFileSync(file, JSON.stringify({ defaults: { accent: 'bg-[#333333]' } }))
      const first = await loadSkinFile(file, dir)
      expect(first.patch.defaults?.accent).toBe('bg-[#333333]')
      writeFileSync(file, JSON.stringify({ defaults: { accent: 'bg-[#444444]' } }))
      const second = await loadSkinFile(file, dir)
      expect(second.patch.defaults?.accent).toBe('bg-[#444444]')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})
