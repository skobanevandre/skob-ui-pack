/**
 * @file src/module.ts
 * skob-ui — Nuxt-модуль.
 *
 * Что делает:
 * 1. регистрирует компоненты из runtime/components с опцией префикса (`Sk` по умолчанию);
 * 2. подключает автоимпорт composables и resolve-функций пресетов;
 * 3. собирает готовые комплекты шкурки при сборке приложения (правило сборки
 *    шкурки): активную (дефолтная + база `baseSkinFile` + патч
 *    `skin`/`skinFile`) и каждый элемент опции `skins` — слаг готовой темы
 *    или файл шкурки потребителя — и раздаёт их рантайму бандлом (виртуальный
 *    модуль `#build/skob-ui/skins.mjs`, addTemplate), а не через runtimeConfig
 *    (payload страниц); переключение в рантайме — выбор готового: setSkSkin;
 * 4. локаль текстов (опция `locale`) кладёт в runtimeConfig — useSkLocale();
 * 5. помогает Tailwind увидеть классы всех комплектов: TW4 — `@source` на
 *    runtime-каталог + `@source inline` в css потребителя, TW3 — content-путь
 *    и safelist. Никаких своих CSS, расширений темы у пака нет: шкурка — это
 *    строки ванильных классов.
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { relative, resolve, dirname } from 'node:path'
import {
  addComponent,
  addImports,
  addTemplate,
  createResolver,
  defineNuxtModule,
  logger
} from '@nuxt/kit'
import type { Nuxt } from '@nuxt/schema'
import { loadSkinFile, } from './skin/loader'
import { patchSkin } from './skin/resolveSkin'
import { expandSkinDefaults } from './skin/deriveRoles'
import { remapLegacyPatch, usedLegacyTokens } from './skin/legacyAliases'
import { validateSkin, validateSkinComponents } from './skin/validateSkin'
import { defaultSkin } from './skin/defaultSkin'
import { buildSkinKit } from './skin/kits'
import type { SkSkinKitComponents } from './skin/kits'
import { skSkins } from './skins/themes'
import type { SkSkinPatch } from './skin/types'
import type { SkLocale } from './runtime/locales/types'

/** Локали пака — для проверки опции `locale` на опечатки. */
const skLocales: readonly SkLocale[] = ['ru', 'en']

/** Шаблон сгенерированной декларации типов к skins.mjs (3b в setup).
 *  Зачем: у потребителя импорт #build/skob-ui/skins.mjs резолвится в
 *  настоящий сгенерированный файл, и TS выводит тип из JS-литерала —
 *  объект с перечисленными ключами без индексной подписи. Обращение
 *  useSkSkin() к skSkinKits[slug] (слаг — произвольная строка) законно
 *  в рантайме, но у потребителя становится ошибкой TS7053 (в typecheck
 *  пака ошибки нет: файла skins.mjs в репо нет, импорт резолвится в
 *  шим src/types/imports.d.ts с индексной подписью). Сосед skins.d.mts
 *  перекрывает вывод из JS: Record<string, …> легализует строковый
 *  индекс, выписанный default оставляет ключ известным. Расширение
 *  именно d.mts: для .mjs TS берёт только пару d.mts — сосед d.ts
 *  игнорируется (проверено tsc 5.9). Слаги комплектов в тип не
 *  выписываются — состав меняется от сборки к сборке; тип раздела
 *  components берётся сабпасом skob-ui/skin (единый источник правды,
 *  не копия структуры). */
export const skinsDtsTemplate = {
  filename: 'skob-ui/skins.d.mts',
  contents:
    '// СГЕНЕРИРОВАНО модулем skob-ui при сборке: типы к skins.mjs. Руками не править.\n' +
    '// Record<string, …> — индексная подпись: обращение skSkinKits[slug] по\n' +
    '// произвольной строке законно; default выписан отдельно — ключ известен.\n' +
    "type SkSkinKitComponents = typeof import('skob-ui/skin')['defaultSkin']['components']\n" +
    'export const skSkinKits: Record<string, SkSkinKitComponents> & { default: SkSkinKitComponents }\n',
}

export interface ModuleOptions {
  /** Префикс имён компонентов: `SkButton` при `Sk`. */
  prefix?: string
  /** Патч шкурки поверх дефолтной: { defaults, components } — дельта, секции заменяются целиком. */
  skin?: SkSkinPatch
  /** Файл шкурки (`export default { defaults, components } satisfies SkSkinPatch`, TS/JSON), путь от корня проекта. Инлайн `skin` поверх файла. */
  skinFile?: string
  /** Элементы — слаги готовых шкурок из skSkins ИЛИ пути к файлам шкурки потребителя (.ts/.js/.mjs/.json, от корня проекта): комплект каждого собирается на сборке и едут в бандле, переключение — `setSkSkin(имя комплекта)`. Имя комплекта из пути — без ведущего `./` и расширения, сегменты через «-» (`'./skin/dentraza.ts'` → `'skin-dentraza'`). Неизвестный слаг, несуществующий файл и дубликат имени комплекта — ошибка сборки. */
  skins?: string[]
  /** Файл шкурки-базы (дельта, та же форма, что у skinFile), путь от корня проекта: ложится под активную шкурку (skin/skinFile) и под каждый комплект из skins. Порядок склейки: defaultSkin → baseSkinFile → тема. */
  baseSkinFile?: string
  /** Локаль текстов компонентов (`'ru' | 'en'`), default `'ru'`. Переключение на лету — `useSkLocale().locale.value`. */
  locale?: SkLocale
}

declare module '@nuxt/schema' {
  interface PublicRuntimeConfig {
    skobUi?: { locale?: SkLocale }
  }
}

/** Минимальная форма tailwind-конфига, доступная в хуке tailwindcss:config. */
interface Tw3HookConfig {
  content?: string[] | { files?: string[] }
  safelist?: string[]
}

/** Разбить относительный путь компонента на сегменты и собрать PascalCase-имя. */
function toPascalCase(relPath: string): string {
  return relPath
    .replace(/\.vue$/, '')
    .split(/[/\\\-_.]+/)
    .flatMap((part) => part.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(' '))
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join('')
}

interface SkComponentFile {
  /** Имя без расширения, сегменты пути сохранены: `select/option` → `SelectOption`. */
  path: string
  file: string
}

/** Рекурсивный обход каталога компонентов в поисках .vue. */
function walkComponents(dir: string, base = ''): SkComponentFile[] {
  if (!existsSync(dir)) {
    return []
  }
  const out: SkComponentFile[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) {
      continue
    }
    const rel = base ? `${base}/${entry.name}` : entry.name
    if (entry.isDirectory()) {
      out.push(...walkComponents(resolve(dir, entry.name), rel))
    } else if (entry.name.endsWith('.vue')) {
      out.push({ path: rel, file: resolve(dir, entry.name) })
    }
  }
  return out
}

/** Есть ли в modules проект @nuxtjs/tailwindcss (Tailwind 3). */
function hasTw3Module(nuxt: Nuxt): boolean {
  const modules = (nuxt.options.modules ?? []) as Array<unknown>
  return modules.some((m) =>
    m === '@nuxtjs/tailwindcss' ||
    (Array.isArray(m) && m[0] === '@nuxtjs/tailwindcss')
  )
}

/** Расширения файлов шкурки потребителя (skinFile, baseSkinFile, элементы skins). */
const SKIN_FILE_EXT_RE = /\.(?:ts|js|mjs|json)$/

/** Похоже ли на путь к файлу шкурки, а не на слаг готовой темы: есть / или \, либо кончается расширением файла шкурки. */
function looksLikeSkinPath(element: string): boolean {
  return element.includes('/') || element.includes('\\') || SKIN_FILE_EXT_RE.test(element)
}

/**
 * Имя комплекта из пути элемента `skins`: строка берётся как написана,
 * `\` нормализуется в `/`, ведущие `./` снимаются (повторяющиеся тоже),
 * расширение файла шкурки снимается, оставшиеся сегменты соединяются через «-».
 * './skin/dentraza.ts' → 'skin-dentraza'; './themes/dark/main.ts' → 'themes-dark-main';
 * './dentraza.ts' → 'dentraza'.
 */
export function kitNameFromPath(element: string): string {
  return element
    .replace(/\\/g, '/')
    .replace(/^(?:\.\/)+/, '')
    .replace(SKIN_FILE_EXT_RE, '')
    .split('/')
    .join('-')
}

/**
 * Все классы дерева components одним списком — без дублей. Комплекты
 * резолвятся при сборке, а Tailwind потребителя видит только исходники:
 * классы с головами, которых нет в исходниках (text-… из роли с bg-головой),
 * он сам не сгенерирует — поэтому список сдаётся в safelist (TW3) и
 * @source inline (TW4). Экспортирована для тестов (tests/skinKits.test.ts).
 */
export function skinClassList(components: unknown | unknown[]): string[] {
  const out: string[] = []
  const walk = (node: unknown): void => {
    if (typeof node === 'string') out.push(...node.split(' '))
    else if (Array.isArray(node)) node.forEach(walk)
    else if (node && typeof node === 'object') Object.values(node).forEach(walk)
  }
  walk(components)
  return [...new Set(out.filter(Boolean))]
}

/** Все строки дерева (для поиска legacy-токенов в сырых строках патча). */
function collectRawStrings(node: unknown): string[] {
  const out: string[] = []
  const walk = (item: unknown): void => {
    if (typeof item === 'string') out.push(item)
    else if (Array.isArray(item)) item.forEach(walk)
    else if (item && typeof item === 'object') Object.values(item).forEach(walk)
  }
  walk(node)
  return out
}

/**
 * Имена рантайм-экспортов исходника: верхнеуровневые
 * `export function/const/let/class` и переименованные `export { a as b }`.
 * Статический разбор — файл исполнять нельзя (вне Nuxt не резолвятся
 * его #imports/#build). Экспорты типов не попадают.
 */
function extractExportNames(code: string): string[] {
  const names = new Set<string>()
  for (const m of code.matchAll(
    /^export\s+(?:declare\s+)?(?:async\s+)?(?:function\*?|const|let|class)\s+([A-Za-z_$][\w$]*)/gm,
  )) {
    names.add(m[1] ?? '')
  }
  for (const m of code.matchAll(/^export\s*\{([^}]*)\}/gm)) {
    for (const part of (m[1] ?? '').split(',')) {
      const name = part.trim().split(/\s+as\s+/).pop()?.trim()
      if (name && /^[A-Za-z_$][\w$]*$/.test(name)) names.add(name)
    }
  }
  names.delete('')
  return [...names]
}

/**
 * Vite-плагин для TW4-проектов: вколачивает `@source` на runtime-каталог пака
 * в css потребителя сразу после `@import "tailwindcss"` — TW4 не сканирует
 * node_modules, а классы пака живут в его исходниках.
 *
 * Хук load, а не transform: @tailwindcss/vite компилирует css своим
 * transform-хуком (тоже enforce:pre, но раньше в массиве плагинов), и transform
 * получил бы уже скомпилированный вывод. load выполняется до всех transform.
 *
 * Экспортирована для тестов (tests/module.test.ts).
 */
export function createTw4InjectPlugin(runtimeDir: string, skinClasses: string[] = []) {
  return {
    name: 'skob-ui:tw4-inject',
    enforce: 'pre' as const,
    async load(id: string) {
      const file = id.split('?')[0] ?? ''
      if (!/\.(css|pcss|postcss)(\?.*)?$/.test(file)) {
        return null
      }
      let code: string
      try {
        code = await readFile(file, 'utf8')
      } catch {
        return null
      }
      // Блочные комментарии маскируются плейсхолдерами до проверок и замены:
      // упоминание @source в /* … */ — это текст, а не существующая инжекция.
      // Плейсхолдеры восстанавливаются байт-в-байт, комментарии потребителя не трогаются.
      const comments: string[] = []
      const masked = code.replace(/\/\*[\s\S]*?\*\//g, (m) => {
        comments.push(m)
        return `\u0000${comments.length - 1}\u0000`
      })
      const importRe = /^(\s*@import\s+["']tailwindcss(?:\/[^"']*)?["'][^;]*;)/m
      if (!importRe.test(masked)) {
        return null
      }
      const rel = relative(dirname(file), runtimeDir).replace(/\\/g, '/')
      const relPath = rel.startsWith('.') ? rel : `./${rel}`
      // классы резолвнутой шкурки — в @source inline: nuxt.config и файл
      // шкурки Tailwind по головам не увидит
      const safelist = skinClasses.length
        ? `\n@source inline("${skinClasses.join(' ').replace(/["\\]/g, ' ')}");`
        : ''
      const injection = `@source "${relPath}";${safelist}`
      if (masked.includes(injection)) {
        return null
      }
      return masked.replace(importRe, `$1\n${injection}`)
        // \u0000 в плейсхолдере — осознанно: NUL не встречается в исходном css,
        // поэтому маска не спутается с содержимым комментария
        // eslint-disable-next-line no-control-regex
        .replace(/\u0000(\d+)\u0000/g, (_, i: string) => comments[Number(i)] ?? '')
    }
  }
}

export default defineNuxtModule<ModuleOptions>({
  meta: {
    name: 'skob-ui',
    configKey: 'skobUi'
  },
  defaults: {
    prefix: 'Sk',
    skin: {},
    skins: [],
    locale: 'ru'
  },
  async setup(options, nuxt) {
    const resolver = createResolver(import.meta.url)
    const prefix = options.prefix || 'Sk'
    const runtimeDir = resolver.resolve('./runtime')
    const componentsDir = resolver.resolve('./runtime/components')

    // Патч шкурки: файл + инлайн поверх него. Грузится в setup, а не в
    // рантайме: литеральные классы патча должны попасть в исходники,
    // которые сканирует Tailwind, до сборки CSS. Legacy-ключи патчей
    // (бывшие алиасы) ремэпятся на роли-преемники с deprecation-warning
    // — поддержка до 0.10, затем ошибка валидатора.
    const warnLegacyKeys = (source: string, remapped: string[]): void => {
      if (remapped.length) {
        logger.warn(`skob-ui: ${source} использует устаревшие ключи шкурки (алиасы): ${remapped.join(', ')} — замените на роли, поддержка до 0.10`)
      }
    }
    // База (baseSkinFile): дельта под активной шкуркой и под каждым комплектом
    // из skins. База сама может не давать всех 37 ролей — их добавит тема,
    // поэтому валидация как у skinFile-дельты (components — внутри loadSkinFile).
    let basePatch: SkSkinPatch | undefined
    if (options.baseSkinFile) {
      const filePath = resolve(nuxt.options.rootDir, options.baseSkinFile)
      const { patch, warnings } = await loadSkinFile(filePath, nuxt.options.rootDir)
      for (const warning of warnings) logger.warn(`skob-ui: ${filePath}: ${warning}`)
      const remapped = remapLegacyPatch(patch)
      warnLegacyKeys(`базовый файл шкурки ${options.baseSkinFile}`, remapped.remapped)
      basePatch = { ...patch, defaults: remapped.defaults }
      const baseCheck = validateSkin(basePatch, { requireAll: false })
      if (baseCheck.errors.length) {
        throw new Error(`skob-ui: базовый файл шкурки ${options.baseSkinFile} некорректен:\n- ${baseCheck.errors.join('\n- ')}`)
      }
      // правка файла перезапускает dev-сервер, как правка skinFile
      nuxt.options.watch.push(filePath)
    }
    let skin: SkSkinPatch | undefined = options.skin
    if (options.skinFile) {
      const filePath = resolve(nuxt.options.rootDir, options.skinFile)
      const { patch, warnings } = await loadSkinFile(filePath, nuxt.options.rootDir)
      for (const warning of warnings) logger.warn(`skob-ui: ${filePath}: ${warning}`)
      const remapped = remapLegacyPatch(patch)
      warnLegacyKeys(`файл шкурки ${options.skinFile}`, remapped.remapped)
      skin = patchSkin({ ...patch, defaults: remapped.defaults }, skin)
      // правка файла перезапускает dev-сервер, как правка nuxt.config
      nuxt.options.watch.push(filePath)
    }
    const inlineRemapped = remapLegacyPatch(skin)
    warnLegacyKeys('опция skin', inlineRemapped.remapped)
    skin = inlineRemapped.defaults === skin?.defaults ? skin : { ...skin, defaults: inlineRemapped.defaults }
    // Неизвестные ключи патча (после ремэпа) — ошибка сборки, не молчание
    const patchCheck = validateSkin(skin ?? {}, { requireAll: false })
    if (patchCheck.errors.length) {
      throw new Error(`skob-ui: патч шкурки некорректен:\n- ${patchCheck.errors.join('\n- ')}`)
    }
    // Структура секций components — против defaultSkin.components: строка
    // вместо секции-состояния, форма pt { class, style } и опечатка в ключе
    // секции кричат при сборке, а не молча игнорируются resolve-функциями.
    const componentsCheck = validateSkinComponents(skin?.components)
    if (componentsCheck.length) {
      throw new Error(`skob-ui: патч шкурки (components) некорректен:\n- ${componentsCheck.join('\n- ')}`)
    }
    const knownSkin: SkSkinPatch | undefined = skin
    // База ложится под активный патч (порядок склейки: base → skinFile → skin).
    // Без базы эффективный патч — сам активный: поведение бит-в-бит как раньше.
    const effectiveActive = basePatch ? patchSkin(basePatch, knownSkin) : knownSkin
    // Активная шкурка валидируется целиком: недостающие слоты полной шкурки
    // (NOT NULL) — ошибка сборки потребителя, не молчаливый пропуск.
    const mergedSkin = patchSkin(defaultSkin, effectiveActive)
    const mergedCheck = validateSkin(mergedSkin, { requireAll: true })
    if (mergedCheck.errors.length) {
      throw new Error(`skob-ui: шкурка некорректна:\n- ${mergedCheck.errors.join('\n- ')}`)
    }
    // Старые имена алиасов в строках компонентов — warn один раз на сборку.
    const legacyTokens = usedLegacyTokens(collectRawStrings(knownSkin?.components))
    if (legacyTokens.length) {
      logger.warn(`skob-ui: в строках шкурки используются устаревшие алиасы: ${legacyTokens.join(', ')} — замените на роли, поддержка до 0.10`)
    }
    // Готовые комплекты собираются здесь, при сборке приложения (правило
    // сборки шкурки): 'default' — активная шкурка (дефолтная + база + патч
    // потребителя), остальные — элементы опции `skins`: слаги из реестра
    // skSkins и файлы шкурки потребителя. В рантайме комплекты только
    // выбираются (setSkSkin), резолва после показа страницы нет. Опечатка
    // в слаге, несуществующий файл, дубликат имени комплекта — ошибка сборки,
    // а не пустой CSS.
    const skinsRegistry = skSkins as Record<string, SkSkinPatch>
    const readyList = Object.keys(skinsRegistry).join(', ')
    interface SkinsKitEntry {
      /** Имя комплекта (слаг или имя из пути — kitNameFromPath). */
      name: string
      /** Элемент опции skins как написан — для сообщений об ошибках. */
      element: string
      /** Элемент — слаг готовой темы (иначе путь к файлу шкурки). */
      ready: boolean
    }
    const kitEntries: SkinsKitEntry[] = []
    for (const element of options.skins ?? []) {
      if (typeof element !== 'string') {
        throw new Error(`skob-ui: опция skins принимает слаги готовых шкурок (строки), получен элемент типа ${typeof element}`)
      }
      if (element in skinsRegistry) {
        kitEntries.push({ name: element, element, ready: true })
        continue
      }
      if (!looksLikeSkinPath(element)) {
        throw new Error(
          `skob-ui: в опции skins неизвестная шкурка «${element}». Готовые шкурки: ${readyList}. ` +
          `Если это путь к файлу шкурки — укажите путь с / или расширением (.ts, .js, .mjs, .json) и проверьте, что файл существует`,
        )
      }
      const filePath = resolve(nuxt.options.rootDir, element)
      if (!existsSync(filePath)) {
        throw new Error(
          `skob-ui: в опции skins файл шкурки не найден: ${element} (путь от корня проекта: ${filePath}). ` +
          `Готовые шкурки: ${readyList}`,
        )
      }
      kitEntries.push({ name: kitNameFromPath(element), element, ready: false })
    }
    // Дубликаты имён комплектов — ошибка с перечислением: два элемента с одним
    // именем (в том числе повтор одного элемента), имя файла, совпавшее со
    // слагом готовой темы, или зарезервированное имя 'default'.
    const elementByName = new Map<string, string>()
    for (const { name, element, ready } of kitEntries) {
      const owner = elementByName.get(name)
      if (owner !== undefined) {
        throw new Error(
          `skob-ui: в опции skins два элемента дают одно имя комплекта «${name}»: «${owner}» и «${element}» — ` +
          `уберите дубликат или разведите пути, чтобы имена комплектов отличались`,
        )
      }
      if (!ready && name === 'default') {
        throw new Error(
          `skob-ui: в опции skins имя комплекта «default» зарезервировано за активной шкуркой — ` +
          `его даёт элемент «${element}»; переименуйте файл (путь)`,
        )
      }
      if (!ready && name in skinsRegistry) {
        throw new Error(
          `skob-ui: в опции skins имя комплекта «${name}» из элемента «${element}» совпало со слагом готовой шкурки — ` +
          `переименуйте файл (путь)`,
        )
      }
      elementByName.set(name, element)
    }
    const kits: Record<string, SkSkinKitComponents> = { default: buildSkinKit(effectiveActive) }
    const kitMerged: Array<Record<string, string>> = [mergedSkin.defaults]
    for (const { name, element, ready } of kitEntries) {
      let themePatch: SkSkinPatch
      if (ready) {
        themePatch = skinsRegistry[name] as SkSkinPatch
      } else {
        const filePath = resolve(nuxt.options.rootDir, element)
        const { patch, warnings } = await loadSkinFile(filePath, nuxt.options.rootDir)
        for (const warning of warnings) logger.warn(`skob-ui: ${filePath}: ${warning}`)
        const remapped = remapLegacyPatch(patch)
        warnLegacyKeys(`файл шкурки ${element}`, remapped.remapped)
        themePatch = { ...patch, defaults: remapped.defaults }
        // правка файла перезапускает dev-сервер, как правка skinFile
        nuxt.options.watch.push(filePath)
      }
      // База ложится под тему; без базы эффективный патч — сама тема.
      const effectivePatch = basePatch ? patchSkin(basePatch, themePatch) : themePatch
      const merged = patchSkin(defaultSkin, effectivePatch)
      const kitCheck = validateSkin(merged, { requireAll: true })
      if (kitCheck.errors.length) {
        throw new Error(
          ready
            ? `skob-ui: готовая шкурка «${name}» некорректна:\n- ${kitCheck.errors.join('\n- ')}`
            : `skob-ui: своя шкурка «${name}» (${element}) некорректна:\n- ${kitCheck.errors.join('\n- ')}`,
        )
      }
      if (!ready) {
        // Старые имена алиасов в строках компонентов своей шкурки — warn.
        const legacyTokens = usedLegacyTokens(collectRawStrings(effectivePatch.components))
        if (legacyTokens.length) {
          logger.warn(`skob-ui: в строках своей шкурки «${name}» (${element}) используются устаревшие алиасы: ${legacyTokens.join(', ')} — замените на роли, поддержка до 0.10`)
        }
      }
      kits[name] = buildSkinKit(effectivePatch)
      kitMerged.push(merged.defaults)
    }
    // Единый список классов всех комплектов — в safelist TW3 и @source inline
    // TW4 (см. skinClassList): Tailwind не видит головы ролей в исходниках.
    // Кроме строк компонентов — голые значения расширенной карты (слоты,
    // производные, legacy): роль без потребителей в строках (surface-base,
    // G22) всё равно должна собрать свой CSS.
    const skinClasses = [...new Set([
      ...Object.values(kits).flatMap((components) => skinClassList(components)),
      ...kitMerged.flatMap((defaults) => Object.values(expandSkinDefaults(defaults))).flatMap(
        (value) => typeof value === 'string' ? value.split(' ') : [],
      ),
    ].filter(Boolean))]

    // Локаль текстов компонентов: опечатка должна кричать, а не молча
    // оставлять русский. Неизвестное значение — базовый ru с warning'ом.
    const locale = skLocales.includes(options.locale ?? 'ru') ? options.locale ?? 'ru' : 'ru'
    if (locale !== options.locale) {
      logger.warn(
        `skob-ui: неизвестная локаль «${options.locale}» — используется базовая «ru». Поддерживаются: ${skLocales.join(', ')}`
      )
    }

    // 1. Компоненты: регистрация с префиксом (SkButton, SkSelect…)
    const components = walkComponents(componentsDir)
    for (const component of components) {
      addComponent({
        name: `${prefix}${toPascalCase(component.path)}`,
        filePath: component.file
      })
    }

    // 2. Автоимпорт composables (useSkSkin, setSkSkin…) и утилит пресетов
    //    (resolveButtonPt…) — поимённо; имена снимаются статическим разбором
    //    экспортов. addImportsDir здесь не работал никогда: скан Nuxt не
    //    включает node_modules (файлы отсеиваются ignore-паттернами проекта),
    //    и автоимпорты пака у потребителя молча не регистрировались.
    for (const dir of ['./runtime/composables', './runtime/utils']) {
      const dirPath = resolver.resolve(dir)
      for (const file of readdirSync(dirPath)) {
        if (!file.endsWith('.ts') || file.endsWith('.d.ts')) continue
        const filePath = resolver.resolve(dir, file)
        const names = extractExportNames(readFileSync(filePath, 'utf8'))
        if (names.length) {
          // элемент imports:extend — плоский { name, as, from }: групповая
          // форма { from, imports } хуком не разбирается (as/name теряются)
          addImports(names.map((name) => ({ name, as: name, from: filePath })))
        }
      }
    }

    // 3. Локаль — в runtimeConfig (для useSkLocale()); шкурка туда не
    //    попадает: public runtimeConfig уходит в payload каждой страницы.
    //    Готовые комплекты раздаёт бандл — виртуальный модуль ниже (3a).
    const publicConfig = nuxt.options.runtimeConfig.public as Record<string, unknown>
    publicConfig.skobUi = {
      ...(publicConfig.skobUi as Record<string, unknown> | undefined),
      locale
    }

    // 3a. Готовые комплекты — в бандл сервера и клиента (addTemplate,
    //     алиас #build/skob-ui/skins.mjs): useSkSkin() выбирает комплект по
    //     реактивному слагу, setSkSkin() переключает — резолва в рантайме нет.
    //     write: true — файл физически в buildDir: его импортирует и vite
    //     (клиент), и nitro (сервер), виртуальной раздачи им не нужно.
    addTemplate({
      filename: 'skob-ui/skins.mjs',
      write: true,
      getContents: () =>
        '// СГЕНЕРИРОВАНО модулем skob-ui при сборке: готовые комплекты шкурок\n' +
        '// (роли подставлены, строки — ванильный Tailwind). Пересоздаётся при\n' +
        '// каждом запуске dev/build — руками не править.\n' +
        `export const skSkinKits = ${JSON.stringify(kits)}\n`,
    })

    // 3b. Типы к skins.mjs — сосед skins.d.mts: без него TS потребителя
    //     выводит тип из JS-литерала (ключи только существующих комплектов,
    //     без индексной подписи) и useSkSkin() падает у него с TS7053.
    //     Полная механика — в docblock skinsDtsTemplate.
    addTemplate({
      filename: skinsDtsTemplate.filename,
      write: true,
      getContents: () => skinsDtsTemplate.contents,
    })

    // 4. TW3: content-путь на исходники пака — чтобы Tailwind увидел наши
    //    классы-строки. Никаких theme.extend и safelist: строки шкурки —
    //    ванильные классы, чей CSS собирает сам Tailwind потребителя.
    if (hasTw3Module(nuxt)) {
      // Хук 'tailwindcss:config' объявляет @nuxtjs/tailwindcss — его типов в devDeps
      // пака нет, поэтому имя хука приведено к параметру nuxt.hook.
      nuxt.hook('tailwindcss:config' as Parameters<typeof nuxt.hook>[0], (config: Tw3HookConfig) => {
        // content приходит и массивом, и объектом { files: [...] } (форма TW3)
        const skContent = `${runtimeDir}/**/*.{vue,ts,js}`
        if (Array.isArray(config.content)) {
          config.content.push(skContent)
        } else if (config.content && Array.isArray(config.content.files)) {
          config.content.files.push(skContent)
        } else {
          config.content = [skContent]
        }
        // классы резолвнутой шкурки — в safelist: конфиг потребителя их голов не видит
        if (skinClasses.length) {
          config.safelist = [...(config.safelist ?? []), ...skinClasses]
        }
      })
      warnIfTailwindModuleFirst(nuxt, 'skob-ui')
    }

    // 5. TW4: вколачивание @source на runtime-каталог в css потребителя
    nuxt.hook('vite:extendConfig', (config, ctx) => {
      if (!ctx || ctx.isClient !== true) {
        return
      }
      // plugins в типах Vite только для чтения — работаем через приведение
      const viteConfig = config as { plugins?: unknown[] }
      viteConfig.plugins = viteConfig.plugins ?? []
      viteConfig.plugins.push(createTw4InjectPlugin(runtimeDir, skinClasses))
    })

    // 6. Гарантировать обработку исходников пака сборщиком (SSR-бандл и пр.)
    nuxt.options.build.transpile.push('skob-ui')

    const readyCount = kitEntries.filter((entry) => entry.name in skinsRegistry).length
    logger.info(
      `skob-ui: префикс «${prefix}», компонентов: ${components.length}, ` +
      `шкурка: ${options.skinFile ? `файл ${options.skinFile}` : 'nuxt.config'}, ` +
      (options.baseSkinFile ? `база: ${options.baseSkinFile}, ` : '') +
      `готовых шкурок: ${readyCount}, своих шкурок: ${kitEntries.length - readyCount}, локаль: ${locale}`
    )
  }
})

/**
 * Хук tailwindcss:config работает, только если skob-ui стоит в modules
 * РАНЬШЕ @nuxtjs/tailwindcss (его setup уже отработал — хук не поймаем).
 */
function warnIfTailwindModuleFirst(nuxt: Nuxt, self: string): void {
  const modules = (nuxt.options.modules ?? []) as Array<unknown>
  const indexOf = (name: string) => modules.findIndex((m) =>
    (typeof m === 'string' && m === name) ||
    (Array.isArray(m) && m[0] === name)
  )
  const selfIdx = indexOf(self)
  const twIdx = indexOf('@nuxtjs/tailwindcss')
  if (selfIdx > -1 && twIdx > -1 && twIdx < selfIdx) {
    logger.warn(
      'skob-ui: модуль @nuxtjs/tailwindcss подключён раньше skob-ui — ' +
      'хук tailwindcss:config не сработает. Переставьте "skob-ui" в modules выше.'
    )
  }
}
