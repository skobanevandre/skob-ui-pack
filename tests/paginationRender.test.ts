/**
 * Рендер-тесты SkPagination: классическое окно страниц из skPaginationPages.
 * Проверяются обе стороны рендера: SSR (renderToString) и клиент (mount).
 * SSR: края ряда (первая/последняя кнопка disabled), доборное окно у краёв,
 * «1 … 990» без соседей больше не воспроизводится при мусорной модели,
 * малый список — все страницы подряд, пустой рендер при total=0 и
 * pageSize=0. Клиент: клики по странице и «Назад» эмитят update:modelValue,
 * клик по «…» и по disabled-стрелке не эмитит ничего (гард setPage/prevPage
 * страхует даже если окружение проигнорирует disabled).
 * #imports подменён заглушкой; окружение happy-dom — только у этого файла.
 */
// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { createApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import SkPagination from '../src/runtime/components/pagination.vue'

/** Атрибуты кнопки по её тексту в HTML-строке (SSR): текст вычищается от SSR-комментариев фрагментов и вложенных тегов. */
function buttonAttrsInHtml(html: string, label: string): string | undefined {
  for (const m of html.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)) {
    const text = m[2].replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, '')
    if (text.trim() === label) return m[1]
  }
  return undefined
}

async function renderSsr(props: Record<string, unknown>): Promise<string> {
  return renderToString(h(SkPagination, props))
}

function mountClient(props: Record<string, unknown>, captured: number[]): void {
  // happy-dom держит один документ на файл: предыдущий кейс мог оставить
  // смонтированную пагинацию — ищем кнопки только в свежем дереве
  document.body.innerHTML = ''
  const host = document.createElement('div')
  document.body.appendChild(host)
  createApp(SkPagination, { ...props, 'onUpdate:modelValue': (v: number) => captured.push(v) }).mount(host)
}

function buttonInDom(label: string): HTMLButtonElement | undefined {
  return [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === label)
}

describe('SkPagination: SSR — классическое окно страниц', () => {
  it('990 страниц, первая: края, «1…5», многоточие и 990; Назад disabled, Вперёд — нет', async () => {
    const html = await renderSsr({ modelValue: 1, total: 19800, pageSize: 20 })
    for (const page of ['1', '2', '3', '4', '5', '990']) {
      expect(buttonAttrsInHtml(html, page), `нет кнопки «${page}»`).toBeTruthy()
    }
    const dots = buttonAttrsInHtml(html, '…')
    expect(dots, 'нет многоточия').toBeTruthy()
    expect(dots).toContain('disabled')
    const prev = buttonAttrsInHtml(html, 'Назад')
    const next = buttonAttrsInHtml(html, 'Вперёд')
    expect(prev, 'нет кнопки «Назад»').toBeTruthy()
    expect(next, 'нет кнопки «Вперёд»').toBeTruthy()
    expect(prev).toContain('disabled')
    expect(next).not.toContain('disabled')
  })

  it('990 страниц, последняя: Вперёд disabled, есть 986–990, Назад — не disabled', async () => {
    const html = await renderSsr({ modelValue: 990, total: 19800, pageSize: 20 })
    for (const page of ['986', '987', '988', '989', '990']) {
      expect(buttonAttrsInHtml(html, page), `нет кнопки «${page}»`).toBeTruthy()
    }
    expect(buttonAttrsInHtml(html, 'Вперёд')).toContain('disabled')
    expect(buttonAttrsInHtml(html, 'Назад')).not.toContain('disabled')
  })

  it('мусорная модель (NaN) не воспроизводит «1 … 990»: соседи 1 и 2 добраны', async () => {
    const html = await renderSsr({ modelValue: Number.NaN, total: 19800, pageSize: 20 })
    expect(buttonAttrsInHtml(html, '1')).toBeTruthy()
    expect(buttonAttrsInHtml(html, '2')).toBeTruthy()
    expect(buttonAttrsInHtml(html, '…')).toBeTruthy()
    expect(buttonAttrsInHtml(html, '990')).toBeTruthy()
  })

  it('малый список: 42/10 — пять страниц подряд, без многоточия', async () => {
    const html = await renderSsr({ modelValue: 2, total: 42, pageSize: 10 })
    for (const page of ['1', '2', '3', '4', '5']) {
      expect(buttonAttrsInHtml(html, page), `нет кнопки «${page}»`).toBeTruthy()
    }
    expect(buttonAttrsInHtml(html, '…')).toBeUndefined()
  })

  it('total=0 и pageSize=0 — пустой рендер без кнопок', async () => {
    expect(await renderSsr({ modelValue: 1, total: 0, pageSize: 10 })).not.toContain('<button')
    expect(await renderSsr({ modelValue: 1, total: 42, pageSize: 0 })).not.toContain('<button')
  })
})

describe('SkPagination: клиент — клики и защита от эмита', () => {
  it('клик по «3» эмитит 3, «Назад» после него — 1', () => {
    const captured: number[] = []
    mountClient({ modelValue: 2, total: 42, pageSize: 10 }, captured)
    buttonInDom('3')!.click()
    expect(captured).toEqual([3])
    buttonInDom('Назад')!.click()
    expect(captured).toEqual([3, 1])
  })

  it('клик по «…» не эмитит ничего, кнопка disabled', () => {
    const captured: number[] = []
    mountClient({ modelValue: 2, total: 19800, pageSize: 20 }, captured)
    const dots = buttonInDom('…')!
    expect(dots.disabled).toBe(true)
    dots.click()
    expect(captured).toEqual([])
  })

  it('«Назад» на первой странице disabled и не эмитит', () => {
    const captured: number[] = []
    mountClient({ modelValue: 1, total: 42, pageSize: 10 }, captured)
    const prev = buttonInDom('Назад')!
    expect(prev.disabled).toBe(true)
    prev.click()
    expect(captured).toEqual([])
  })

  it('total=0 — рендер пустой, кликать нечего', () => {
    const captured: number[] = []
    mountClient({ modelValue: 1, total: 0, pageSize: 10 }, captured)
    expect(document.querySelectorAll('button')).toHaveLength(0)
    expect(captured).toEqual([])
  })
})
