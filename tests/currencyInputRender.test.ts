/**
 * Рендер-тесты SkCurrencyInput (happy-dom):
 * type="text" + inputmode="decimal", модель строго целые копейки (number ≥ 0)
 * или null (никогда рубли-дроби, строки или 0 вместо пустоты), фильтр 2 знаков
 * дроби и запятая/точка без переписывания разделителя на лету, внешняя запись
 * модели 24999 → «249,99», отсутствие клэмпа min/max (в копейках) на лету и
 * целочисленный клэмп + формат «249,90» / «5,00» на blur и Enter, одиночные
 * blur / press-enter у потребителя, очистка крестиком (null и один clear),
 * проброс визуальных пропсов, pt SkInputPt и игнор внешних type/decimals.
 */
// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import type { App } from 'vue'
import SkCurrencyInput from '../src/runtime/components/currencyInput.vue'

const mounted: App[] = []

afterEach(() => {
  for (const app of mounted) app.unmount()
  mounted.length = 0
  document.body.innerHTML = ''
})

async function flush(): Promise<void> {
  await nextTick()
  await nextTick()
}

function mountCurrency(initial: number | null = null, extraProps: Record<string, unknown> = {}) {
  const model = ref<number | null>(initial)
  const updates: Array<number | null> = []
  const order: string[] = []
  const onBlur = vi.fn(() => { order.push('blur') })
  const onPressEnter = vi.fn(() => { order.push('press-enter') })
  const onClear = vi.fn(() => { order.push('clear') })
  const host = document.createElement('div')
  document.body.appendChild(host)
  const Root = defineComponent({
    setup() {
      const { __slot, ...rest } = extraProps
      const slots = __slot ? { default: () => __slot } : undefined
      return () =>
        h(SkCurrencyInput, {
          ...rest,
          modelValue: model.value,
          'onUpdate:modelValue': (v: number | null) => {
            updates.push(v)
            order.push('update')
            model.value = v
          },
          onBlur,
          onPressEnter,
          onClear,
        }, slots)
    },
  })
  const app = createApp(Root)
  mounted.push(app)
  app.mount(host)
  const input = host.querySelector('input')!
  return { host, input, model, updates, order, onBlur, onPressEnter, onClear }
}

async function typeRaw(input: HTMLInputElement, raw: string, caret: number = raw.length): Promise<void> {
  input.focus()
  input.value = raw
  input.setSelectionRange(caret, caret)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

async function pasteText(input: HTMLInputElement, clipboard: string, start: number, end = start): Promise<Event> {
  input.focus()
  input.setSelectionRange(start, end)
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', {
    value: { getData: (type: string) => (type === 'text' ? clipboard : '') },
  })
  input.dispatchEvent(event)
  await flush()
  return event
}

function keydown(input: HTMLInputElement, key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  input.dispatchEvent(event)
  return event
}

async function pressEnter(input: HTMLInputElement): Promise<void> {
  keydown(input, 'Enter', { code: 'Enter' })
  await flush()
}

describe('SkCurrencyInput: рендер, внешняя модель в копейках и формат на экране', () => {
  it('рендерит type="text" с inputmode="decimal", modelValue=24999 показывает «249,99» (копейки в модели)', () => {
    const f = mountCurrency(24999)
    expect(f.input.type).toBe('text')
    expect(f.input.getAttribute('inputmode')).toBe('decimal')
    expect(f.input.value).toBe('249,99')
    expect(f.model.value).toBe(24999)
  })

  it('внешняя запись модели форматирует текст запятой и ровно двумя знаками, null — пустой строкой', async () => {
    const f = mountCurrency(null)
    f.model.value = 24999
    await flush()
    expect(f.input.value).toBe('249,99')

    f.model.value = 100
    await flush()
    expect(f.input.value).toBe('1,00')

    f.model.value = 500
    await flush()
    expect(f.input.value).toBe('5,00')

    f.model.value = 1
    await flush()
    expect(f.input.value).toBe('0,01')

    f.model.value = 0
    await flush()
    expect(f.input.value).toBe('0,00')

    f.model.value = null
    await flush()
    expect(f.input.value).toBe('')
  })

  it('не принимает потребительские type и decimals для смены режима', async () => {
    const f = mountCurrency(null, { type: 'number', decimals: 4 })
    expect(f.input.type).toBe('text')
    await typeRaw(f.input, '1,2345')
    expect(f.input.value).toBe('1,23')
    expect(f.model.value).toBe(123)
  })
})

describe('SkCurrencyInput: ввод с запятой/точкой эмитит целые копейки без float', () => {
  it('элементы ввода с запятой и точкой уходят целыми копейками, разделитель на лету не переписывается', async () => {
    const f = mountCurrency(null)

    await typeRaw(f.input, '249,9', 5)
    expect(f.model.value).toBe(24990)
    expect(Number.isInteger(f.model.value)).toBe(true)
    expect(f.input.value).toBe('249,9') // разделитель и формат пользователя на лету не трогаем

    await typeRaw(f.input, '249,99', 6)
    expect(f.model.value).toBe(24999)

    await typeRaw(f.input, '19.99', 5)
    expect(f.model.value).toBe(1999)
    expect(f.input.value).toBe('19.99')

    await typeRaw(f.input, '0.29', 4)
    expect(f.model.value).toBe(29)

    await typeRaw(f.input, '1.05', 4)
    expect(f.model.value).toBe(105)

    await typeRaw(f.input, '5', 1)
    expect(f.model.value).toBe(500)

    await typeRaw(f.input, '', 0)
    expect(f.model.value).toBeNull()
    expect(f.input.value).toBe('')

    // Все эмиты — только number (целые копейки) или null
    for (const u of f.updates) {
      if (u !== null) {
        expect(typeof u).toBe('number')
        expect(Number.isInteger(u)).toBe(true)
      }
    }
  })

  it('третий знак дроби отсекается фильтром и при наборе, и при вставке', async () => {
    const f = mountCurrency(null)
    await typeRaw(f.input, '1,005')
    expect(f.input.value).toBe('1,00')
    expect(f.model.value).toBe(100)

    await typeRaw(f.input, '')
    const event = await pasteText(f.input, '1 250,5 ₽', 0)
    expect(event.defaultPrevented).toBe(true)
    expect(f.input.value).toBe('1250,5')
    expect(f.model.value).toBe(125050)
    expect(f.input.selectionStart).toBe(6)
  })

  it('правка середины сохраняет каретку по уцелевшим символам, keydown гасит буквы/e/+/- и пропускает , и .', async () => {
    const f = mountCurrency(1234)
    expect(f.input.value).toBe('12,34')
    await typeRaw(f.input, '12a,34', 3)
    expect(f.input.value).toBe('12,34')
    expect(f.input.selectionStart).toBe(2)
    expect(f.model.value).toBe(1234)

    expect(keydown(f.input, ',').defaultPrevented).toBe(false)
    expect(keydown(f.input, '.').defaultPrevented).toBe(false)
    expect(keydown(f.input, '5', { code: 'Digit5' }).defaultPrevented).toBe(false)
    expect(keydown(f.input, 'ф', { code: 'Digit1' }).defaultPrevented).toBe(false)
    for (const key of ['a', 'e', 'E', '+', '-', ' ', '₽']) {
      expect(keydown(f.input, key).defaultPrevented, `клавиша ${key} должна блокироваться`).toBe(true)
    }
    expect(keydown(f.input, 'c', { ctrlKey: true }).defaultPrevented).toBe(false)
    expect(keydown(f.input, 'ArrowLeft').defaultPrevented).toBe(false)
  })

  it('одиночный разделитель без цифр даёт модель null и не стирается вотчем модели', async () => {
    const f = mountCurrency(100)
    await typeRaw(f.input, ',', 1)
    expect(f.model.value).toBeNull()
    expect(f.input.value).toBe(',')
    f.input.dispatchEvent(new FocusEvent('blur'))
    await flush()
    expect(f.input.value).toBe('')
    expect(f.model.value).toBeNull()
  })
})

describe('SkCurrencyInput: min/max в копейках и нормализация на blur / Enter', () => {
  it('на лету не клэмпит min/max; на blur клэмпит копейками, форматирует «1,00» и шлёт update → blur (по одному)', async () => {
    const f = mountCurrency(null, { min: 100, max: 100000 })
    await typeRaw(f.input, '0,50')
    expect(f.model.value).toBe(50)
    expect(f.input.value).toBe('0,50')

    f.order.length = 0
    f.input.dispatchEvent(new FocusEvent('blur'))
    await flush()
    expect(f.model.value).toBe(100)
    expect(f.input.value).toBe('1,00')
    expect(f.order).toEqual(['update', 'blur'])
    expect(f.onBlur).toHaveBeenCalledTimes(1)
    expect(f.onBlur.mock.calls[0]![0]).toBeInstanceOf(FocusEvent)
  })

  it('по press-enter клэмпит сверху и нормализует текст до 2 знаков с запятой, press-enter ровно один раз', async () => {
    const f = mountCurrency(null, { min: 0, max: 100000 })
    await typeRaw(f.input, '2000')
    expect(f.model.value).toBe(200000) // на лету сверх max остаётся

    f.order.length = 0
    await pressEnter(f.input)
    expect(f.model.value).toBe(100000)
    expect(f.input.value).toBe('1000,00')
    expect(f.order).toEqual(['update', 'press-enter'])
    expect(f.onPressEnter).toHaveBeenCalledTimes(1)
    expect(f.onPressEnter.mock.calls[0]![0]).toBeInstanceOf(KeyboardEvent)
    expect(f.onBlur).not.toHaveBeenCalled()

    // «249.9» и «5» приводятся к «249,90» и «5,00» на blur/Enter
    await typeRaw(f.input, '249.9')
    expect(f.model.value).toBe(24990)
    f.input.dispatchEvent(new FocusEvent('blur'))
    await flush()
    expect(f.input.value).toBe('249,90')
    expect(f.model.value).toBe(24990)
    expect(f.onBlur).toHaveBeenCalledTimes(1)

    await typeRaw(f.input, '5')
    expect(f.model.value).toBe(500)
    await pressEnter(f.input)
    expect(f.input.value).toBe('5,00')
    expect(f.model.value).toBe(500)
    expect(f.onPressEnter).toHaveBeenCalledTimes(2)
  })

  it('если итоговые копейки не изменились, лишний update:modelValue на blur не шлётся, blur один раз', async () => {
    const f = mountCurrency(24999, { min: 0 })
    expect(f.input.value).toBe('249,99')
    f.order.length = 0
    f.input.dispatchEvent(new FocusEvent('blur'))
    await flush()
    expect(f.input.value).toBe('249,99')
    expect(f.model.value).toBe(24999)
    expect(f.order).toEqual(['blur'])
    expect(f.onBlur).toHaveBeenCalledTimes(1)
  })

  it('пустое поле на blur и Enter остаётся null и пустым текстом даже при min > 0', async () => {
    const f = mountCurrency(null, { min: 500 })
    f.input.dispatchEvent(new FocusEvent('blur'))
    await pressEnter(f.input)
    expect(f.model.value).toBeNull()
    expect(f.input.value).toBe('')
    expect(f.updates).toEqual([])
    expect(f.onBlur).toHaveBeenCalledTimes(1)
    expect(f.onPressEnter).toHaveBeenCalledTimes(1)
  })

  it('min="0" разрешает ноль: «0» → 0 копеек и «0,00» на blur', async () => {
    const f = mountCurrency(null, { min: 0 })
    await typeRaw(f.input, '0')
    expect(f.model.value).toBe(0)
    f.input.dispatchEvent(new FocusEvent('blur'))
    await flush()
    expect(f.model.value).toBe(0)
    expect(f.input.value).toBe('0,00')
  })
})

describe('SkCurrencyInput: очистка крестиком и проброс в SkInput', () => {
  it('крестик ставит локальный текст пустым, модель null и шлёт ровно один clear (и один update null)', async () => {
    const f = mountCurrency(24999, { clearable: true })
    expect(f.input.value).toBe('249,99')
    const clearBtn = f.host.querySelector<HTMLButtonElement>('button[type="button"]')
    expect(clearBtn).toBeTruthy()
    clearBtn!.click()
    await flush()

    expect(f.input.value).toBe('')
    expect(f.model.value).toBeNull()
    expect(f.onClear).toHaveBeenCalledTimes(1)
    expect(f.updates).toEqual([null])
    expect(f.order.filter((x) => x === 'clear')).toHaveLength(1)
    expect(f.host.querySelector('button[type="button"]')).toBeNull()
  })

  it('пробрасывает визуальные пропсы, label, слот, атрибуты и pt SkInputPt во внутреннее SkInput', () => {
    const f = mountCurrency(1000, {
      label: 'Сумма',
      labelPosition: 'top',
      placeholder: '0,00',
      disabled: true,
      error: true,
      stretch: true,
      autofillLock: false,
      name: 'amount',
      id: 'amount-field',
      'aria-label': 'Сумма в рублях',
      pt: { input: { class: 'text-right font-mono' }, field: { style: { borderWidth: '2px' } } },
    })
    expect(f.input.getAttribute('type')).toBe('text')
    expect(f.input.getAttribute('name')).toBe('amount')
    expect(f.input.id).toBe('amount-field')
    expect(f.input.getAttribute('aria-label')).toBe('Сумма в рублях')
    expect(f.input.getAttribute('placeholder')).toBe('0,00')
    expect(f.input.getAttribute('aria-invalid')).toBe('true')
    expect(f.input.disabled).toBe(true)
    expect(f.input.className).toContain('text-right')
    expect(f.input.className).toContain('font-mono')
    expect(f.host.textContent).toContain('Сумма')

    const slotLabel = mountCurrency(0, { __slot: 'Цена договора' })
    expect(slotLabel.host.textContent).toContain('Цена договора')
  })
})
