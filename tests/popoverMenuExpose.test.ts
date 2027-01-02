/**
 * Рендер-тесты exposed-методов open / close / toggle у SkPopover и
 * SkDropdownMenu: программное управление идёт через те же внутренние
 * функции, что и клик по триггеру / клик мимо / Escape (панель закрывается,
 * слушатели снимаются). Внешнее неуправляемое поведение (клик по триггеру,
 * клик мимо, Escape, guard disabled) не меняется. Окружение happy-dom —
 * только у этого файла; приложения размонтируются до очистки body.
 */
// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import type { App, Component } from 'vue'
import SkPopover from '../src/runtime/components/popover.vue'
import SkDropdownMenu from '../src/runtime/components/dropdownMenu.vue'

interface ExposedBox {
  open: () => void
  close: (refocus?: boolean) => void
  toggle: () => void
}

const mounted: App[] = []

afterEach(() => {
  for (const app of mounted) app.unmount()
  mounted.length = 0
  document.body.innerHTML = ''
})

async function flush(): Promise<void> {
  await nextTick()
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 30))
  await nextTick()
}

function mountWithRef(Comp: Component, props: Record<string, unknown>, slots?: Record<string, () => unknown>) {
  const box = ref<ExposedBox | null>(null)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const Root = defineComponent({
    setup() {
      return () => h(Comp, { ...props, ref: box }, slots)
    },
  })
  const app = createApp(Root)
  mounted.push(app)
  app.mount(host)
  return { host, box }
}

describe('SkPopover: defineExpose open / close / toggle', () => {
  const popoverSlots = {
    default: () => h('button', { type: 'button', id: 'pop-trigger' }, 'Триггер'),
    content: () => h('div', { id: 'pop-content' }, 'Содержимое'),
  }

  it('open() открывает панель, close() закрывает, toggle() переключает (не нужна смена :key)', async () => {
    const { box } = mountWithRef(SkPopover, {}, popoverSlots)
    await flush()
    expect(document.querySelector('#pop-content')).toBeNull()

    box.value!.open()
    await flush()
    expect(document.querySelector('#pop-content')).toBeTruthy()
    expect(document.querySelector('[aria-controls]')?.getAttribute('aria-expanded')).toBe('true')

    box.value!.close()
    await flush()
    expect(document.querySelector('#pop-content')).toBeNull()

    box.value!.toggle()
    await flush()
    expect(document.querySelector('#pop-content')).toBeTruthy()

    box.value!.toggle()
    await flush()
    expect(document.querySelector('#pop-content')).toBeNull()
  })

  it('close() снимает window-обработчики, а после open() клик мимо и Escape работают по-прежнему', async () => {
    const { box } = mountWithRef(SkPopover, {}, popoverSlots)
    box.value!.open()
    await flush()
    box.value!.close()
    await flush()

    // После закрытия события window панель не трогают (слушатели сняты close)
    window.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await flush()
    expect(document.querySelector('#pop-content')).toBeNull()

    // Снова открываем программно — закрывается кликом мимо
    box.value!.open()
    await flush()
    expect(document.querySelector('#pop-content')).toBeTruthy()
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await flush()
    expect(document.querySelector('#pop-content')).toBeNull()

    // И Escape
    box.value!.open()
    await flush()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await flush()
    expect(document.querySelector('#pop-content')).toBeNull()
  })

  it('open() уважает disabled, повторный клик по триггеру закрывает (прежнее поведение)', async () => {
    const { host, box } = mountWithRef(SkPopover, { disabled: true }, popoverSlots)
    box.value!.open()
    await flush()
    expect(document.querySelector('#pop-content')).toBeNull()

    // Без disabled — открывается и закрывается кликом по обёртке триггера
    const live = mountWithRef(SkPopover, {}, popoverSlots)
    live.host.querySelector('span')!.click()
    await flush()
    expect(document.querySelector('#pop-content')).toBeTruthy()
    live.host.querySelector('span')!.click()
    await flush()
    expect(document.querySelector('#pop-content')).toBeNull()
    expect(host.querySelector('#pop-trigger')).toBeTruthy()
  })
})

describe('SkDropdownMenu: defineExpose open / close / toggle', () => {
  const items = [{ label: 'Открыть' }, { label: 'Удалить' }]

  it('open() открывает role="menu" и фокусирует первый пункт, close() закрывает без переноса фокуса', async () => {
    const { host, box } = mountWithRef(SkDropdownMenu, { items })
    expect(document.querySelector('[role="menu"]')).toBeNull()

    box.value!.open()
    await flush()
    expect(document.querySelector('[role="menu"]')).toBeTruthy()
    expect(host.querySelector('[aria-haspopup="menu"]')?.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement?.textContent).toContain('Открыть')

    box.value!.close()
    await flush()
    expect(document.querySelector('[role="menu"]')).toBeNull()
    expect(host.querySelector('[aria-haspopup="menu"]')?.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement?.closest('[role="menu"]')).toBeNull()
  })

  it('toggle() открывает и закрывает; неуправляемые клик по триггеру, клик мимо и Escape работают', async () => {
    const { host, box } = mountWithRef(SkDropdownMenu, { items })
    box.value!.toggle()
    await flush()
    expect(document.querySelector('[role="menu"]')).toBeTruthy()
    box.value!.toggle()
    await flush()
    expect(document.querySelector('[role="menu"]')).toBeNull()

    // Клик по встроенной кнопке триггера
    host.querySelector('button')!.click()
    await flush()
    expect(document.querySelector('[role="menu"]')).toBeTruthy()

    // Клик мимо
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flush()
    expect(document.querySelector('[role="menu"]')).toBeNull()

    // Открыли программно — закрыли Escape в панели с возвратом фокуса на триггер
    box.value!.open()
    await flush()
    document.querySelector('[role="menu"]')!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    )
    await flush()
    expect(document.querySelector('[role="menu"]')).toBeNull()
  })
})
