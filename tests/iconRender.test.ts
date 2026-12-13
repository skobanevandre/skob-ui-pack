/**
 * Рендер-тесты SkIcon: наследование attrs — class снаружи доходит до svg.
 * Корень шаблона — условный: две ветки v-if/v-else-if (stroke-иконки реестра
 * и файловые из registerSkIcons). Между ветками не должно быть узлов:
 * HTML-комментарий компилятор переносит внутрь следующей ветки, ветка
 * становится фрагментом — и SSR-кодген перестаёт наследовать attrs на svg.
 * На клиенте runtime это компенсирует (filterSingleRoot пропускает
 * comment-vnode при поиске одно-узлового корня), поэтому client-кейсы
 * зелёные даже с комментарием — ловят они регрессию, а не этот баг.
 *
 * SSR-кейс проверяется на настоящем ssr-кодгене: шаблон icon.vue
 * компилируется с ssr: true и отдаётся в renderToString — как это делает
 * Nuxt на сервере. Обычный renderToString компонента не годится: в тестовой
 * сборке у .vue нет ssrRender (plugin-vue собирает только клиентский рендер),
 * и renderToString уходит в клиентский путь. Компилятор — @vue/compiler-sfc,
 * транзитивная зависимость через @vitejs/plugin-vue (devDependency пака).
 * Окружение happy-dom — только у этого файла; приложения размонтируются
 * после каждого теста, как в dropdownMenuRender.test.ts.
 */
// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { compileTemplate, parse } from '@vue/compiler-sfc'
import { computed, createApp, defineComponent, h } from 'vue'
import * as VueModule from 'vue'
import type { App, Component } from 'vue'
import { renderToString } from 'vue/server-renderer'
import * as VueSSR from 'vue/server-renderer'
import SkIcon from '../src/runtime/components/icon.vue'
import { getSkIconDef, registerSkIcons } from '../src/runtime/utils/skIcons'

const RAW_SVG = '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" fill="currentColor"/></svg>'

// Файловая ветка — по имени, которого нет во встроенном реестре
registerSkIcons({ testRawIcon: RAW_SVG })

/** Смонтированные приложения — afterEach размонтирует их до очистки body */
const mounted: App[] = []

afterEach(() => {
  for (const app of mounted) app.unmount()
  mounted.length = 0
  document.body.innerHTML = ''
})

function mountClient(props: Record<string, unknown>): HTMLElement {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = createApp(SkIcon, props)
  mounted.push(app)
  app.mount(host)
  return host
}

/** class корневого svg — строкой: у SVGElement в happy-dom берём атрибут */
function svgClass(host: HTMLElement): string {
  return host.querySelector('svg')?.getAttribute('class') ?? ''
}

/**
 * Компонент с настоящим ssr-кодгеном шаблона icon.vue и реестровой логикой
 * SkIcon. Код компиляции — ESM-модуль с импортами из «vue» и
 * «vue/server-renderer»: импорты подменяются на деструктуру пространств
 * имён, ssrRender достаётся из тела модуля.
 */
function buildSsrIcon(): Component {
  // cwd в vitest — корень пака (рядом с vitest.config.ts)
  const { descriptor } = parse(
    readFileSync(resolve(process.cwd(), 'src/runtime/components/icon.vue'), 'utf8'),
    { filename: 'icon.vue' },
  )
  const { code } = compileTemplate({
    source: descriptor.template!.content,
    filename: 'icon.vue',
    id: 'icon-test',
    ssr: true,
    cssVars: [],
  })
  const body = code
    // импорт-синтаксис переименований (X as Y) в деструктуре — это «X: Y»
    .replace(/^import\s*\{([^}]+)\}\s*from\s*"vue";?\s*$/m, (_, names: string) => `const {${names.replace(/\bas\b/g, ':')}} = vue;`)
    .replace(/^import\s*\{([^}]+)\}\s*from\s*"vue\/server-renderer";?\s*$/m, (_, names: string) => `const {${names.replace(/\bas\b/g, ':')}} = vueSSR;`)
    .replace(/^export\s+/m, '')
  const ssrRender = new Function('vue', 'vueSSR', `${body}\nreturn ssrRender`)(VueModule, VueSSR)

  return defineComponent({
    props: { name: { type: String, required: true } },
    setup(props) {
      const def = computed(() => getSkIconDef(props.name))
      return { def }
    },
    ssrRender,
  })
}

describe('SkIcon: class снаружи доходит до svg', () => {
  it('клиент: встроенная stroke-иконка получает class', () => {
    const host = mountClient({ name: 'check', class: 'test-class' })
    expect(host.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 24 24')
    expect(svgClass(host), 'класс не дошёл до svg').toContain('test-class')
  })

  it('клиент: файловая иконка (registerSkIcons, raw svg) получает class', () => {
    const host = mountClient({ name: 'testRawIcon', class: 'test-class' })
    expect(host.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 20 20')
    expect(svgClass(host), 'класс не дошёл до svg').toContain('test-class')
  })

  it('SSR (ssr-кодген): встроенная stroke-иконка получает class', async () => {
    const html = await renderToString(h(buildSsrIcon(), { name: 'check', class: 'test-class' }))
    // stroke="currentColor" — маркер stroke-ветки (в ssr-кодгене ключи статик-
    // атрибутов лоукасятся, регистр viewBox проверять нельзя)
    expect(html).toContain('stroke="currentColor"')
    expect(html).toContain('class="test-class"')
  })

  it('SSR (ssr-кодген): файловая иконка получает class', async () => {
    const html = await renderToString(h(buildSsrIcon(), { name: 'testRawIcon', class: 'test-class' }))
    // fill="currentColor" круга из raw-svg — маркер файловой ветки
    expect(html).toContain('fill="currentColor"')
    expect(html).toContain('class="test-class"')
  })
})
