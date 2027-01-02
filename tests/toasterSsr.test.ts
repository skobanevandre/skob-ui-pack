/**
 * Тесты SSR-безопасности SkToaster: на сервере (renderToString, где
 * onMounted не вызывается) компонент НЕ создаёт Teleport и не пишет в
 * ctx.teleports.body — потребителю не нужен <ClientOnly>. После клиентского
 * монтирования флаг mounted включает Teleport, и накопленная ранее в
 * useState('sk-toasts') очередь отрисовывается в body; новые тосты
 * появляются и закрываются крестиком. Окружение happy-dom — только у
 * этого файла; приложения размонтируются до очистки body.
 */
// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createApp, h, nextTick } from 'vue'
import type { App } from 'vue'
import { renderToString } from 'vue/server-renderer'
import SkToaster from '../src/runtime/components/toaster.vue'
import { useSkToast } from '../src/runtime/composables/useSkToast'

const mounted: App[] = []

beforeEach(() => {
  useSkToast().toasts.value = []
})

afterEach(() => {
  for (const app of mounted) app.unmount()
  mounted.length = 0
  document.body.innerHTML = ''
  useSkToast().toasts.value = []
})

async function flush(): Promise<void> {
  await nextTick()
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 30))
  await nextTick()
}

describe('SkToaster: SSR без ClientOnly и отрисовка после монтирования', () => {
  it('SSR: даже с непустой очередью телепорта нет — teleports пуст, разметки стека в HTML нет', async () => {
    useSkToast().add({ message: 'Тост, накопленный на сервере', autoClose: false })
    const ctx: Record<string, Record<string, string>> = {}
    const html = await renderToString(h(SkToaster), ctx)
    expect(Object.keys(ctx.teleports ?? {})).toHaveLength(0)
    expect(ctx.teleports?.body ?? '').toBe('')
    expect(html).not.toContain('aria-live')
    expect(html).not.toContain('Тост, накопленный на сервере')
  })

  it('клиент: после монтирования стек телепортируется в body и показывает тосты, накопленные до монтирования', async () => {
    useSkToast().add({ message: 'Первый тост', autoClose: false })
    useSkToast().add({ message: 'Второй тост', autoClose: false })

    const host = document.createElement('div')
    document.body.appendChild(host)
    const app = createApp(SkToaster)
    mounted.push(app)
    app.mount(host)
    await flush()

    const liveRegion = document.body.querySelector('[aria-live="polite"]')
    expect(liveRegion, 'стек не появился в body').toBeTruthy()
    expect(host.contains(liveRegion)).toBe(false) // именно Teleport в body
    const cards = [...document.body.querySelectorAll('[role="status"]')]
    expect(cards.map((c) => c.textContent)).toEqual([
      expect.stringContaining('Первый тост'),
      expect.stringContaining('Второй тост'),
    ])

    // Новый тост после монтирования тоже появляется и закрывается крестиком
    useSkToast().info('Третий тост', { autoClose: false })
    await flush()
    expect(document.body.querySelectorAll('[role="status"]')).toHaveLength(3)

    const closeButtons = document.body.querySelectorAll<HTMLButtonElement>('[role="status"] button')
    closeButtons[2]!.click()
    await flush()
    expect(document.body.querySelectorAll('[role="status"]')).toHaveLength(2)
  })
})
