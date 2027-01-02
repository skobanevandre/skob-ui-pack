/**
 * Рендер-тесты событий press-enter и clear у SkEmailInput и SkPhoneInput:
 * события объявлены в defineEmits и явно проброшены с внутреннего SkInput,
 * поэтому потребительский слушатель срабатывает РОВНО один раз (не
 * дублируется через $attrs). Крестик очищает и модель, и отображение маски
 * телефона (и при normalized), обновляя v-model один раз с ''.
 * Окружение happy-dom — только у этого файла; приложения размонтируются
 * до очистки body.
 */
// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import type { App, Component } from 'vue'
import SkEmailInput from '../src/runtime/components/emailInput.vue'
import SkPhoneInput from '../src/runtime/components/phoneInput.vue'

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

function mountField(Comp: Component, initial: string, extraProps: Record<string, unknown> = {}) {
  const model = ref(initial)
  const updates: string[] = []
  const onPressEnter = vi.fn()
  const onClear = vi.fn()
  const host = document.createElement('div')
  document.body.appendChild(host)
  const Root = defineComponent({
    setup() {
      return () =>
        h(Comp, {
          ...extraProps,
          modelValue: model.value,
          'onUpdate:modelValue': (v: string) => {
            updates.push(v)
            model.value = v
          },
          onPressEnter,
          onClear,
        })
    },
  })
  const app = createApp(Root)
  mounted.push(app)
  app.mount(host)
  const input = host.querySelector('input')!
  return { host, input, model, updates, onPressEnter, onClear }
}

async function pressEnter(input: HTMLInputElement): Promise<void> {
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  await flush()
}

async function clickClear(host: HTMLElement): Promise<void> {
  const clearBtn = host.querySelector<HTMLButtonElement>('button[type="button"]')
  expect(clearBtn, 'крестик очистки не отрисован').toBeTruthy()
  clearBtn!.click()
  await flush()
}

for (const [name, Comp] of [
  ['SkEmailInput', SkEmailInput],
  ['SkPhoneInput', SkPhoneInput],
] as const) {
  describe(`${name}: press-enter и clear — ровно один раз`, () => {
    it('Enter в поле шлёт потребительский press-enter один раз с KeyboardEvent', async () => {
      const f = mountField(Comp, name === 'SkEmailInput' ? 'User@Example.com' : '+7 (912) 345-67-89', { clearable: true })
      await pressEnter(f.input)
      expect(f.onPressEnter).toHaveBeenCalledTimes(1)
      expect(f.onPressEnter.mock.calls[0]![0]).toBeInstanceOf(KeyboardEvent)
      expect(f.onClear).not.toHaveBeenCalled()
    })

    it('клик по крестику шлёт clear и update:modelValue("") по одному разу, поле пустеет', async () => {
      const initial = name === 'SkEmailInput' ? 'User@Example.com' : '+7 (912) 345-67-89'
      const f = mountField(Comp, initial, { clearable: true })
      await clickClear(f.host)
      expect(f.onClear).toHaveBeenCalledTimes(1)
      expect(f.updates).toEqual([''])
      expect(f.model.value).toBe('')
      expect(f.input.value).toBe('')
      expect(f.onPressEnter).not.toHaveBeenCalled()
      await nextTick()
      expect(f.host.querySelector('button[type="button"]'), 'крестик должен скрыться у пустого поля').toBeNull()
    })
  })
}

describe('SkPhoneInput: очистка крестиком сбрасывает состояние маски', () => {
  it('набранный номер (не normalized): маска и модель очищаются без остатка шапки «+7 (»', async () => {
    const f = mountField(SkPhoneInput, '', { clearable: true })
    f.input.value = '9123456789'
    f.input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    expect(f.model.value).toBe('+7 (912) 345-67-89')
    expect(f.input.value).toBe('+7 (912) 345-67-89')

    await clickClear(f.host)
    expect(f.onClear).toHaveBeenCalledTimes(1)
    expect(f.model.value).toBe('')
    expect(f.input.value).toBe('')

    // После очистки набор снова форматируется маской с начала
    f.input.value = '999'
    f.input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    expect(f.input.value).toBe('+7 (999')
  })

  it('normalized: очистка отдаёт пустую строку (не один код страны +7)', async () => {
    const f = mountField(SkPhoneInput, '+79123456789', { clearable: true, normalized: true })
    expect(f.input.value).toBe('+7 (912) 345-67-89')
    await clickClear(f.host)
    expect(f.onClear).toHaveBeenCalledTimes(1)
    expect(f.model.value).toBe('')
    expect(f.input.value).toBe('')
  })
})
