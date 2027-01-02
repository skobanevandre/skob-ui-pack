/**
 * Рендер-тесты SkNumberInput (happy-dom):
 * type="text" + inputmode по decimals, модель строго number | null (пусто и
 * промежуточный одиночный разделитель — null), фильтр ввода и вставки без
 * прыжка каретки, отсутствие клэмпа min/max на лету и округление/клэмп на
 * blur и Enter (update:modelValue → blur/press-enter, только при изменении),
 * очистка крестиком (null и clear ровно один раз), внешняя модель и pt SkInput.
 */
// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import type { App } from 'vue'
import SkNumberInput from '../src/runtime/components/numberInput.vue'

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

function mountNumber(initial: number | null = null, extraProps: Record<string, unknown> = {}) {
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
      return () =>
        h(SkNumberInput, {
          ...extraProps,
          modelValue: model.value,
          'onUpdate:modelValue': (v: number | null) => {
            updates.push(v)
            order.push('update')
            model.value = v
          },
          onBlur,
          onPressEnter,
          onClear,
        })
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

describe('SkNumberInput: рендер и модель number | null', () => {
  it('рендерит type="text" с inputmode="numeric" по умолчанию и inputmode="decimal" при decimals > 0', () => {
    const intField = mountNumber(null)
    expect(intField.input.type).toBe('text')
    expect(intField.input.getAttribute('inputmode')).toBe('numeric')
    expect(intField.input.value).toBe('')
    expect(intField.model.value).toBeNull()

    const money = mountNumber(0, { decimals: 2 })
    expect(money.input.type).toBe('text')
    expect(money.input.getAttribute('inputmode')).toBe('decimal')
    expect(money.input.value).toBe('0')
    expect(money.model.value).toBe(0)

    const ratio = mountNumber(null, { decimals: 3 })
    expect(ratio.input.getAttribute('inputmode')).toBe('decimal')

    const negativeDecimals = mountNumber(null, { decimals: -2 })
    expect(negativeDecimals.input.getAttribute('inputmode')).toBe('numeric')
  })

  it('в модель уходит только number или null, никогда строка и никогда 0 вместо пустоты', async () => {
    const f = mountNumber(null)
    await typeRaw(f.input, '12a3')
    expect(f.input.value).toBe('123')
    expect(f.model.value).toBe(123)
    expect(typeof f.model.value).toBe('number')

    await typeRaw(f.input, '')
    expect(f.model.value).toBeNull()
    expect(f.input.value).toBe('')

    await typeRaw(f.input, '0')
    expect(f.model.value).toBe(0)
  })

  it('decimals: фильтрует разделители у целых и знаки дроби у дробных, запятая и точка равнозначны', async () => {
    const intField = mountNumber(null)
    await typeRaw(intField.input, '12,34.5')
    expect(intField.input.value).toBe('12345')
    expect(intField.model.value).toBe(12345)

    const money = mountNumber(null, { decimals: 2 })
    await typeRaw(money.input, '12,50')
    expect(money.input.value).toBe('12,50')
    expect(money.model.value).toBe(12.5)
    await typeRaw(money.input, '12,567')
    expect(money.input.value).toBe('12,56')
    expect(money.model.value).toBe(12.56)
    await typeRaw(money.input, '12.5')
    expect(money.input.value).toBe('12.5')
    expect(money.model.value).toBe(12.5)
  })

  it('одиночный разделитель в поле даёт модель null и не стирается вотчем модели', async () => {
    const f = mountNumber(7, { decimals: 2 })
    await typeRaw(f.input, ',', 1)
    expect(f.model.value).toBeNull()
    expect(f.input.value).toBe(',')

    await typeRaw(f.input, ',5', 2)
    expect(f.model.value).toBe(0.5)
    expect(f.input.value).toBe(',5')
  })

  it('правка в середине не уносит каретку в конец', async () => {
    const f = mountNumber(1234)
    expect(f.input.value).toBe('1234')
    await typeRaw(f.input, '12a34', 3)
    expect(f.input.value).toBe('1234')
    expect(f.input.selectionStart).toBe(2)
    expect(f.input.selectionEnd).toBe(2)
    expect(f.model.value).toBe(1234)
  })
})

describe('SkNumberInput: вставка и клавиатура', () => {
  it('вставка «1 250,5 ₽» очищается в «1250,5», в модели 1250.5', async () => {
    const f = mountNumber(null, { decimals: 2 })
    const event = await pasteText(f.input, '1 250,5 ₽', 0)
    expect(event.defaultPrevented).toBe(true)
    expect(f.input.value).toBe('1250,5')
    expect(f.model.value).toBe(1250.5)
    expect(f.input.selectionStart).toBe(6)
  })

  it('вставка в середину с заменой выделенного ставит каретку за вставленным текстом', async () => {
    const f = mountNumber(null)
    await typeRaw(f.input, '123456')
    await pasteText(f.input, '99 ₽', 1, 5)
    expect(f.input.value).toBe('1996')
    expect(f.model.value).toBe(1996)
    expect(f.input.selectionStart).toBe(3)

    await pasteText(f.input, '-42,5', 0, f.input.value.length)
    expect(f.input.value).toBe('425')
    expect(f.model.value).toBe(425)
  })

  it('keydown: цифры (в т.ч. по event.code), служебные клавиши и Ctrl/Meta разрешены, буквы/e/+/- заблокированы', () => {
    const intField = mountNumber(null)
    expect(keydown(intField.input, '5', { code: 'Digit5' }).defaultPrevented).toBe(false)
    expect(keydown(intField.input, 'ф', { code: 'Digit1' }).defaultPrevented).toBe(false)
    expect(keydown(intField.input, '7', { code: 'Numpad7' }).defaultPrevented).toBe(false)
    for (const key of ['a', 'e', 'E', '+', '-', ' ', ',', '.']) {
      expect(keydown(intField.input, key).defaultPrevented, `клавиша ${key} должна блокироваться`).toBe(true)
    }
    for (const key of ['Backspace', 'Delete', 'Tab', 'Enter', 'Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'Shift']) {
      expect(keydown(intField.input, key).defaultPrevented, `служебная ${key} должна проходить`).toBe(false)
    }
    expect(keydown(intField.input, 'c', { ctrlKey: true }).defaultPrevented).toBe(false)
    expect(keydown(intField.input, 'v', { ctrlKey: true }).defaultPrevented).toBe(false)
    expect(keydown(intField.input, 'z', { metaKey: true }).defaultPrevented).toBe(false)

    const money = mountNumber(null, { decimals: 2 })
    expect(keydown(money.input, ',').defaultPrevented).toBe(false)
    expect(keydown(money.input, '.').defaultPrevented).toBe(false)
    expect(keydown(money.input, '-').defaultPrevented).toBe(true)
    expect(keydown(money.input, 'e').defaultPrevented).toBe(true)
  })
})

describe('SkNumberInput: min/max, decimals на blur и Enter', () => {
  it('на лету не клэмпит min/max (можно стереть и набрать посимвольно), на blur клэмпит и эмитит update → blur', async () => {
    const f = mountNumber(10, { min: 10, max: 100 })
    await typeRaw(f.input, '')
    expect(f.model.value).toBeNull()
    await typeRaw(f.input, '5')
    expect(f.model.value).toBe(5)
    expect(f.input.value).toBe('5')

    await typeRaw(f.input, '150')
    expect(f.model.value).toBe(150)
    expect(f.input.value).toBe('150')

    f.order.length = 0
    f.input.dispatchEvent(new FocusEvent('blur'))
    await flush()
    expect(f.model.value).toBe(100)
    expect(f.input.value).toBe('100')
    expect(f.order).toEqual(['update', 'blur'])
    expect(f.onBlur).toHaveBeenCalledTimes(1)
    expect(f.onBlur.mock.calls[0]![0]).toBeInstanceOf(FocusEvent)
  })

  it('на blur ограничивает снизу и округляет до decimals с нормализацией текста', async () => {
    const f = mountNumber(null, { min: 0, max: 9999, decimals: 2 })
    await typeRaw(f.input, '12,50')
    expect(f.model.value).toBe(12.5)
    const beforeUpdates = f.updates.length
    f.input.dispatchEvent(new FocusEvent('blur'))
    await flush()
    // Число не изменилось — лишний update:modelValue не шлётся, текст нормализуется «12,50» → «12.5»
    expect(f.input.value).toBe('12.5')
    expect(f.model.value).toBe(12.5)
    expect(f.updates.length).toBe(beforeUpdates)
    expect(f.onBlur).toHaveBeenCalledTimes(1)

    // Внешнее значение ниже min приводится к min на blur
    f.model.value = -3
    await flush()
    expect(f.input.value).toBe('-3')
    f.input.dispatchEvent(new FocusEvent('blur'))
    await flush()
    expect(f.model.value).toBe(0)
    expect(f.input.value).toBe('0')

    // Внешнее число с лишними знаками округляется на Enter, порядок update → press-enter
    f.model.value = 12345.678
    await flush()
    expect(f.input.value).toBe('12345.678')
    f.order.length = 0
    await pressEnter(f.input)
    expect(f.model.value).toBe(9999) // max = 9999
    expect(f.input.value).toBe('9999')
    expect(f.order).toEqual(['update', 'press-enter'])
    expect(f.onPressEnter).toHaveBeenCalledTimes(1)
    expect(f.onPressEnter.mock.calls[0]![0]).toBeInstanceOf(KeyboardEvent)
  })

  it('Enter без min/max округляет до decimals и нормализует разделитель в тексте', async () => {
    const f = mountNumber(null, { decimals: 2 })
    f.model.value = 3.14159
    await flush()
    expect(f.input.value).toBe('3.14159')
    await pressEnter(f.input)
    expect(f.model.value).toBe(3.14)
    expect(f.input.value).toBe('3.14')
    expect(f.onPressEnter).toHaveBeenCalledTimes(1)
    expect(f.onBlur).not.toHaveBeenCalled()
  })

  it('пустое поле на blur остаётся null и пустым текстом (не 0)', async () => {
    const f = mountNumber(null, { min: 1, decimals: 2 })
    f.input.dispatchEvent(new FocusEvent('blur'))
    await flush()
    expect(f.model.value).toBeNull()
    expect(f.input.value).toBe('')
    expect(f.updates).toEqual([])

    await typeRaw(f.input, ',', 1)
    expect(f.model.value).toBeNull()
    f.input.dispatchEvent(new FocusEvent('blur'))
    await flush()
    expect(f.input.value).toBe('')
    expect(f.model.value).toBeNull()
  })
})

describe('SkNumberInput: clear, внешняя модель и проброс SkInput', () => {
  it('крестик ставит null и пустой текст, шлёт clear и update:modelValue ровно один раз', async () => {
    const f = mountNumber(12.5, { clearable: true, decimals: 2 })
    expect(f.input.value).toBe('12.5')
    const clearBtn = f.host.querySelector<HTMLButtonElement>('button[type="button"]')
    expect(clearBtn).toBeTruthy()
    clearBtn!.click()
    await flush()

    expect(f.onClear).toHaveBeenCalledTimes(1)
    expect(f.updates).toEqual([null])
    expect(f.model.value).toBeNull()
    expect(f.input.value).toBe('')
    expect(f.onPressEnter).not.toHaveBeenCalled()
    expect(f.host.querySelector('button[type="button"]')).toBeNull()
  })

  it('внешняя смена modelValue синхронизирует текст, а тот же числовой смысл набора не затирает', async () => {
    const f = mountNumber(null, { decimals: 2 })
    f.model.value = 42
    await flush()
    expect(f.input.value).toBe('42')

    f.model.value = null
    await flush()
    expect(f.input.value).toBe('')

    // Набор «12,» эмитит число 12 — внешняя модель пришла к 12, но текст «12,» должен остаться
    await typeRaw(f.input, '12,', 3)
    expect(f.model.value).toBe(12)
    expect(f.input.value).toBe('12,')
    await typeRaw(f.input, '12,5', 4)
    expect(f.model.value).toBe(12.5)
    expect(f.input.value).toBe('12,5')
  })

  it('пробрасывает label, placeholder, disabled, error, autofillLock, атрибуты и pt в SkInput (секции SkInputPt)', () => {
    const f = mountNumber(null, {
      label: 'Цена',
      labelPosition: 'top',
      placeholder: '0,00',
      error: true,
      stretch: true,
      autofillLock: false,
      clearable: true,
      decimals: 2,
      name: 'price',
      id: 'price-field',
      'aria-label': 'Цена',
      pt: { input: { class: 'text-right font-mono' }, field: { style: { borderWidth: '2px' } } },
    })
    expect(f.input.getAttribute('type')).toBe('text')
    expect(f.input.getAttribute('name')).toBe('price')
    expect(f.input.id).toBe('price-field')
    expect(f.input.getAttribute('aria-label')).toBe('Цена')
    expect(f.input.getAttribute('placeholder')).toBe('0,00')
    expect(f.input.getAttribute('aria-invalid')).toBe('true')
    expect(f.input.readOnly).toBe(false)
    expect(f.input.className).toContain('text-right')
    expect(f.input.className).toContain('font-mono')
    expect(f.host.textContent).toContain('Цена')

    const disabled = mountNumber(null, { disabled: true })
    expect(disabled.input.disabled).toBe(true)
  })
})
