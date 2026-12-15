/**
 * Рендер-тесты SkConfirmDialog (E26): кнопки диалога без pt идут по
 * собственному каскаду (пресет кнопки из шкурки), с pt — переданная строка
 * root.class дополняет пресет кнопки (tailwind-merge: конфликтующие классы
 * остаются от pt, неконфликтующие классы пресета сохраняются). До E26
 * resolveConfirmDialogPt шил секциям кнопок root.class ?? '' — пустая строка
 * побеждала пресет в resolveButtonPt, и кнопки рендерились голыми (class="").
 * Проверяются обе стороны рендера: SSR (renderToString) и клиент (mount).
 * #imports подменён заглушкой; окружение happy-dom — только у этого файла.
 */
// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { createApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import SkConfirmDialog from '../src/runtime/components/confirmDialog.vue'

const BASE_PROPS = { modelValue: true, title: 'Тест', message: 'Проверка', severity: 'error' } as const
const PT_CANCEL = {
  pt: { cancelButton: { root: { class: 'my-cancel' } } },
} as const

/** Кнопка диалога по её тексту в HTML-строке (SSR): текст вычищается от SSR-комментариев фрагментов и вложенных тегов. */
function buttonClassInHtml(html: string, label: string): string | undefined {
  for (const m of html.matchAll(/<button[^>]*class="([^"]*)"[^>]*>([\s\S]*?)<\/button>/g)) {
    const text = m[2].replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, '')
    if (text.includes(label)) return m[1]
  }
  return undefined
}

/** Кнопка диалога по её тексту в живом DOM (клиент). */
function buttonClassInDom(label: string): string | undefined {
  const buttons = [...document.querySelectorAll('button')]
  const found = buttons.find((el) => el.textContent?.includes(label))
  return found?.getAttribute('class') ?? undefined
}

async function renderSsr(props: Record<string, unknown>): Promise<string> {
  const ctx: Record<string, Record<string, string>> = {}
  const html = await renderToString(h(SkConfirmDialog, props), ctx)
  // Панель телепортируется в body: содержимое приходит в ctx.teleports
  const teleported = Object.values(ctx.teleports ?? {}).join('\n')
  return `${html}\n${teleported}`
}

function mountClient(props: Record<string, unknown>): void {
  // happy-dom держит один документ на файл: предыдущий кейс мог оставить
  // смонтированный диалог — ищем кнопки только в свежем дереве
  document.body.innerHTML = ''
  const host = document.createElement('div')
  document.body.appendChild(host)
  createApp(SkConfirmDialog, props).mount(host)
}

describe('SkConfirmDialog: кнопки в каскаде (E26)', () => {
  it('SSR, без pt: обе кнопки одеты пресетом кнопки, class не пуст', async () => {
    const html = await renderSsr(BASE_PROPS)
    const cancel = buttonClassInHtml(html, 'Отмена')
    const confirm = buttonClassInHtml(html, 'Подтвердить')
    expect(cancel, 'у кнопки отмены пустой class').toBeTruthy()
    expect(confirm, 'у кнопки подтверждения пустой class').toBeTruthy()
    // Пресет SkButton: base начинается с inline-flex; secondary — text-secondary,
    // error-filled — bg-danger (роль danger дефолтной шкурки)
    expect(cancel).toContain('inline-flex')
    expect(cancel).toContain('text-[#c9cdd4]')
    expect(confirm).toContain('inline-flex')
    expect(confirm).toContain('bg-[#f87171]')
  })

  it('SSR, с pt.cancelButton: строка дополняет пресет кнопки; соседняя кнопка без pt — одета', async () => {
    const html = await renderSsr({ ...BASE_PROPS, ...PT_CANCEL })
    const cancel = buttonClassInHtml(html, 'Отмена')
    const confirm = buttonClassInHtml(html, 'Подтвердить')
    expect(cancel).toContain('my-cancel')
    expect(cancel).toContain('inline-flex') // пресет не стёрт
    expect(cancel).toContain('text-[#c9cdd4]') // цвет severity secondary на месте
    expect(confirm).toContain('inline-flex')
    expect(confirm).toContain('bg-[#f87171]')
  })

  it('клиент, без pt: обе кнопки одеты пресетом кнопки, class не пуст', () => {
    mountClient(BASE_PROPS)
    const cancel = buttonClassInDom('Отмена')
    const confirm = buttonClassInDom('Подтвердить')
    expect(cancel, 'у кнопки отмены пустой class').toBeTruthy()
    expect(confirm, 'у кнопки подтверждения пустой class').toBeTruthy()
    expect(cancel).toContain('inline-flex')
    expect(cancel).toContain('text-[#c9cdd4]')
    expect(confirm).toContain('inline-flex')
    expect(confirm).toContain('bg-[#f87171]')
  })

  it('клиент, с pt.cancelButton: строка дополняет пресет кнопки; соседняя кнопка без pt — одета', () => {
    mountClient({ ...BASE_PROPS, ...PT_CANCEL })
    const cancel = buttonClassInDom('Отмена')
    const confirm = buttonClassInDom('Подтвердить')
    expect(cancel).toContain('my-cancel')
    expect(cancel).toContain('inline-flex') // пресет не стёрт
    expect(cancel).toContain('text-[#c9cdd4]') // цвет severity secondary на месте
    expect(confirm).toContain('inline-flex')
    expect(confirm).toContain('bg-[#f87171]')
  })
})
