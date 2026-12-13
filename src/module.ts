/**
 * @file src/module.ts
 * skob-ui — Nuxt-модуль.
 *
 * Что делает:
 * 1. регистрирует компоненты из runtime/components с опцией префикса (`Sk` по умолчанию);
 * 2. подключает автоимпорт composables и resolve-функций пресетов;
 * 3. собирает готовые комплекты шкурки при сборке приложения (правило сборки
 *    шкурки): активную (дефолтная + патч `skin`/`skinFile`) и каждую готовую
 *    из опции `skins` — и раздаёт их рантайму бандлом (виртуальный модуль
 *    `#build/skob-ui/skins.mjs`, addTemplate), а не через runtimeConfig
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
  /** Слаги готовых шкурок из skSkins для переключения на лету (`setSkSkin`): их комплекты собираются на сборке и едут в бандле. */
  skins?: string[]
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
    // Активная шкурка валидируется целиком: недостающие слоты полной шкурки
    // (NOT NULL) — ошибка сборки потребителя, не молчаливый пропуск.
    const mergedSkin = patchSkin(defaultSkin, knownSkin)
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
    // сборки шкурки): 'default' — активная шкурка (дефолтная + патч
    // потребителя), остальные — слаги из опции `skins` (реестр skSkins).
    // В рантайме комплекты только выбираются (setSkSkin), резолва после
    // показа страницы нет. Опечатка в слаге — ошибка сборки, а не пустой CSS.
    const skinsRegistry = skSkins as Record<string, SkSkinPatch>
    const kitSlugs: string[] = []
    for (const slug of options.skins ?? []) {
      if (typeof slug !== 'string') {
        throw new Error(`skob-ui: опция skins принимает слаги готовых шкурок (строки), получен элемент типа ${typeof slug}`)
      }
      if (!(slug in skinsRegistry)) {
        throw new Error(`skob-ui: в опции skins неизвестная шкурка «${slug}». Готовые шкурки: ${Object.keys(skinsRegistry).join(', ')}`)
      }
      if (!kitSlugs.includes(slug)) kitSlugs.push(slug)
    }
    const kits: Record<string, SkSkinKitComponents> = { default: buildSkinKit(knownSkin) }
    const kitMerged: Array<Record<string, string>> = [mergedSkin.defaults]
    for (const slug of kitSlugs) {
      const merged = patchSkin(defaultSkin, skinsRegistry[slug])
      const kitCheck = validateSkin(merged, { requireAll: true })
      if (kitCheck.errors.length) {
        throw new Error(`skob-ui: готовая шкурка «${slug}» некорректна:\n- ${kitCheck.errors.join('\n- ')}`)
      }
      kits[slug] = buildSkinKit(skinsRegistry[slug])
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

    logger.info(
      `skob-ui: префикс «${prefix}», компонентов: ${components.length}, ` +
      `шкурка: ${options.skinFile ? `файл ${options.skinFile}` : 'nuxt.config'}, ` +
      `готовых шкурок: ${kitSlugs.length}, локаль: ${locale}`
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
