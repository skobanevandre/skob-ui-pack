/**
 * Рендер-тесты слота #footer у SkDialog: подвал рисуется после области
 * контента и СНАРУЖИ её overflow-скролла, только когда слот передан;
 * секция pt.footer дополняет строку шкурки. Закрытие диалога крестиком
 * и Escape при наличии футера не меняется. Окружение happy-dom — только
 * у этого файла; приложения размонтируются до очистки body.
 */
// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h, nextTick } from 'vue'
import type { App } from 'vue'
import SkDialog from '../src/runtime/components/dialog.vue'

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

async function mountDialog(props: Record<string, unknown>, withFooter: boolean): Promise<HTMLElement> {
  document.body.innerHTML = ''
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = createApp({
    render: () =>
      h(
        SkDialog,
        props,
        {
          default: () => h('p', { id: 'dialog-body' }, 'Текст диалога'),
          ...(withFooter
            ? { footer: () => h('div', { id: 'dialog-footer' }, [h('button', { id: 'footer-ok', type: 'button' }, 'ОК')]) }
            : {}),
        },
      ),
  })
  mounted.push(app)
  app.mount(host)
  await flush()
  return host
}

describe('SkDialog: слот #footer', () => {
  it('без слота footer панель не рисует подвал (даже если задан pt.footer)', async () => {
    await mountDialog({ modelValue: true, title: 'Без подвала', pt: { footer: { class: 'footer-marker' } } }, false)
    const panel = document.querySelector('[role="dialog"]')!
    expect(panel, 'панель не открылась').toBeTruthy()
    expect(document.querySelector('#dialog-body')).toBeTruthy()
    expect(document.querySelector('#dialog-footer')).toBeNull()
    expect(panel.querySelector('.footer-marker')).toBeNull()
  })

  it('со слотом footer подвал внутри панели, но ВНЕ скролл-контейнера и после него', async () => {
    await mountDialog(
      {
        modelValue: true,
        title: 'С подвалом',
        pt: { footer: { class: 'my-footer-cls', style: { marginTop: '12px' } } },
      },
      true,
    )
    const panel = document.querySelector('[role="dialog"]')!
    const content = panel.querySelector<HTMLElement>('.overflow-y-auto')!
    const footerBox = document.querySelector<HTMLElement>('#dialog-footer')!
    expect(content, 'скролл-область контента не найдена').toBeTruthy()
    expect(footerBox, 'подвал из слота не отрисовался').toBeTruthy()
    expect(panel.contains(footerBox)).toBe(true)
    expect(content.contains(footerBox)).toBe(false)

    const footerSection = footerBox.parentElement!
    expect(footerSection).not.toBe(content)
    expect(panel.contains(footerSection)).toBe(true)
    // Порядок в DOM: область контента идёт раньше подвала
    expect(content.compareDocumentPosition(footerSection) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    // Склейка pt.footer со строкой шкурки
    expect(footerSection.classList.contains('my-footer-cls')).toBe(true)
    expect(footerSection.classList.contains('justify-end')).toBe(true)
    expect(footerSection.classList.contains('flex')).toBe(true)
    expect(footerSection.style.marginTop).toBe('12px')
    expect(footerSection.classList.contains('border-t')).toBe(true)
  })

  it('фокус при открытии — в контент (не в кнопку футера), Escape закрывает диалог с подвалом', async () => {
    const closed: boolean[] = []
    await mountDialog({ modelValue: true, title: 'Фокус', 'onUpdate:modelValue': (v: boolean) => closed.push(v) }, true)
    // В контенте кнопок нет — focusFirstElement ставит фокус в панель (контент и футер вне contentFocusables)
    const panel = document.querySelector<HTMLElement>('[role="dialog"]')!
    expect(document.activeElement).toBe(panel)
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await nextTick()
    expect(closed).toEqual([false])
  })
})
