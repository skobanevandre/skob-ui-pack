/**
 * Рендер-тесты SkDropdownMenu: потолок высоты панели от пропа visibleItems,
 * механика как у SkSelect — max-height = visibleItems * 36 + 8 инлайном на
 * панели (строка 36px = py-2 пункта + строка текста, 8px = py-1 панели).
 * Инлайн-стиль доходит при любом pt: секция panel дополняет классы пресета
 * (конфликты решает tailwind-merge в пользу pt), а стиль панели инлайну не
 * родствен. Без пропа потолка нет — в стиле панели нет ни max-height,
 * ни overflow (в пресете панели скролла нет).
 * Окружение happy-dom — только у этого файла; приложения размонтируются
 * после каждого теста: панель с Transition дорендеривает отложенно, и её
 * патч по стёртому body падает на вставке узла.
 */
// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h, nextTick } from 'vue'
import type { App } from 'vue'
import { renderToString } from 'vue/server-renderer'
import SkDropdownMenu from '../src/runtime/components/dropdownMenu.vue'

const items = Array.from({ length: 8 }, (_, i) => ({ label: `Пункт ${i + 1}` }))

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
  const app = createApp(SkDropdownMenu, props)
  mounted.push(app)
  app.mount(host)
  return host
}

/** Открывает меню кликом по встроенному триггеру и возвращает панель из body */
async function openPanel(props: Record<string, unknown>): Promise<HTMLElement> {
  const host = mountClient(props)
  host.querySelector('button')!.click()
  await nextTick()
  await nextTick()
  const panel = document.body.querySelector<HTMLElement>('[role="menu"]')
  expect(panel, 'панель не открылась').toBeTruthy()
  return panel!
}

describe('SkDropdownMenu: visibleItems — потолок высоты панели', () => {
  it('SSR: проп не мешает рендеру триггера (панель на сервере закрыта)', async () => {
    const html = await renderToString(h(SkDropdownMenu, { items, visibleItems: 3 }))
    expect(html).toContain('aria-haspopup="menu"')
    expect(html).not.toContain('role="menu"')
    expect(html).not.toContain('max-height')
  })

  it('без пропа — в стиле панели нет ни max-height, ни overflow', async () => {
    const panel = await openPanel({ items })
    const style = panel.getAttribute('style') ?? ''
    expect(style).not.toContain('max-height')
    expect(style).not.toContain('overflow')
  })

  it('visibleItems=3 — инлайн max-height: 116px (3·36+8) и внутренний скролл', async () => {
    const panel = await openPanel({ items, visibleItems: 3 })
    const style = panel.getAttribute('style') ?? ''
    expect(style).toContain('max-height: 116px')
    expect(style).toContain('overflow-y: auto')
  })

  it('visibleItems=5 — формула та же: 188px (5·36+8)', async () => {
    const panel = await openPanel({ items, visibleItems: 5 })
    expect(panel.getAttribute('style')).toContain('max-height: 188px')
  })

  it('разделитель считается строкой наравне с пунктами: 4 записи — 4·36+8', async () => {
    const withSeparator = [...items.slice(0, 2), { separator: true }, ...items.slice(2, 4)]
    const panel = await openPanel({ items: withSeparator, visibleItems: 4 })
    expect(panel.getAttribute('style')).toContain('max-height: 152px')
  })

  it('pt panel со своим классом лимит не теряет: max-height остаётся, пресет сохраняется', async () => {
    const panel = await openPanel({ items, visibleItems: 3, pt: { panel: { class: 'w-64' } } })
    expect(panel.getAttribute('style')).toContain('max-height: 116px')
    expect(panel.classList.contains('w-64'), 'класс pt не применился').toBe(true)
    expect(panel.classList.contains('min-w-[180px]'), 'пресет панели стёрт').toBe(true)
  })
})
