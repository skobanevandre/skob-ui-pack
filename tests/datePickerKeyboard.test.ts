/**
 * Клавиатура SkDatePicker (ревью 0.9.11): в календарь можно попасть с
 * клавиатуры — ↓ в поле открывает панель и ставит фокус на выбранный день,
 * Escape в панели закрывает её и возвращает фокус в поле, стрелка за краем
 * сетки листает месяц с сохранением клетки, PageUp/PageDown листают месяц
 * (Shift — год), уход фокуса в элемент вне поля и панели закрывает.
 * У дней — aria-label с полной датой для скринридера.
 * Окружение happy-dom — только у этого файла.
 */
// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { createApp, nextTick } from 'vue'
import type { App } from 'vue'
import SkDatePicker from '../src/runtime/components/datePicker.vue'

const MODEL = '2026-03-17'

async function flush(): Promise<void> {
  await nextTick()
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  // requestAnimationFrame в happy-dom — это setImmediate; порядок setTimeout и
  // setImmediate в Node не гарантирован, поэтому ждём и check-фазу — иначе
  // Transition leave иногда не успевает убрать панель до первого ассерта
  await new Promise((resolve) => setImmediate(resolve))
  await new Promise((resolve) => setTimeout(resolve, 0))
}

/** Активный экземпляр: следующий тест размонтирует его до чистки body, иначе подвисший рендер патчит вычищенное дерево */
let mountedApp: App | null = null

async function mountPicker(): Promise<HTMLElement> {
  mountedApp?.unmount()
  document.body.innerHTML = ''
  const host = document.createElement('div')
  document.body.appendChild(host)
  mountedApp = createApp(SkDatePicker, { modelValue: MODEL })
  mountedApp.mount(host)
  await flush()
  return host
}

const input = (host: HTMLElement): HTMLInputElement => host.querySelector('input')!

/** Открыть календарь с клавиатуры (↓ в поле) и дождаться фокуса в сетке */
async function openWithKeyboard(host: HTMLElement): Promise<void> {
  input(host).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
  await flush()
  await flush()
}

/** Клетки сетки дней — единственные кнопки панели с явным tabindex */
const dayButtons = (): HTMLButtonElement[] =>
  [...document.body.querySelectorAll('button[tabindex]')] as HTMLButtonElement[]

const pressKey = (element: Element, key: string, modifiers: KeyboardEventInit = {}): void =>
  element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...modifiers }))

describe('SkDatePicker: клавиатура', () => {
  it('↓ в поле открывает календарь и ставит фокус на выбранный день', async () => {
    const host = await mountPicker()
    expect(dayButtons()).toHaveLength(0)
    await openWithKeyboard(host)
    const buttons = dayButtons()
    expect(buttons).toHaveLength(42)
    const selected = buttons.find((b) => b.textContent?.trim() === '17')
    expect(selected).toBeTruthy()
    expect(document.activeElement).toBe(selected)
    expect(document.activeElement?.getAttribute('aria-label')).toBe('17 марта 2026')
  })

  it('Escape в панели закрывает её и возвращает фокус в поле', async () => {
    const host = await mountPicker()
    await openWithKeyboard(host)
    pressKey(document.activeElement!, 'Escape')
    await flush()
    expect(dayButtons()).toHaveLength(0)
    expect(document.activeElement).toBe(input(host))
  })

  it('стрелка влево от края сетки листает месяц, фокус остаётся на клетке', async () => {
    const host = await mountPicker()
    await openWithKeyboard(host)
    dayButtons()[0]!.focus()
    await flush()
    pressKey(dayButtons()[0]!, 'ArrowLeft')
    await flush()
    await flush()
    expect(document.body.textContent).toContain('Февраль 2026')
    expect(dayButtons()).toHaveLength(42)
    expect(document.activeElement).toBe(dayButtons()[0])
  })

  it('PageUp/PageDown листают месяц, Shift+PageUp/PageDown — год', async () => {
    const host = await mountPicker()
    await openWithKeyboard(host)
    pressKey(document.activeElement!, 'PageDown')
    await flush()
    await flush()
    expect(document.body.textContent).toContain('Апрель 2026')
    pressKey(document.activeElement!, 'PageUp')
    await flush()
    await flush()
    expect(document.body.textContent).toContain('Март 2026')
    pressKey(document.activeElement!, 'PageUp', { shiftKey: true })
    await flush()
    await flush()
    expect(document.body.textContent).toContain('Март 2025')
  })

  it('уход фокуса в элемент вне поля и панели закрывает календарь', async () => {
    const host = await mountPicker()
    const outside = document.createElement('button')
    document.body.appendChild(outside)
    await openWithKeyboard(host)
    expect(dayButtons()).toHaveLength(42)
    outside.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    await flush()
    expect(dayButtons()).toHaveLength(0)
  })

  it('aria-label дней — полная дата, у клеток соседнего месяца свой месяц', async () => {
    const host = await mountPicker()
    await openWithKeyboard(host)
    const labels = dayButtons().map((b) => b.getAttribute('aria-label'))
    expect(labels).toContain('17 марта 2026')
    // март 2026 начинается с воскресенья, сетка стартует с понедельника 23 февраля
    expect(labels[0]).toBe('23 февраля 2026')
    expect(labels[41]).toBe('5 апреля 2026')
  })
})
