/**
 * Рендер- и поведенческие тесты SkTextarea: v-model, blur, отсутствие press-enter
 * (Enter переносит строку и не гасится), label/labelPosition/error/stretch,
 * autofillLock как у SkInput, autosize на клиенте и безопасный SSR.
 * Окружение happy-dom; приложения размонтируются до очистки body.
 */
// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import type { App, Component } from 'vue'
import { renderToString } from 'vue/server-renderer'
import SkTextarea from '../src/runtime/components/textarea.vue'
import { resolveTextareaPt } from '../src/runtime/utils/passThrough'
import * as skUtils from '../src/utils'
import { __resetStates } from './stubs/imports'

const mounted: App[] = []

afterEach(() => {
  for (const app of mounted) app.unmount()
  mounted.length = 0
  document.body.innerHTML = ''
  __resetStates()
})

async function flush(): Promise<void> {
  await nextTick()
  await nextTick()
}

function mountTextarea(props: Record<string, unknown> = {}, slots?: Record<string, () => unknown>) {
  const model = ref(typeof props.modelValue === 'string' ? props.modelValue : '')
  const onBlur = vi.fn()
  const onPressEnter = vi.fn()
  const host = document.createElement('div')
  document.body.appendChild(host)
  const Root = defineComponent({
    setup() {
      return () =>
        h(
          SkTextarea as Component,
          {
            ...props,
            modelValue: model.value,
            'onUpdate:modelValue': (v: string) => {
              model.value = v
            },
            onBlur,
            onPressEnter,
          },
          slots,
        )
    },
  })
  const app = createApp(Root)
  mounted.push(app)
  app.mount(host)
  const textarea = host.querySelector('textarea')!
  return { host, textarea, model, onBlur, onPressEnter }
}

describe('SkTextarea: v-model, blur, клавиатура и атрибуты', () => {
  it('v-model обновляется строкой при вводе, props rows/maxlength/placeholder и $attrs на <textarea>', async () => {
    const f = mountTextarea(
      { modelValue: 'старт', rows: 6, maxlength: 120, placeholder: 'Описание' },
    )
    expect(f.textarea.value).toBe('старт')
    expect(f.textarea.getAttribute('rows')).toBe('6')
    expect(f.textarea.getAttribute('maxlength')).toBe('120')
    expect(f.textarea.getAttribute('placeholder')).toBe('Описание')

    const fAttrs = mountTextarea({ rows: 0, id: 'bio-field', name: 'bio', 'aria-label': 'Био' })
    expect(fAttrs.textarea.getAttribute('id')).toBe('bio-field')
    expect(fAttrs.textarea.getAttribute('name')).toBe('bio')
    expect(fAttrs.textarea.getAttribute('aria-label')).toBe('Био')
    expect(fAttrs.textarea.getAttribute('rows')).toBe('1') // rows ≥ 1

    f.textarea.value = 'новый текст'
    f.textarea.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    expect(f.model.value).toBe('новый текст')

    expect(typeof skUtils.resolveTextareaPt).toBe('function')
  })

  it('blur эмитится один раз с FocusEvent', async () => {
    const f = mountTextarea({ modelValue: '' })
    f.textarea.dispatchEvent(new FocusEvent('focus'))
    f.textarea.dispatchEvent(new FocusEvent('blur'))
    await flush()
    expect(f.onBlur).toHaveBeenCalledTimes(1)
    expect(f.onBlur.mock.calls[0]![0]).toBeInstanceOf(FocusEvent)
  })

  it('Enter НЕ эмитит press-enter и НЕ отменяет перенос строки (preventDefault не вызывается)', async () => {
    const f = mountTextarea({ modelValue: 'строка' })
    const ev = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    f.textarea.dispatchEvent(ev)
    await flush()
    expect(f.onPressEnter).not.toHaveBeenCalled()
    expect(ev.defaultPrevented).toBe(false)
    // Слушатель @keydown потребителя из $attrs по-прежнему срабатывает
    const outerKeydown = vi.fn()
    const host2 = document.createElement('div')
    document.body.appendChild(host2)
    const app2 = createApp(defineComponent({
      setup: () => () => h(SkTextarea as Component, { onKeydown: outerKeydown, onPressEnter: f.onPressEnter }),
    }))
    mounted.push(app2)
    app2.mount(host2)
    host2.querySelector('textarea')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    expect(outerKeydown).toHaveBeenCalledTimes(1)
    expect(f.onPressEnter).not.toHaveBeenCalled()
  })
})

describe('SkTextarea: подпись, состояния, шкурка и autofillLock', () => {
  it('label связана через aria-labelledby, слот перекрывает label, клик ставит фокус и снимает autofillLock', async () => {
    const f = mountTextarea({ label: 'Подпись', labelPosition: 'left' })
    const labelSpan = [...f.host.querySelectorAll('span')].find((s) => s.id && s.textContent === 'Подпись')!
    expect(labelSpan).toBeTruthy()
    expect(f.textarea.getAttribute('aria-labelledby')).toBe(labelSpan.id)
    // autofillLock по умолчанию включён (как у SkInput): readonly до первого фокуса, autocomplete=off
    expect(f.textarea.readOnly).toBe(true)
    expect(f.textarea.getAttribute('autocomplete')).toBe('off')

    labelSpan.click()
    await flush()
    expect(document.activeElement).toBe(f.textarea)
    expect(f.textarea.readOnly).toBe(false)

    const g = mountTextarea({ label: 'Проп' }, { default: () => 'Из слота' })
    expect(g.host.textContent).toContain('Из слота')
    expect(g.host.textContent).not.toContain('Проп')
  })

  it('error, disabled, stretch и боковая подпись: классы пресета input + многострочная дельта', () => {
    const normal = resolveTextareaPt({})
    expect(normal.textarea.class).toContain('resize-y')
    expect(normal.textarea.class).not.toContain('resize-none')
    expect(normal.textarea.class).toContain('text-[#e5e7eb]') // роль text-primary пресета input
    expect(normal.field.class).toContain('bg-[rgb(22_26_32/0.55)]') // подложка input
    expect(normal.field.class).toContain('items-start')
    expect(normal.field.class).not.toContain('items-center')
    expect(normal.root.class).toContain('items-start') // боковая подпись right по умолчанию

    const topLabel = resolveTextareaPt({ labelPosition: 'top' })
    expect(topLabel.root.class).not.toContain('items-start')

    const auto = resolveTextareaPt({ autosize: true })
    expect(auto.textarea.class).toContain('resize-none')
    expect(auto.textarea.class).toContain('overflow-hidden')
    expect(auto.textarea.class).not.toContain('resize-y')

    const err = resolveTextareaPt({ error: true, disabled: true, labelPosition: 'top' })
    expect(err.field.class).toContain('border-[#f87171]')
    expect(err.field.class).toContain('opacity-45')

    const custom = resolveTextareaPt({ autosize: true }, { textarea: { class: 'resize-y font-mono' }, field: { style: { borderWidth: '2px' } } })
    expect(custom.textarea.class).toContain('font-mono')
    expect(custom.textarea.class).toContain('resize-y') // pt перекрывает дельту autosize
    expect(custom.field.style).toEqual({ borderWidth: '2px' })

    const f = mountTextarea({ error: true, label: 'Ошибка' })
    expect(f.textarea.getAttribute('aria-invalid')).toBe('true')
  })
})

describe('SkTextarea: autosize на клиенте и SSR', () => {
  it('autosize подстраивает высоту по scrollHeight при вводе и внешнем изменении modelValue', async () => {
    let sh = 96
    const f = mountTextarea({ autosize: true, modelValue: 'одна строка' })
    Object.defineProperty(f.textarea, 'scrollHeight', { configurable: true, get: () => sh })
    f.textarea.style.height = ''
    f.textarea.dispatchEvent(new Event('input', { bubbles: true }))
    expect(f.textarea.style.height).toBe('96px')

    sh = 160
    f.model.value = 'строка 1\nстрока 2\nстрока 3'
    await flush()
    expect(f.textarea.style.height).toBe('160px')

    // Без autosize высота не перезаписывается, класс resize-y возвращается при выключении autosize
    const host2 = document.createElement('div')
    document.body.appendChild(host2)
    const autoRef = ref(true)
    const app2 = createApp(defineComponent({
      setup: () => () => h(SkTextarea as Component, { autosize: autoRef.value }),
    }))
    mounted.push(app2)
    app2.mount(host2)
    const ta2 = host2.querySelector('textarea')!
    await flush()
    ta2.style.height = '240px'
    autoRef.value = false
    await flush()
    expect(ta2.style.height).toBe('')
    expect(ta2.className).toContain('resize-y')
  })

  it('SSR (renderToString, onMounted не вызывается): рендер с autosize не падает и не ставит px-высоту', async () => {
    const html = await renderToString(h(SkTextarea, {
      modelValue: 'первая\nвторая',
      autosize: true,
      rows: 3,
      label: 'Сообщение',
    }))
    expect(html).toContain('<textarea')
    expect(html).toContain('rows="3"')
    expect(html).toContain('первая')
    expect(html).not.toMatch(/height:\s*\d+px/)
  })
})
