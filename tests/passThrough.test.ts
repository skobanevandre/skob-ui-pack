import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  resolveAlertPt,
  resolveAutocompleteOption,
  resolveButtonPt,
  resolveCardPt,
  resolveCheckboxPt,
  resolveConfirmDialogPt,
  resolveDatePickerPt,
  resolveDialogPt,
  resolveInputPt,
  resolveLabelPt,
  resolvePaginationPt,
  resolvePopoverPt,
  resolveSelectOption,
  resolveSelectPt,
  resolveSuggestInputOption,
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

  it('select: открытие, выбранная опция серебром, панель на слое 9985', () => {
    const open = resolveSelectPt({ open: true })
    expect(open.trigger.class).toContain('border-[#b0b8c4]')
    expect(open.panel.class).toContain('z-[9985]')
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

describe('каскад: pt дополняет секцию шкурки (tailwind-merge)', () => {
  it('переданная секция дополняет строку шкурки, конфликт решается в пользу pt', () => {
    const resolved = resolveCardPt({ root: { class: 'rounded-none border-dashed' } })
    expect(resolved.root.class).toContain('rounded-none')
    expect(resolved.root.class).toContain('border-dashed')
    expect(resolved.root.class).not.toContain('rounded-[14px]') // radius-l дефолта снят как конфликт
    expect(resolved.root.class).toContain('p-6') // неконфликтующие классы базы на месте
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

  it('сценарий владельца: дефолт (цвет) → патч (толщина 3px) → pt (красный цвет)', () => {
    // слои 1+2: патч шкурки дополняет базу толщиной обводки
    setSkSkinPatch({ components: { button: { base: 'focus-visible:outline-[3px]' } } })
    // слой 3: pt красит обводку — побеждает цвет pt, серебро дефолта снято
    const resolved = resolveButtonPt('default', 'default', { root: { class: 'focus-visible:outline-red-500' } })
    expect(resolved.root.class).toContain('focus-visible:outline-[3px]')
    expect(resolved.root.class).toContain('focus-visible:outline-red-500')
    expect(resolved.root.class).not.toContain('outline-[#b0b8c4]')
    expect(resolved.root.class).not.toContain('focus-visible:outline-[2px]')
    expect(resolved.root.class).toContain('inline-flex') // базовые классы на месте
    expect(resolved.root.class).toContain('rounded-[9999px]')
    expect(resolved.root.class).toContain('focus-visible:outline-offset-[3px]') // offset — другая группа, не конфликт
    setSkSkinPatch(undefined)
    // без патча — pt всё равно снимает серебро дефолта (конфликт цвета)
    const plain = resolveButtonPt('default', 'default', { root: { class: 'focus-visible:outline-red-500' } })
    expect(plain.root.class).toContain('focus-visible:outline-red-500')
    expect(plain.root.class).not.toContain('outline-[#b0b8c4]')
    expect(plain.root.class).toContain('inline-flex')
  })

  it('кнопка: pt.root px-2/normal-case перебивают px-5/uppercase, пресет цел', () => {
    const resolved = resolveButtonPt('default', 'default', { root: { class: 'px-2 normal-case' } })
    expect(resolved.root.class).toContain('px-2')
    expect(resolved.root.class).not.toContain('px-5')
    expect(resolved.root.class).toContain('normal-case')
    expect(resolved.root.class).not.toContain('uppercase')
    expect(resolved.root.class).toContain('inline-flex')
    expect(resolved.root.class).toContain('py-2.5')
    expect(resolved.root.class).toContain('rounded-[9999px]')
    // смена шкурки на лету — та же работа pt, пересборка не нужна
    setSkSkinPatch(skSkins.midnight)
    const midnight = resolveButtonPt('default', 'default', { root: { class: 'px-2' } })
    expect(midnight.root.class).toContain('px-2')
    expect(midnight.root.class).not.toContain('px-5')
    setSkSkinPatch(undefined)
  })

  it('диалог: pt.panel с max-w-5xl перебивает maxWidth, классы панели сохранены', () => {
    expect(resolveDialogPt().panel.class).toContain('max-w-2xl') // проп без pt
    const resolved = resolveDialogPt({ panel: { class: 'max-w-5xl' } })
    expect(resolved.panel.class).toContain('max-w-5xl')
    expect(resolved.panel.class).not.toContain('max-w-2xl')
    expect(resolved.panel.class).toContain('p-6')
    expect(resolved.panel.class).toContain('rounded-[14px]')
  })

  it('диалог: секция footer склеивает строку шкурки с pt.footer', () => {
    const base = resolveDialogPt()
    expect(base.footer.class).toContain('justify-end')
    expect(base.footer.class).toContain('gap-2')
    const resolved = resolveDialogPt({ footer: { class: 'my-footer justify-between', style: { marginTop: '2px' } } })
    expect(resolved.footer.class).toContain('my-footer')
    expect(resolved.footer.class).toContain('justify-between')
    expect(resolved.footer.class).not.toContain('justify-end')
    expect(resolved.footer.style).toEqual({ marginTop: '2px' })
  })

  it('опция autocomplete: option дополняет composed, активная секция побеждает option', () => {
    const pt = { option: { class: 'py-3' }, optionActive: { class: 'py-1 bg-[#123456]' } }
    const idle = resolveAutocompleteOption({ active: false }, pt)
    expect(idle.class).toContain('py-3')
    expect(idle.class).not.toContain('py-2')
    expect(idle.class).toContain('px-4') // база на месте
    const active = resolveAutocompleteOption({ active: true }, pt)
    expect(active.class).toContain('py-1') // optionActive перебил option
    expect(active.class).not.toContain('py-3')
    expect(active.class).toContain('bg-[#123456]') // и подложку шкурки снял
    expect(active.class).not.toContain('bg-[rgb(176_184_196/0.14)]')
    // без pt активная подложка шкурки на месте
    expect(resolveAutocompleteOption({ active: true }).class).toContain('bg-[rgb(176_184_196/0.14)]')
  })

  it('опция suggestInput: каскад composed → option → optionActive', () => {
    const pt = { option: { class: 'py-3' }, optionActive: { class: 'py-1 bg-[#123456]' } }
    const idle = resolveSuggestInputOption({ active: false }, pt)
    expect(idle.class).toContain('py-3')
    expect(idle.class).toContain('px-4')
    const active = resolveSuggestInputOption({ active: true }, pt)
    expect(active.class).toContain('py-1')
    expect(active.class).not.toContain('py-3')
    expect(active.class).toContain('bg-[#123456]')
    expect(active.class).not.toContain('bg-[rgb(176_184_196/0.14)]')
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

  it('с pt.cancelButton секция проходит как есть; внутренний SkButton смерджит её со своим пресетом', () => {
    const resolved = resolveConfirmDialogPt({ cancelButton: { root: { class: 'my-cancel' } } })
    expect(resolved.cancelButton).toEqual({ root: { class: 'my-cancel' } })
    const merged = resolveButtonPt('secondary', 'default', resolved.cancelButton)
    expect(merged.root.class).toContain('my-cancel')
    expect(merged.root.class).toContain('inline-flex') // пресет кнопки не стёрт
    // соседняя кнопка без pt собирается из пресета
    const plain = resolveButtonPt('secondary', 'default', undefined)
    expect(plain.root.class).toContain('inline-flex')
  })
})
