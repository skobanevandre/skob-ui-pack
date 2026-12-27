/**
 * Рендер-тест SkDialog: начальный фокус уходит в первый фокусируемый элемент
 * контента, а не в крестик шапки (обещание доки; крестик — первый focusable
 * в панели, поэтому scope начального фокуса — обёртка контента). Если в
 * контенте фокусируемых нет — фокус в панель. Окружение happy-dom —
 * только у этого файла.
 */
// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { createApp, h, nextTick } from 'vue'
import SkDialog from '../src/runtime/components/dialog.vue'

async function mountOpen(props: Record<string, unknown>, slot?: () => unknown): Promise<void> {
  // happy-dom держит один документ на файл: чистим дерево от прошлого кейса
  document.body.innerHTML = ''
  const host = document.createElement('div')
  document.body.appendChild(host)
  // Слоты корневого компонента пробрасываются через h: у createApp детей нет
  createApp({ render: () => h(SkDialog, props, slot ? { default: slot } : {}) }).mount(host)
  // activate() → focusFirstElement() → nextTick: даём очередь микротасков
  await nextTick()
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
}

describe('SkDialog: начальный фокус', () => {
  it('открытый диалог: фокус в кнопке контента, не в крестике', async () => {
    await mountOpen({ modelValue: true, title: 'Тест' }, () => h('button', { id: 'content-target' }, 'Сохранить'))
    const closeButton = [...document.querySelectorAll('button')].find((b) => b.id !== 'content-target')
    expect(closeButton, 'крестик не отрисовался').toBeTruthy()
    expect(document.activeElement?.id).toBe('content-target')
    expect(document.activeElement).not.toBe(closeButton)
  })

  it('в контенте нет фокусируемых — фокус в панель', async () => {
    await mountOpen({ modelValue: true, title: 'Тест', showClose: false })
    const panel = document.querySelector('[role="dialog"]')
    expect(panel?.contains(document.activeElement)).toBe(true)
  })
})
