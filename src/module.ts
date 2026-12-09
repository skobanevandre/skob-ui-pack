/**
 * @file src/module.ts
 * skob-ui — Nuxt-модуль.
 *
 * Что делает:
 * 1. регистрирует компоненты из runtime/components с опцией префикса (`Sk` по умолчанию);
 * 2. подключает автоимпорт composables и утилит пресетов;
 * 3. TW3 (@nuxtjs/tailwindcss): вколачивает токены темы (tokens.css) в начало css
 *    приложения и через хук tailwindcss:config добавляет content-пути пака
 *    и theme.extend с цветами темы (сериализуемые строки — HMR сохраняется);
 * 4. TW4 (@tailwindcss/vite): вколачивает `@import "skob-ui/theme.css"` + `@source`
 *    в css потребителя сразу после `@import "tailwindcss"` — из него же приходят
 *    CSS-переменные темы;
 * 5. передаёт глобальную тему (опция `theme` или файл `themeFile`) и локаль
 *    текстов компонентов (опция `locale`) в runtimeConfig — useSkTheme()
 *    и useSkLocale(); компоненты учитывают их сами.
 */
import { readdirSync, existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { relative, resolve, dirname } from 'node:path'
import {
  addComponent,
  addImportsDir,
  createResolver,
  defineNuxtModule,
  logger
} from '@nuxt/kit'
import type { Nuxt } from '@nuxt/schema'
import { skTw3Extend } from './theme/tw3Extend'
import { loadThemeFile, mergeTheme } from './theme/loader'
import { skThemeComponents, type SkThemeConfig } from './theme/types'
import type { SkLocale } from './runtime/locales/types'

/** Локали пака — для проверки опции `locale` на опечатки. */
const skLocales: readonly SkLocale[] = ['ru', 'en']

export interface ModuleOptions {
  /** Префикс имён компонентов: `SkButton` при `Sk`. */
  prefix?: string
  /** Подключать токены дефолтной темы (tokens.css) для Tailwind 3. Tailwind 4 получает их из theme.css. */
  tokens?: boolean
  /** Глобальная тема (уровень 2): классы секций поверх пресетов, по компонентам. */
  theme?: SkThemeConfig
  /** Файл глобальной темы (`export default { ... } satisfies SkThemeConfig`), путь от корня проекта. Инлайн `theme` поверх файла. */
  themeFile?: string
  /** Локаль текстов компонентов (`'ru' | 'en'`), default `'ru'`. Переключение на лету — `useSkLocale().locale.value`. */
  locale?: SkLocale
}

declare module '@nuxt/schema' {
  interface PublicRuntimeConfig {
    skobUi?: { theme?: SkThemeConfig; locale?: SkLocale }
  }
}

/** Минимальная форма tailwind-конфига, доступная в хуке tailwindcss:config. */
interface Tw3HookConfig {
  content?: string[] | { files?: string[] }
  theme?: { extend?: Record<string, unknown> }
  safelist?: string[]
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Ключ компонента из SkThemeConfig? (проверка глобальной темы на опечатки) */
function isKnownComponent(key: string): key is (typeof skThemeComponents)[number] {
  return (skThemeComponents as readonly string[]).includes(key)
}

/**
 * Глубокое слияние «theirs поверх defaults»: листовые значения theirs выигрывают,
 * отсутствующие добираются из defaults. Массивы и примитивы theirs заменяют целиком.
 */
function mergeDefaults(
  theirs: unknown,
  defaults: unknown
): unknown {
  if (!isPlainObject(theirs) || !isPlainObject(defaults)) {
    return theirs !== undefined && theirs !== null ? theirs : defaults
  }
  const out: Record<string, unknown> = { ...defaults }
  for (const [key, value] of Object.entries(theirs)) {
    out[key] = mergeDefaults(value, defaults[key])
  }
  return out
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
 * Все классы глобальной темы одним списком — без дублей, по секциям.
 * Классы из опции модуля живут в nuxt.config.ts, который Tailwind 4
 * не сканирует, — поэтому модуль сдал их в safelist сам: TW4 через
 * @source inline, TW3 через config.safelist.
 */
function themeClassList(theme: SkThemeConfig): string[] {
  const out: string[] = []
  for (const sections of Object.values(theme)) {
    if (!sections || typeof sections !== 'object') {
      continue
    }
    for (const classes of Object.values(sections)) {
      if (typeof classes === 'string' && classes.trim()) {
        out.push(classes.trim())
      }
    }
  }
  return [...new Set(out.join(' ').split(/\s+/))].filter(Boolean)
}

/**
 * Vite-плагин для TW4-проектов: вколачивает импорт темы пака, @source
 * на runtime-пак и safelist классов глобальной темы сразу после
 * `@import "tailwindcss"` в css потребителя.
 * Без этого TW4 не знает про классы в node_modules и не видит наших theme-переменных.
 *
 * Хук load, а не transform: @tailwindcss/vite компилирует css своим
 * transform-хуком (тоже enforce:pre, но раньше в массиве плагинов), и transform
 * получил бы уже скомпилированный вывод. load выполняется до всех transform.
 *
 * Экспортирована для тестов (tests/module.test.ts).
 */
export function createTw4InjectPlugin(runtimeDir: string, themeClasses: string[]) {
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
      // упоминание импорта темы в /* … */ — это текст, а не существующий
      // импорт (G11: у потребителя из-за такого комментария тема не
      // приезжала вовсе — молча). Маскированный код служит и для замены:
      // живой @import "tailwindcss" внутри закомментированного блока тоже
      // не примется за точку инжекции. Плейсхолдеры восстанавливаются
      // байт-в-байт, комментарии потребителя не трогаются.
      const comments: string[] = []
      const masked = code.replace(/\/\*[\s\S]*?\*\//g, (m) => {
        comments.push(m)
        return `\u0000${comments.length - 1}\u0000`
      })
      const importRe = /^(\s*@import\s+["']tailwindcss(?:\/[^"']*)?["'][^;]*;)/m
      // наш импорт мог прийти и с одинарными кавычками — считаем дублем обе формы
      const themeImportRe = /@import\s+["']skob-ui\/theme\.css["']/
      const hasTailwindImport = importRe.test(masked)
      const hasThemeImport = themeImportRe.test(masked)
      if (!hasTailwindImport) {
        return null
      }
      if (hasThemeImport) {
        // пропуск инжекции не молчит: у потребителя должен быть след,
        // почему тема приехала из его кода, а не из модуля
        logger.warn(
          `skob-ui: импорт темы «skob-ui/theme.css» в ${file} уже есть — инжекция пропущена.`
        )
        return null
      }
      const rel = relative(dirname(file), runtimeDir).replace(/\\/g, '/')
      const relPath = rel.startsWith('.') ? rel : `./${rel}`
      // классы theme-опции — в safelist: nuxt.config.ts Tailwind не сканирует
      const safelist = themeClasses.length
        ? `\n@source inline("${themeClasses.join(' ').replace(/["\\]/g, ' ')}");`
        : ''
      const injection = `@import "skob-ui/theme.css";\n@source "${relPath}";${safelist}`
      return masked.replace(importRe, `$1\n${injection}`)
        // \u0000 в плейсхолдере — осознанно: NUL не встречается в исходном css,
        // поэтому маска не спутается с содержимым комментария (G11)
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
    tokens: true,
    theme: {},
    locale: 'ru'
  },
  async setup(options, nuxt) {
    const resolver = createResolver(import.meta.url)
    const prefix = options.prefix || 'Sk'
    const runtimeDir = resolver.resolve('./runtime')
    const componentsDir = resolver.resolve('./runtime/components')

    // Глобальная тема (уровень 2): файл темы + инлайн поверх него.
    // Грузится в setup, а не в рантайме: классы темы должны попасть
    // в safelist TW3 и @source inline TW4 до сборки CSS.
    let theme: SkThemeConfig = options.theme ?? {}
    if (options.themeFile) {
      const filePath = resolve(nuxt.options.rootDir, options.themeFile)
      theme = mergeTheme(theme, await loadThemeFile(filePath, nuxt.options.rootDir))
      // правка файла перезапускает dev-сервер, как правка nuxt.config
      nuxt.options.watch.push(filePath)
    }
    // опечатка в ключе компонента должна кричать, а не молча ничего не делать
    const unknownComponents = Object.keys(theme).filter((key) => !isKnownComponent(key))
    if (unknownComponents.length) {
      logger.warn(
        `skob-ui: глобальная тема содержит неизвестные компоненты: ${unknownComponents.join(', ')} — пропущены. ` +
        `Известные: ${skThemeComponents.join(', ')}`
      )
    }
    const knownTheme = Object.fromEntries(
      Object.entries(theme).filter(([key]) => isKnownComponent(key))
    ) as SkThemeConfig
    const themeClasses = themeClassList(knownTheme)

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

    // 2. Автоимпорт composables (useSkTheme) и утилит пресетов (passThrough)
    addImportsDir(resolver.resolve('./runtime/composables'))
    addImportsDir(resolver.resolve('./runtime/utils'))

    // 3. TW3: токены темы в начало css проекта — чтобы свои переопределения
    //    в css потребителя всегда побеждали. TW4 не трогаем: переменные
    //    приносит tw4.css (@theme), а :root-файл перекрыл бы @theme-оверрайды.
    if (options.tokens !== false && hasTw3Module(nuxt)) {
      nuxt.options.css.unshift(resolver.resolve('./theme/tokens.css'))
    }

    // 4. Глобальная тема (уровень 2) и локаль — в runtimeConfig
    //    (для useSkTheme() и useSkLocale())
    const publicConfig = nuxt.options.runtimeConfig.public as Record<string, unknown>
    publicConfig.skobUi = {
      ...(publicConfig.skobUi as Record<string, unknown> | undefined),
      theme: { ...knownTheme },
      locale
    }

    // 5. TW3: content-пути пака + theme.extend (только сериализуемые строки)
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
      const theme = (config.theme ??= {})
      theme.extend ??= {}
      for (const [key, defaults] of Object.entries(skTw3Extend)) {
        theme.extend[key] = mergeDefaults(theme.extend[key], defaults)
      }
      // классы theme-опции — в safelist: конфиг потребителя Tailwind не сканирует
      if (themeClasses.length) {
        config.safelist = [...(config.safelist ?? []), ...themeClasses]
      }
    })
    warnIfTailwindModuleFirst(nuxt, 'skob-ui')

    // 6. TW4: вколачивание импорта темы, @source и safelist темы в css потребителя
    nuxt.hook('vite:extendConfig', (config, ctx) => {
      if (!ctx || ctx.isClient !== true) {
        return
      }
      // plugins в типах Vite только для чтения — работаем через приведение
      const viteConfig = config as { plugins?: unknown[] }
      viteConfig.plugins = viteConfig.plugins ?? []
      viteConfig.plugins.push(createTw4InjectPlugin(runtimeDir, themeClasses))
    })

    // 7. Гарантировать обработку исходников пака сборщиком (SSR-бандл и пр.)
    nuxt.options.build.transpile.push('skob-ui')

    logger.info(
      `skob-ui: префикс «${prefix}», компонентов: ${components.length}, ` +
      `токены: ${options.tokens !== false ? 'да' : 'нет'}, ` +
      `тема: ${options.themeFile ? `файл ${options.themeFile}` : 'nuxt.config'}, ` +
      `локаль: ${locale}`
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
