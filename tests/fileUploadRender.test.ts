/**
 * Рендер- и поведенческие тесты SkFileUpload: emit select (change и drop,
 * только непустой массив), сброс input.value, блокировка при disabled/uploading,
 * локаль подписей, слот по умолчанию, отсутствие сетевых запросов и валидность
 * секции fileUpload шкурки. Окружение happy-dom; приложения размонтируются
 * до очистки body.
 */
// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick } from 'vue'
import type { App, Component } from 'vue'
import SkFileUpload from '../src/runtime/components/fileUpload.vue'
import { defaultSkin } from '../src/skin/defaultSkin'
import { skSkinComponents } from '../src/skin/types'
import { validateSkinComponents } from '../src/skin/validateSkin'
import { useSkLocale } from '../src/runtime/composables/useSkLocale'
import * as skUtils from '../src/utils'
import { __resetStates, __setSkobUiLocale } from './stubs/imports'

const mounted: App[] = []

beforeEach(() => {
  __resetStates()
  __setSkobUiLocale(undefined)
})

afterEach(() => {
  for (const app of mounted) app.unmount()
  mounted.length = 0
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  __resetStates()
  __setSkobUiLocale(undefined)
})

async function flush(): Promise<void> {
  await nextTick()
  await nextTick()
}

function makeFile(name = 'doc.txt'): File {
  return new File(['content'], name, { type: 'text/plain' })
}

/** Подменяет value скрытого input своим хранилищем, чтобы проверить сброс в '' */
function stubInputValue(input: HTMLInputElement, initial = 'C:\\fakepath\\doc.txt'): { current: string } {
  const box = { current: initial }
  Object.defineProperty(input, 'value', {
    configurable: true,
    get: () => box.current,
    set: (v: string) => {
      box.current = v
    },
  })
  return box
}

function setInputFiles(input: HTMLInputElement, files: File[]): void {
  Object.defineProperty(input, 'files', { configurable: true, get: () => files })
}

function dragEvent(type: string, files?: File[]): DragEvent {
  const ev = new Event(type, { bubbles: true, cancelable: true }) as DragEvent
  if (files !== undefined) {
    Object.defineProperty(ev, 'dataTransfer', { configurable: true, value: { files } })
  }
  return ev
}

function mountUpload(props: Record<string, unknown> = {}, slots?: Record<string, () => unknown>) {
  const onSelect = vi.fn()
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = createApp(defineComponent({
    setup() {
      return () =>
        h(SkFileUpload as Component, { ...props, onSelect }, slots)
    },
  }))
  mounted.push(app)
  app.mount(host)
  const button = host.querySelector('button') as HTMLButtonElement
  const input = host.querySelector('input[type="file"]') as HTMLInputElement
  return { host, button, input, onSelect }
}

describe('SkFileUpload: пропсы, локаль и слот', () => {
  it('дефолты универсальные: accept пустой, multiple=true, подписи из словаря локали и реактивный перевод', async () => {
    const f = mountUpload()
    expect(f.input.getAttribute('accept') ?? '').toBe('')
    expect(f.input.multiple).toBe(true)
    expect(f.host.textContent).toContain('Выберите файлы')
    expect(f.host.textContent).toContain('Перетащите файлы сюда или нажмите для выбора')

    useSkLocale().locale.value = 'en'
    await flush()
    expect(f.host.textContent).toContain('Choose files')
    expect(f.host.textContent).toContain('Drag files here or click to browse')

    const g = mountUpload({ label: 'Фото товара', hint: '', accept: 'image/jpeg,image/png,image/webp', multiple: false })
    expect(g.input.getAttribute('accept')).toBe('image/jpeg,image/png,image/webp')
    expect(g.input.multiple).toBe(false)
    expect(g.host.textContent).toContain('Фото товара')
    expect(g.host.textContent).not.toContain('Перетащите')
  })

  it('uploading показывает спиннер и текст локали вместо подписи, при custom label aria-label остаётся', async () => {
    const f = mountUpload({ uploading: true, label: 'Прикрепить' })
    expect(f.button.getAttribute('aria-busy')).toBe('true')
    expect(f.button.getAttribute('aria-label')).toBe('Прикрепить')
    expect(f.host.querySelector('.animate-spin')).toBeTruthy()
    expect(f.host.textContent).toContain('Загрузка…')
    expect(f.host.textContent).not.toContain('Прикрепить')
  })

  it('свой слот default заменяет иконку/подпись/подсказку, но клик и drop работают', async () => {
    const clickSpy = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {})
    const f = mountUpload({}, { default: () => h('span', { class: 'my-drop-content' }, 'Своя плашка') })
    expect(f.host.querySelector('.my-drop-content')?.textContent).toBe('Своя плашка')
    expect(f.host.querySelector('svg')).toBeNull()
    expect(f.host.textContent).not.toContain('Выберите файлы')

    f.button.click()
    expect(clickSpy).toHaveBeenCalledTimes(1)

    const file = makeFile()
    f.button.dispatchEvent(dragEvent('drop', [file]))
    expect(f.onSelect).toHaveBeenCalledTimes(1)
    expect(f.onSelect.mock.calls[0]![0]).toEqual([file])
  })
})

describe('SkFileUpload: select, сброс input.value, drag/drop и сеть', () => {
  it('change эмитит select с File[], сбрасывает input.value и повторный выбор того же файла снова эмитит', () => {
    const f = mountUpload()
    const val = stubInputValue(f.input)
    const file = makeFile('same.txt')
    setInputFiles(f.input, [file])

    f.input.dispatchEvent(new Event('change', { bubbles: true }))
    expect(f.onSelect).toHaveBeenCalledTimes(1)
    expect(f.onSelect.mock.calls[0]![0]).toEqual([file])
    expect(val.current).toBe('')

    val.current = 'C:\\fakepath\\same.txt'
    f.input.dispatchEvent(new Event('change', { bubbles: true }))
    expect(f.onSelect).toHaveBeenCalledTimes(2)
    expect(val.current).toBe('')
  })

  it('пустой выбор или пустой drop НЕ эмитят select (только непустой массив), drop вызывает preventDefault', () => {
    const f = mountUpload()
    stubInputValue(f.input)
    setInputFiles(f.input, [])
    f.input.dispatchEvent(new Event('change', { bubbles: true }))
    expect(f.onSelect).not.toHaveBeenCalled()

    const dropEv = dragEvent('drop', [])
    f.button.dispatchEvent(dropEv)
    expect(dropEv.defaultPrevented).toBe(true)
    expect(f.onSelect).not.toHaveBeenCalled()
  })

  it('dragenter/dragover/dragleave подсвечивают плитку и делают preventDefault, drop отдаёт файлы и снимает подсветку', async () => {
    const f = mountUpload()
    const idleClass = f.button.className

    const over = dragEvent('dragover', [makeFile()])
    f.button.dispatchEvent(over)
    await flush()
    expect(over.defaultPrevented).toBe(true)
    expect(f.button.className).not.toBe(idleClass)
    expect(f.button.className).toContain('border-[#b0b8c4]') // роль accent в состоянии dragging

    const leave = dragEvent('dragleave')
    f.button.dispatchEvent(leave)
    await flush()
    expect(leave.defaultPrevented).toBe(true)
    expect(f.button.className).toBe(idleClass)

    f.button.dispatchEvent(dragEvent('dragenter'))
    await flush()
    expect(f.button.className).not.toBe(idleClass)
    const files = [makeFile('1.png'), makeFile('2.png')]
    const drop = dragEvent('drop', files)
    f.button.dispatchEvent(drop)
    await flush()
    expect(drop.defaultPrevented).toBe(true)
    expect(f.onSelect).toHaveBeenCalledTimes(1)
    expect(f.onSelect.mock.calls[0]![0]).toEqual(files)
    expect(f.button.className).toBe(idleClass)
  })

  it('клик открывает диалог через input.click(), при disabled/uploading ни клик, ни drop, ни change не отдают файлы', () => {
    const clickSpy = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {})

    const enabled = mountUpload()
    enabled.button.click()
    expect(clickSpy).toHaveBeenCalledTimes(1)

    for (const props of [{ disabled: true }, { uploading: true }]) {
      const f = mountUpload(props)
      expect(f.button.disabled).toBe(true)
      expect(f.input.disabled).toBe(true)
      f.button.click()
      f.button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))

      f.button.dispatchEvent(dragEvent('dragover'))
      f.button.dispatchEvent(dragEvent('dragenter'))
      f.button.dispatchEvent(dragEvent('drop', [makeFile()]))

      const val = stubInputValue(f.input, 'C:\\fakepath\\a.txt')
      setInputFiles(f.input, [makeFile()])
      f.input.dispatchEvent(new Event('change', { bubbles: true }))

      expect(f.onSelect, JSON.stringify(props)).not.toHaveBeenCalled()
      expect(val.current).toBe('')
    }
    expect(clickSpy).toHaveBeenCalledTimes(1)
  })

  it('не делает сетевых запросов (fetch / XMLHttpRequest не вызываются)', () => {
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    const xhrOpen = vi.spyOn(XMLHttpRequest.prototype, 'open').mockImplementation(() => {})
    vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {})

    const f = mountUpload()
    f.button.click()
    const val = stubInputValue(f.input)
    setInputFiles(f.input, [makeFile()])
    f.input.dispatchEvent(new Event('change', { bubbles: true }))
    f.button.dispatchEvent(dragEvent('drop', [makeFile('b.txt')]))
    expect(val.current).toBe('')
    expect(f.onSelect).toHaveBeenCalledTimes(2)
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(xhrOpen).not.toHaveBeenCalled()
  })
})

describe('SkFileUpload: шкурка и PassThrough', () => {
  it('секция fileUpload в defaultSkin и skSkinComponents, без hex и проектных классов, валидатор структуры её знает', () => {
    expect(skSkinComponents).toContain('fileUpload')
    expect(typeof skUtils.resolveFileUploadPt).toBe('function')
    const json = JSON.stringify(defaultSkin.components.fileUpload)
    expect(json).not.toContain('#')
    expect(json).not.toContain('shell-')
    expect(json).not.toContain('dusty-')

    expect(validateSkinComponents({ fileUpload: { tile: 'p-8', dragging: 'border-accent' } })).toEqual([])
    expect(validateSkinComponents({ fileUpload: { tile: { class: 'p-8' } } }).length).toBeGreaterThan(0)
    expect(validateSkinComponents({ fileUpload: { tyle: 'x' } }).join(' ')).toContain('components.fileUpload.tyle')
  })
})
