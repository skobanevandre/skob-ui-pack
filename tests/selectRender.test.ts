/**
 * Рендер-тесты SkSelect (E25): строковые и числовые опции — сразу подпись и
 * значение. До E25 маппер читал record[optionLabel] и у строки получал '' —
 * триггер показывал «—», опции рендерились без текста, хотя манифест
 * обещает «строки и числа или любые объекты». Окружение happy-dom — только
 * у этого файла; #imports подменён заглушкой (vitest.config).
 */
// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { createApp, h, nextTick } from 'vue'
import { renderToString } from 'vue/server-renderer'
import SkSelect from '../src/runtime/components/select.vue'

/** Класс триггера по атрибутам: единственная кнопка компонента. */
async function ssrTrigger(props: Record<string, unknown>): Promise<string> {
  const ctx: Record<string, Record<string, string>> = {}
  const html = await renderToString(h(SkSelect, props), ctx)
  return `${html}\n${Object.values(ctx.teleports ?? {}).join('\n')}`
}

function mountClient(props: Record<string, unknown>): HTMLElement {
  document.body.innerHTML = ''
  const host = document.createElement('div')
  document.body.appendChild(host)
  createApp(SkSelect, props).mount(host)
  return host
}

describe('SkSelect: строковые и числовые опции (E25)', () => {
  it('SSR: выбранная строка показывается на триггере (₽), а не прочерк-заглушка', async () => {
    const html = await ssrTrigger({ modelValue: '₽', options: ['₽', '$', '€'] })
    expect(html).toContain('<!--[-->₽<!--]-->')
  })

  it('SSR: числа — подпись String(число), значение само число', async () => {
    const html = await ssrTrigger({ modelValue: 2, options: [1, 2, 3] })
    expect(html).toContain('>2<')
  })

  it('клиент: клик по триггеру открывает панель с текстами строковых опций', async () => {
    const host = mountClient({ modelValue: '₽', options: ['₽', '$', '€'] })
    const trigger = host.querySelector('button')!
    trigger.click()
    await nextTick()
    const panelText = document.body.textContent ?? ''
    for (const label of ['₽', '$', '€']) {
      expect(panelText, `в панели нет опции ${label}`).toContain(label)
    }
  })

  it('клиент: объектные опции работают как раньше (ветка объектов не сломана)', () => {
    const host = mountClient({
      modelValue: 'rub',
      options: [
        { label: 'Рубль', value: 'rub' },
        { label: 'Доллар', value: 'usd' },
      ],
    })
    const trigger = host.querySelector('button')
    expect(trigger?.textContent).toContain('Рубль')
  })
})
