import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  resolveAlertPt,
  resolveButtonPt,
  resolveCardPt,
  resolveCheckboxPt,
  resolveConfirmDialogPt,
  resolveDatePickerPt,
  resolveInputPt,
  resolveLabelPt,
  resolvePaginationPt,
  resolvePopoverPt,
  resolveSelectOption,
  resolveSelectPt,
  resolveTablePt,
  resolveToasterPt,
  resolveToastIcon,
  resolveTogglePt,
  resetPtShapeWarnings,
  skNavItemValue,
  warnPtShape,
} from '../src/runtime/utils/passThrough'
import { setSkSkinPatch } from '../src/runtime/composables/useSkSkin'
import { useSkToast } from '../src/runtime/composables/useSkToast'
import { skSkins } from '../src/skins/themes'
import { __resetStates, __setNoNuxtContext } from './stubs/imports'

afterEach(() => {
  setSkSkinPatch(undefined)
  __setNoNuxtContext(false)
  __resetStates()
})

describe('useSkToast', () => {
  it('add/remove ведут общую очередь, шорткат задаёт тип и дефолты', () => {
    __resetStates()
    const toast = useSkToast()
    const id = toast.add({ message: 'привет' })
    expect(toast.toasts.value).toHaveLength(1)
    expect(toast.toasts.value[0]).toMatchObject({ type: 'info', duration: 3000, autoClose: true })
    // другой вызов composable видит ту же очередь
    const another = useSkToast()
    expect(another.toasts.value).toHaveLength(1)
    toast.success('ок')
    expect(toast.toasts.value[1]!.type).toBe('success')
    toast.remove(id)
    expect(toast.toasts.value).toHaveLength(1)
    expect(toast.toasts.value[0]!.message).toBe('ок')
  })
})

describe('шкурка по умолчанию: resolve-функции отдают резолвнутые строки', () => {
  it('кнопка: геометрия варианта + цвета severity; классы — литералы, без алиасов', () => {
    const resolved = resolveButtonPt('default', 'default')
    expect(resolved.root.class).toContain('rounded-[9999px]')
    expect(resolved.root.class).toContain('bg-[linear-gradient(135deg,#b0b8c4,#9ca3af)]')
    expect(resolved.root.class).not.toContain('panel')
    expect(resolved.root.class).not.toContain('silver')

    const secondary = resolveButtonPt('secondary', 'default')
    expect(secondary.root.class).toContain('border-[rgb(156_163_175/0.08)]')
    expect(secondary.root.class).toContain('hover:border-[rgb(156_163_175/0.2)]')
  })

  it('поле: рамка/фон — литералы панели, ошибка красит рамку error-ом', () => {
    const normal = resolveInputPt({})
    expect(normal.field.class).toContain('bg-[rgb(22_26_32/0.55)]')
    expect(normal.field.class).toContain('border-[rgb(156_163_175/0.08)]')
    expect(normal.field.class).toContain('focus-within:border-[#b0b8c4]')

    const error = resolveInputPt({ error: true })
    expect(error.field.class).toContain('border-[#f87171]')
    expect(error.field.class).not.toContain('focus-within:border-[#b0b8c4]')
  })

  it('ширина поля: без подписи — на всю ширину, боковая подпись сжимает, stretch возвращает', () => {
    expect(resolveInputPt({ hasLabel: true }).wrapper.class).not.toContain('w-full')
    expect(resolveInputPt({ hasLabel: true, labelPosition: 'top' }).wrapper.class).toContain('w-full')
    expect(resolveInputPt({ hasLabel: true, stretch: true }).wrapper.class).toContain('flex-1')
  })

  it('чекбокс и toggle: состояния в JS (checked), peer-* только фокус-ринг', () => {
    const checked = resolveCheckboxPt({ checked: true })
    expect(checked.box.class).toContain('bg-[#b0b8c4]')
    expect(checked.box.class).toContain('peer-focus-visible:ring-2')
    expect(checked.box.class).not.toContain('peer-checked:')

    const toggle = resolveTogglePt({ checked: true })
    expect(toggle.thumb.class).toContain('left-[calc(100%-21px)]')
    expect(toggle.track.class).toContain('bg-[#b0b8c4]')
  })

  it('select: открытие, выбранная опция серебром, панель на слое 110', () => {
    const open = resolveSelectPt({ open: true })
    expect(open.trigger.class).toContain('border-[#b0b8c4]')
    expect(open.panel.class).toContain('z-[110]')
    expect(open.panel.class).toContain('shadow-[0_8px_30px_rgb(0_0_0/0.35)]')

    const selected = resolveSelectOption({ selected: true })
    expect(selected.class).toContain('bg-[#b0b8c4]')
    expect(selected.class).toContain('text-[#0f1115]')
  })

  it('таблица: sortable и sticky-состояния добавляются по state', () => {
    const plain = resolveTablePt({})
    expect(plain.root.class).toContain('overflow-x-auto')
    expect(plain.headCell.class).not.toContain('cursor-pointer')

    const sticky = resolveTablePt({ sortable: true, stickyHeader: true })
    expect(sticky.root.class).toContain('overflow-y-auto')
    expect(sticky.headCell.class).toContain('cursor-pointer')
    expect(sticky.headCell.class).toContain('bg-[#0f1115]')
  })

  it('пагинация: current собирается из page+current', () => {
    const current = resolvePaginationPt({ current: true })
    expect(current.current.class).toContain('bg-[#b0b8c4]')
    expect(current.current.class).toContain('h-9')
  })

  it('тостер: угол и цвет иконки от типа', () => {
    const toaster = resolveToasterPt({ position: 'bottom-left' })
    expect(toaster.root.class).toContain('bottom-4')
    expect(toaster.toast.class).toContain('bg-[#0f1115]')
    expect(resolveToastIcon({ type: 'success' }).class).toContain('text-[#4ade80]')
  })

  it('поповер: позиция меняет сторону стрелки', () => {
    const top = resolvePopoverPt({ position: 'top' })
    expect(top.arrow.class).toContain('bottom-[-5px]')
    expect(top.panel.class).toContain('z-[9985]')
  })

  it('дата-пикер: поле и панель в геометрии шкурки', () => {
    const picker = resolveDatePickerPt({})
    expect(picker.panel.class).toContain('rounded-[10px]')
    expect(picker.field.class).toContain('focus-within:border-[#b0b8c4]')
  })

  it('алерт: корень собирается из base/severity/text шкурки', () => {
    const alert = resolveAlertPt('default')
    expect(alert.root.class).toContain('bg-[linear-gradient(135deg,#b0b8c4,#9ca3af)]')
    expect(alert.root.class).toContain('text-[#0f1115]')
  })
})

describe('каскад: pt на инстансе заменяет секцию целиком', () => {
  it('переданная секция полностью снимает строку шкурки', () => {
    const resolved = resolveCardPt({ root: { class: 'rounded-none border-dashed' } })
    expect(resolved.root.class).toBe('rounded-none border-dashed')
    // соседняя секция не задета
    expect(resolved.body.class).toContain('text-[#e5e7eb]')
  })

  it('pt undefined — composed строка шкурки', () => {
    expect(resolveLabelPt().root.class).toContain('text-[#6b7280]')
    expect(resolveLabelPt(undefined).root.class).toBe(resolveLabelPt().root.class)
  })

  it('стиль секции пробрасывается', () => {
    const resolved = resolveCardPt({ root: { style: { color: 'red' } } })
    expect(resolved.root.style).toEqual({ color: 'red' })
  })

  it('переключение шкурки на лету меняет строки resolve-функций', () => {
    const before = resolveInputPt({}).field.class
    expect(before).toContain('rounded-[10px]')

    // midnight крупнее радиусы и синее стекло
    setSkSkinPatch(skSkins.midnight)
    const after = resolveInputPt({}).field.class
    expect(after).toContain('rounded-[14px]')
    expect(after).toContain('bg-[rgb(13_18_34/0.5)]')

    // carbon плоский: панель почти непрозрачная
    setSkSkinPatch(skSkins.carbon)
    expect(resolveInputPt({}).field.class).toContain('bg-[rgb(28_28_28/0.92)]')

    setSkSkinPatch(undefined)
    expect(resolveInputPt({}).field.class).toBe(before)
  })

  it('патч потребителя: перекраска одним алиасом', () => {
    setSkSkinPatch({ defaults: { panel: 'bg-[#241c14]' } })
    expect(resolveInputPt({}).field.class).toContain('bg-[#241c14]')
    // строки шкурки, где панель не участвует, не тронуты
    expect(resolveInputPt({}).input.class).not.toContain('#241c14')
  })

  it('вне Nuxt-контекста resolve-функции не падают и отдают дефолтную шкурку', () => {
    __setNoNuxtContext(true)
    expect(resolveButtonPt('default', 'default').root.class).toContain('rounded-[9999px]')
  })
})

describe('skNavItemValue', () => {
  it('value, затем to, затем label', () => {
    expect(skNavItemValue({ label: 'А', value: 'a', to: '/a' })).toBe('a')
    expect(skNavItemValue({ label: 'А', to: '/a' })).toBe('/a')
    expect(skNavItemValue({ label: 'А' })).toBe('А')
  })
})

describe('warnPtShape (E20)', () => {
  let warnSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.mocked(console.warn).mockRestore()
  })

  beforeEach(() => {
    resetPtShapeWarnings()
    warnSpy.mockClear()
  })

  // Сломанная форма: тест намеренно передаёт значение вне типов
  const broken = <P>(v: unknown): P => v as P

  it('секция строкой предупреждает: компонент, секция и значение — в сообщении', () => {
    resolveCardPt(broken({ root: 'p-4 bg-panel' }))
    expect(warnSpy).toHaveBeenCalledTimes(1)
    const message = String(warnSpy.mock.calls[0]?.[0])
    expect(message).toContain('[SkCard]')
    expect(message).toContain('секция pt.root передана строкой («p-4 bg-panel»)')
    expect(message).toContain('{ class, style }')
  })

  it('повторная секция не спамит, другая секция или компонент предупреждают отдельно', () => {
    resolveCardPt(broken({ root: 'p-4' }))
    resolveCardPt(broken({ root: 'p-8' }))
    expect(warnSpy).toHaveBeenCalledTimes(1)
    resolveCardPt(broken({ body: 'p-4' }))
    expect(warnSpy).toHaveBeenCalledTimes(2)
    resolveLabelPt(broken({ root: 'p-4' }))
    expect(warnSpy).toHaveBeenCalledTimes(3)
  })

  it('resetPtShapeWarnings возвращает дедупликацию к исходной — предупреждение повторяется', () => {
    resolveCardPt(broken({ root: 'p-4' }))
    resolveCardPt(broken({ root: 'p-4' }))
    expect(warnSpy).toHaveBeenCalledTimes(1)
    resetPtShapeWarnings()
    resolveCardPt(broken({ root: 'p-4' }))
    expect(warnSpy).toHaveBeenCalledTimes(2)
  })

  it('корректные секции молчат; целиком не-объектный pt предупреждает как параметр', () => {
    resolveCardPt({ root: { class: 'p-4' } })
    expect(warnSpy).not.toHaveBeenCalled()
    resolveCardPt(broken('p-4'))
    expect(warnSpy).toHaveBeenCalledTimes(1)
    expect(String(warnSpy.mock.calls[0]?.[0])).toContain('параметр pt передан строкой («p-4»)')
  })

  it('прочие не-объектные значения: массив, null, число — вид значения назван в сообщении', () => {
    warnPtShape('SkCard', { root: ['p-4'] })
    expect(String(warnSpy.mock.calls[0]?.[0])).toContain('массивом')
    // Дедуп по «компонент/секция» — для null берём другую секцию
    warnPtShape('SkCard', { body: null })
    expect(String(warnSpy.mock.calls[1]?.[0])).toContain('как null')
    warnPtShape('SkBadge', { root: 42 })
    expect(String(warnSpy.mock.calls[2]?.[0])).toContain('значением типа number')
  })

  it('pt и секция не переданы (undefined) — молчим: это норма, а не сломанная форма', () => {
    // resolve вызывается от props.pt даже без пропа — undefined там обычное дело
    resolveCardPt(broken(undefined))
    warnPtShape('SkBadge', { root: undefined })
    expect(warnSpy).not.toHaveBeenCalled()
  })
})

describe('resolveConfirmDialogPt: кнопки в каскаде (E26)', () => {
  it('без pt секции кнопок не выдаются вовсе — кнопки идут по собственному каскаду', () => {
    const resolved = resolveConfirmDialogPt(undefined)
    expect(resolved.cancelButton).toBeUndefined()
    expect(resolved.confirmButton).toBeUndefined()
    // панель при этом одета пресетом как обычно
    expect(resolved.panel.class).toContain('rounded-[14px]')
  })

  it('с pt.cancelButton секция проходит как есть; строка кнопки заменяет пресет целиком', () => {
    const resolved = resolveConfirmDialogPt({ cancelButton: { root: { class: 'my-cancel' } } })
    expect(resolved.cancelButton).toEqual({ root: { class: 'my-cancel' } })
    const replaced = resolveButtonPt('secondary', 'default', resolved.cancelButton)
    expect(replaced.root.class).toBe('my-cancel')
    // соседняя кнопка без pt собирается из пресета
    const plain = resolveButtonPt('secondary', 'default', undefined)
    expect(plain.root.class).toContain('inline-flex')
  })
})
