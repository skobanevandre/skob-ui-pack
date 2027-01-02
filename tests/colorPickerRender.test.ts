/**
 * Рендер-тесты SkColorPicker: обычный режим (нативный input[type=color] +
 * HEX-текст) неизменен без swatches и с пустым массивом swatches. Режим
 * палитры (непустой swatches) рисует кубик-кнопку и панель SkPopover в body
 * без нативного input и HEX-поля: свотч обновляет модель сразу и не закрывает
 * панель, «Отмена» возвращает startColor на момент открытия и закрывает
 * панель штатным close() (экземпляр SkPopover не пересоздаётся), «Сохранить»,
 * Escape и клик мимо оставляют выбранный цвет и закрывают панель.
 * Окружение happy-dom — только у этого файла; приложения размонтируются
 * до очистки body и useState-сброса.
 */
// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import type { App, Component } from 'vue'
import SkColorPicker from '../src/runtime/components/colorPicker.vue'
import { useSkLocale } from '../src/runtime/composables/useSkLocale'
import { __resetStates } from './stubs/imports'

const PALETTE = ['#d48484', '#2f4f4f', '#3b82f6', '#22c55e', '#eab308', '#a855f7', '#64748b', '#f97316']

const mounted: App[] = []

beforeEach(() => {
  __resetStates()
})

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

interface MountedPicker {
  host: HTMLElement
  model: { value: string }
  emitted: string[]
}

/** Монтирует SkColorPicker с живой связкой v-model: модель обновляется на emit, emit'ы копятся в массиве. */
function mountPicker(
  props: Record<string, unknown> = {},
  slots?: Record<string, () => unknown>,
): MountedPicker {
  const initial = (props.modelValue as string | undefined) ?? '#000000'
  const model = ref(initial)
  const emitted: string[] = []
  const Comp = SkColorPicker as Component
  const Root = defineComponent({
    setup() {
      return () =>
        h(Comp, {
          ...props,
          modelValue: model.value,
          'onUpdate:modelValue': (value: string) => {
            emitted.push(value)
            model.value = value
          },
        }, slots)
    },
  })
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = createApp(Root)
  mounted.push(app)
  app.mount(host)
  return { host, model, emitted }
}

function triggerButton(host: HTMLElement): HTMLButtonElement {
  const btn = host.querySelector('button[type="button"]') as HTMLButtonElement | null
  expect(btn, 'кнопка-кубик триггера не найдена').toBeTruthy()
  return btn!
}

function panel(): HTMLElement | null {
  return document.body.querySelector('[role="dialog"]')
}

function swatchButtons(): HTMLButtonElement[] {
  return [...document.body.querySelectorAll<HTMLButtonElement>('[role="dialog"] button[aria-pressed]')]
}

function footerButton(label: string): HTMLButtonElement {
  const buttons = [...document.body.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')]
  const found = buttons.find((el) => el.textContent?.trim() === label)
  expect(found, `кнопка подвала «${label}» не найдена`).toBeTruthy()
  return found!
}

async function openPalette(host: HTMLElement): Promise<void> {
  triggerButton(host).click()
  await flush()
  expect(panel(), 'панель палитры не открылась').toBeTruthy()
}

describe('SkColorPicker: режим по умолчанию (100% обратная совместимость)', () => {
  it('без swatches и с пустым swatches рендер идентичен: нативный input[type=color], HEX-текст и нет поповера', async () => {
    const withoutProp = mountPicker({ modelValue: '#123456', pt: { swatch: { class: 'custom-swatch h-12' } } })
    await flush()

    const input = withoutProp.host.querySelector('input[type="color"]') as HTMLInputElement | null
    expect(input).toBeTruthy()
    expect(input!.value).toBe('#123456')
    expect(input!.getAttribute('class')).toContain('custom-swatch')
    expect(input!.getAttribute('class')).toContain('h-12')
    expect(input!.getAttribute('class')).not.toContain('h-9')
    expect(withoutProp.host.textContent).toContain('#123456')
    expect(panel()).toBeNull()
    const htmlWithout = withoutProp.host.innerHTML

    const emptySwatches = mountPicker({ modelValue: '#123456', swatches: [], pt: { swatch: { class: 'custom-swatch h-12' } } })
    await flush()
    expect(emptySwatches.host.innerHTML).toBe(htmlWithout)

    input!.value = '#abcdef'
    input!.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    expect(withoutProp.emitted).toEqual(['#abcdef'])
    expect(withoutProp.model.value).toBe('#abcdef')
  })

  it('подпись label и labelPosition работают в обычном режиме как прежде', async () => {
    const { host } = mountPicker({ modelValue: '#112233', label: 'Цвет метки', labelPosition: 'top' })
    await flush()
    const root = host.firstElementChild as HTMLElement
    expect(root.className).toContain('flex-col')
    expect(host.textContent).toContain('Цвет метки')
    const input = host.querySelector('input[type="color"]') as HTMLInputElement
    const labelSpan = [...host.querySelectorAll('span')].find((el) => el.textContent === 'Цвет метки')
    expect(input.getAttribute('aria-labelledby')).toBeTruthy()
    expect(labelSpan?.id).toBe(input.getAttribute('aria-labelledby'))
  })
})

describe('SkColorPicker: режим палитры swatches', () => {
  it('рисует кубик с aria-label из локали и фоном модели, без нативного color-input и HEX-поля; панель в body', async () => {
    const { host } = mountPicker({ modelValue: PALETTE[0], swatches: PALETTE })
    await flush()

    expect(host.querySelector('input[type="color"]')).toBeNull()
    expect(host.textContent ?? '').not.toContain(PALETTE[0])

    const trigger = triggerButton(host)
    expect(trigger.getAttribute('aria-label')).toBe('Выбор цвета')
    expect(trigger.style.backgroundColor).toBeTruthy()
    expect(trigger.className).toContain('w-16')

    expect(panel()).toBeNull()
    await openPalette(host)

    const panelEl = panel()!
    expect(host.contains(panelEl)).toBe(false)
    expect(panelEl.getAttribute('aria-label')).toBe('Выбор цвета')
    expect(panelEl.className).toContain('z-[9985]')
    expect(panelEl.className).toContain('w-80')
    expect(panelEl.className).not.toContain('z-[8010]')

    const swatches = swatchButtons()
    expect(swatches).toHaveLength(PALETTE.length)
    expect(swatches[0]!.style.backgroundColor).toBeTruthy()
    footerButton('Отмена')
    footerButton('Сохранить')
  })

  it('aria-label потребителя перекрывает словарный у кубика и панели', async () => {
    const { host } = mountPicker({ modelValue: PALETTE[0], swatches: PALETTE, 'aria-label': 'Цвет тега' })
    await flush()
    expect(triggerButton(host).getAttribute('aria-label')).toBe('Цвет тега')
    await openPalette(host)
    expect(panel()!.getAttribute('aria-label')).toBe('Цвет тега')
  })

  it('клик по свотчу сразу эмитит update:modelValue, обновляет кубик и выбранный ринг и НЕ закрывает панель', async () => {
    const { host, model, emitted } = mountPicker({ modelValue: PALETTE[0], swatches: PALETTE })
    await flush()
    await openPalette(host)

    const swatches = swatchButtons()
    swatches[2]!.click()
    await flush()

    expect(emitted).toEqual([PALETTE[2]])
    expect(model.value).toBe(PALETTE[2])
    expect(panel()).toBeTruthy()
    expect(swatchButtons()[2]!.getAttribute('aria-pressed')).toBe('true')
    expect(swatchButtons()[2]!.className.split(/\s+/)).toContain('ring-2')
    expect(swatchButtons()[0]!.getAttribute('aria-pressed')).toBe('false')
    expect(swatchButtons()[0]!.className.split(/\s+/)).not.toContain('ring-2')
    expect(triggerButton(host).style.backgroundColor).toBe(swatchButtons()[2]!.style.backgroundColor)

    swatchButtons()[4]!.click()
    await flush()
    expect(model.value).toBe(PALETTE[4])
    expect(panel()).toBeTruthy()
  })

  it('«Отмена» возвращает цвет на момент открытия и закрывает панель через close() без пересоздания по :key', async () => {
    const start = '#101010'
    const { host, model, emitted } = mountPicker({ modelValue: start, swatches: PALETTE })
    await flush()

    const popoverSpanBefore = host.querySelector('span[aria-expanded]') as HTMLElement
    expect(popoverSpanBefore).toBeTruthy()

    await openPalette(host)
    swatchButtons()[0]!.click()
    await flush()
    swatchButtons()[1]!.click()
    await flush()
    expect(model.value).toBe(PALETTE[1])

    footerButton('Отмена').click()
    await flush()

    expect(model.value).toBe(start)
    expect(emitted).toEqual([PALETTE[0], PALETTE[1], start])
    expect(panel()).toBeNull()
    expect(host.querySelector('span[aria-expanded]')).toBe(popoverSpanBefore)
    expect(host.querySelector('span[aria-expanded]')!.getAttribute('aria-expanded')).toBe('false')

    // Повторное открытие запоминает новый startColor (= текущая модель), «Сохранить» его не трогает
    await openPalette(host)
    swatchButtons()[3]!.click()
    await flush()
    expect(model.value).toBe(PALETTE[3])
    footerButton('Отмена').click()
    await flush()
    expect(model.value).toBe(start)
    expect(panel()).toBeNull()
    expect(host.querySelector('span[aria-expanded]')).toBe(popoverSpanBefore)
  })

  it('«Отмена» без изменения цвета с момента открытия не эмитит лишний update:modelValue и закрывает панель', async () => {
    const { host, emitted } = mountPicker({ modelValue: PALETTE[0], swatches: PALETTE })
    await flush()
    await openPalette(host)

    footerButton('Отмена').click()
    await flush()
    expect(emitted).toEqual([])
    expect(panel()).toBeNull()
  })

  it('«Сохранить» оставляет выбранный цвет, не эмитит откат и закрывает панель без пересоздания поповера', async () => {
    const { host, model, emitted } = mountPicker({ modelValue: PALETTE[0], swatches: PALETTE })
    await flush()
    const popoverSpanBefore = host.querySelector('span[aria-expanded]') as HTMLElement

    await openPalette(host)
    swatchButtons()[5]!.click()
    await flush()
    expect(model.value).toBe(PALETTE[5])

    footerButton('Сохранить').click()
    await flush()

    expect(model.value).toBe(PALETTE[5])
    expect(emitted).toEqual([PALETTE[5]])
    expect(panel()).toBeNull()
    expect(host.querySelector('span[aria-expanded]')).toBe(popoverSpanBefore)
  })

  it('Escape закрывает панель и оставляет выбранный цвет (не откатывает к startColor)', async () => {
    const { host, model, emitted } = mountPicker({ modelValue: PALETTE[0], swatches: PALETTE })
    await flush()
    await openPalette(host)

    swatchButtons()[6]!.click()
    await flush()
    expect(model.value).toBe(PALETTE[6])

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flush()

    expect(panel()).toBeNull()
    expect(model.value).toBe(PALETTE[6])
    expect(emitted).toEqual([PALETTE[6]])
  })

  it('клик мимо (mousedown вне триггера и панели) закрывает панель и оставляет выбранный цвет', async () => {
    const { host, model, emitted } = mountPicker({ modelValue: PALETTE[0], swatches: PALETTE })
    await flush()
    await openPalette(host)

    swatchButtons()[3]!.click()
    await flush()
    expect(model.value).toBe(PALETTE[3])

    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await flush()

    expect(panel()).toBeNull()
    expect(model.value).toBe(PALETTE[3])
    expect(emitted).toEqual([PALETTE[3]])
  })

  it('pt новых секций и SkPopover panel применяются, конфликты классов решает skTwMerge в пользу pt', async () => {
    const { host } = mountPicker({
      modelValue: PALETTE[0],
      swatches: PALETTE,
      pt: {
        panel: { class: 'w-96 my-panel' },
        trigger: { class: 'my-trigger' },
        swatches: { class: 'grid-cols-4 my-grid' },
        option: { class: 'my-opt' },
        optionActive: { class: 'my-active' },
        footer: { class: 'my-footer' },
      },
    })
    await flush()
    expect(triggerButton(host).className).toContain('my-trigger')
    await openPalette(host)

    const panelEl = panel()!
    expect(panelEl.className).toContain('my-panel')
    expect(panelEl.className).toContain('w-96')
    expect(panelEl.className).not.toContain('w-80')
    expect(panelEl.className).toContain('z-[9985]')

    expect(document.body.querySelector('.my-grid')).toBeTruthy()
    expect(document.body.querySelector('.my-grid')!.className).toContain('grid-cols-4')
    expect(document.body.querySelector('.my-grid')!.className).not.toContain('grid-cols-8')
    expect(document.body.querySelector('.my-footer')).toBeTruthy()

    const swatches = swatchButtons()
    expect(swatches[0]!.className).toContain('my-opt')
    expect(swatches[0]!.className).toContain('my-active')
    expect(swatches[1]!.className).toContain('my-opt')
    expect(swatches[1]!.className).not.toContain('my-active')
  })

  it('локаль en: «Cancel»/«Save» и словарный aria-label на английском, «Cancel» возвращает startColor', async () => {
    const { locale } = useSkLocale()
    locale.value = 'en'
    const { host, model } = mountPicker({ modelValue: PALETTE[0], swatches: PALETTE })
    await flush()

    expect(triggerButton(host).getAttribute('aria-label')).toBe('Color picker')
    await openPalette(host)
    expect(panel()!.getAttribute('aria-label')).toBe('Color picker')
    footerButton('Cancel')
    footerButton('Save')

    swatchButtons()[1]!.click()
    await flush()
    expect(model.value).toBe(PALETTE[1])
    footerButton('Cancel').click()
    await flush()
    expect(model.value).toBe(PALETTE[0])
    expect(panel()).toBeNull()
  })

  it('смена swatches на пустой массив на лету возвращает обычный режим и снимает панель поповера', async () => {
    const swatchesProp = ref<string[] | undefined>(PALETTE)
    const model = ref(PALETTE[0])
    const Comp = SkColorPicker as Component
    const Root = defineComponent({
      setup() {
        return () => h(Comp, {
          modelValue: model.value,
          swatches: swatchesProp.value,
          'onUpdate:modelValue': (value: string) => { model.value = value },
        })
      },
    })
    const host = document.createElement('div')
    document.body.appendChild(host)
    const app = createApp(Root)
    mounted.push(app)
    app.mount(host)
    await flush()

    expect(host.querySelector('input[type="color"]')).toBeNull()
    triggerButton(host).click()
    await flush()
    expect(panel()).toBeTruthy()

    swatchesProp.value = []
    await flush()
    expect(host.querySelector('input[type="color"]')).toBeTruthy()
    expect(panel()).toBeNull()
  })
})
