import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  resolveAccordionPt,
  resolveAlertPt,
  resolveAnchorPanelPt,
  resolveAnchorPt,
  resolveAutocompleteOption,
  resolveAutocompletePt,
  resolveBadgePt,
  resolveBottomNavPt,
  resolveBreadcrumbsPt,
  resolveButtonPt,
  resolveCardPt,
  resolveCheckboxPt,
  resolveColorPickerPt,
  commandPalettePreset,
  resolveCommandPalettePt,
  resolveConfirmDialogPt,
  resolveContextMenuItem,
  resolveContextMenuPt,
  resolveDatePickerDay,
  resolveDatePickerPt,
  resolveDialogPt,
  resolveDropdownMenuItem,
  resolveDropdownMenuPt,
  resolveFieldsetPt,
  resolveInputPt,
  resolveLabelPt,
  resolveNavbarPt,
  resolveOtpInputPt,
  resolvePagerPt,
  resolvePaginationPt,
  resolvePopoverPt,
  resolveRatingPt,
  resolveSelectPt,
  resolveSideNavPt,
  resolveSkipLinkPt,
  resolveStepsPt,
  resolveSuggestInputOption,
  resolveSuggestInputPt,
  resolveTablePt,
  resolveTabsPt,
  resolveTimePickerPt,
  resolveTimePickerRow,
  resolveToastIcon,
  resolveToasterPt,
  resolveWorkCalendarDay,
  resolveWorkCalendarPt,
  resetPtShapeWarnings,
  skNavItemValue,
  warnPtShape,
} from '../src/runtime/utils/passThrough'
import { useSkToast } from '../src/runtime/composables/useSkToast'
import { __resetStates, __setNoNuxtContext, __setSkobUiTheme } from './stubs/imports'

afterEach(() => {
  __setSkobUiTheme({})
  __setNoNuxtContext(false)
  __resetStates()
})

describe('resolveButtonPt', () => {
  it('без темы и pt отдаёт пресет: геометрия варианта + цвета severity', () => {
    const r = resolveButtonPt('success', 'default')
    expect(r.root.class).toContain('px-5')
    expect(r.root.class).toContain('bg-success')
    expect(r.root.class).toContain('text-base-deep')
    expect(r.icon.class).toBe('')
  })

  it('уровень 2: классы темы вплетаются, конфликт решает tailwind-merge', () => {
    __setSkobUiTheme({ button: { root: 'rounded-none px-2', icon: 'text-red-500' } })
    const r = resolveButtonPt('default', 'default', { icon: { class: 'opacity-50' } })
    expect(r.root.class).toContain('rounded-none')
    expect(r.root.class).not.toContain('rounded-pill')
    expect(r.root.class).not.toContain('px-5')
    expect(r.icon.class).toBe('text-red-500 opacity-50')
  })

  it('уровень 3 pt сильнее темы; градиент заливной снимается только bg-none', () => {
    __setSkobUiTheme({ button: { root: 'bg-red-500' } })
    const r = resolveButtonPt('default', 'default', { root: { class: 'bg-none bg-blue-500' } })
    expect(r.root.class).toContain('bg-blue-500')
    expect(r.root.class).not.toContain('bg-red-500')
    expect(r.root.class).not.toContain('bg-[linear-gradient')
  })
})

describe('resolveInputPt', () => {
  it('ошибка красит рамку поля, обычная рамка вытесняется', () => {
    const r = resolveInputPt({ error: true })
    expect(r.field.class).toContain('border-error')
    expect(r.field.class).not.toContain('border-panel-border')
  })

  it('уровень 2 работает и на вложенные секции поля', () => {
    __setSkobUiTheme({ input: { input: 'text-lg' } })
    const r = resolveInputPt({})
    expect(r.input.class).toContain('text-lg')
  })

  it('ширина: без подписи и в столбце — на всю ширину, боковая подпись сжимает, stretch возвращает', () => {
    const plain = resolveInputPt({})
    expect(plain.root.class).toContain('w-full')
    expect(plain.wrapper.class).toContain('w-full')
    const side = resolveInputPt({ hasLabel: true, labelPosition: 'right' })
    expect(side.root.class).not.toContain('w-full')
    expect(side.wrapper.class).toContain('min-w-[200px]')
    expect(side.wrapper.class).not.toContain('w-full')
    const sideStretched = resolveInputPt({ hasLabel: true, labelPosition: 'right', stretch: true })
    expect(sideStretched.root.class).toContain('w-full')
    expect(sideStretched.wrapper.class).toContain('flex-1')
    const top = resolveInputPt({ hasLabel: true, labelPosition: 'top' })
    expect(top.root.class).toContain('w-full')
    expect(top.root.class).toContain('flex-col')
  })

  it('позиция подписи: left — ряд наоборот', () => {
    const left = resolveInputPt({ hasLabel: true, labelPosition: 'left' })
    expect(left.root.class).toContain('flex-row-reverse')
  })
})

describe('resolveCheckboxPt', () => {
  it('checked меняет классы в JS; peer-* остаётся только для фокус-ринга', () => {
    const on = resolveCheckboxPt({ checked: true })
    const off = resolveCheckboxPt({ checked: false })
    expect(on.box.class).toContain('bg-silver')
    expect(off.box.class).not.toContain('bg-silver')
    expect(off.box.class).not.toContain('peer-checked:')
    expect(off.box.class).toContain('peer-focus-visible:ring-2')
  })
})

describe('skTheme вне Nuxt-контекста', () => {
  it('resolve-функции не падают и отдают пресет без наложений', () => {
    __setNoNuxtContext(true)
    const r = resolveButtonPt('warn', 'text')
    expect(r.root.class).toContain('text-warn')
  })
})

describe('resolveToasterPt', () => {
  it('по умолчанию стек в правом верхнем углу, поверх всех слоёв', () => {
    const r = resolveToasterPt({})
    expect(r.root.class).toContain('top-4')
    expect(r.root.class).toContain('right-4')
    expect(r.root.class).toContain('z-[9990]')
    expect(r.transition.enterFrom).toContain('translate-x-full')
    expect(r.transition.enterFrom).not.toContain('-translate-x-full')
  })

  it('карточка сплошная, анимация без фейда — непрозрачна в любой момент', () => {
    const r = resolveToasterPt({})
    expect(r.toast.class).toContain('bg-base-deep')
    expect(r.toast.class).not.toContain('bg-[')
    expect(r.transition.enterFrom).not.toContain('opacity-0')
    expect(r.transition.leaveTo).not.toContain('opacity-0')
    expect(r.transition.enterActive).toContain('transition-transform')
  })

  it('левые углы дают зеркальную анимацию и left-позицию', () => {
    const r = resolveToasterPt({ position: 'bottom-left' })
    expect(r.root.class).toContain('bottom-4')
    expect(r.root.class).toContain('left-4')
    expect(r.transition.enterFrom).toContain('-translate-x-full')
  })

  it('цвет иконки — от типа уведомления', () => {
    expect(resolveToastIcon({ type: 'success' }).class).toContain('text-success')
    expect(resolveToastIcon({ type: 'error' }).class).toContain('text-error')
    expect(resolveToastIcon({ type: 'warn' }).class).toContain('text-warn')
    expect(resolveToastIcon({ type: 'info' }).class).toContain('text-silver')
  })

  it('тема уровня 2 и pt перекрашивают иконку поверх типа', () => {
    __setSkobUiTheme({ toaster: { icon: 'text-ivory' } })
    const themed = resolveToastIcon({ type: 'error' })
    expect(themed.class).toContain('text-ivory')
    expect(themed.class).not.toContain('text-error')
    const withPt = resolveToastIcon({ type: 'error' }, { icon: { class: 'text-2xl' } })
    expect(withPt.class).toContain('text-2xl')
  })
})

describe('resolveConfirmDialogPt', () => {
  it('слои поверх страницы: затемнение 7990, обёртка 8000 — под тостером (9990)', () => {
    const r = resolveConfirmDialogPt()
    expect(r.backdrop.class).toContain('z-[7990]')
    expect(r.wrapper.class).toContain('z-[8000]')
    expect(r.panel.class).toContain('max-w-md')
  })

  it('анимация: панель — transform без фейда, затемнение — фейд', () => {
    const r = resolveConfirmDialogPt()
    expect(r.transition.panel.enterFrom).toContain('scale-95')
    expect(r.transition.panel.enterFrom).not.toContain('opacity-0')
    expect(r.transition.backdrop.enterFrom).toContain('opacity-0')
  })

  it('тема уровня 2 и pt; кнопочные секции уходят во внутренние кнопки', () => {
    __setSkobUiTheme({ confirmDialog: { panel: 'max-w-lg', confirmButton: 'rounded-none' } })
    const r = resolveConfirmDialogPt({ panel: { class: 'max-w-xl' } })
    expect(r.panel.class).toContain('max-w-xl')
    expect(r.panel.class).not.toContain('max-w-lg')
    expect(r.panel.class).not.toContain('max-w-md')
    expect(r.confirmButton.root.class).toContain('rounded-none')
    expect(r.cancelButton.root.class).toBe('')
  })
})

describe('resolvePopoverPt', () => {
  it('по умолчанию bottom: слой 9985, панель интерактивная, фон сплошной, без фейда', () => {
    const r = resolvePopoverPt({})
    expect(r.panel.class).toContain('z-[9985]')
    expect(r.panel.class).toContain('pointer-events-auto')
    expect(r.panel.class).toContain('bg-base-deep')
    expect(r.panel.class).not.toContain('bg-[')
    expect(r.transition.enterFrom).not.toContain('opacity-0')
    expect(r.transition.leaveTo).not.toContain('opacity-0')
    expect(r.transition.enterActive).toContain('transition-transform')
    expect(r.arrow.class).toContain('top-[-5px]')
  })

  it('position меняет сторону стрелки и направление анимации', () => {
    const top = resolvePopoverPt({ position: 'top' })
    expect(top.arrow.class).toContain('bottom-[-5px]')
    expect(top.transition.enterFrom).toContain('translate-y-1')
    const left = resolvePopoverPt({ position: 'left' })
    expect(left.arrow.class).toContain('right-[-5px]')
    expect(left.transition.enterFrom).toContain('translate-x-1')
    const right = resolvePopoverPt({ position: 'right' })
    expect(right.arrow.class).toContain('left-[-5px]')
    expect(right.transition.enterFrom).toContain('-translate-x-1')
  })

  it('тема уровня 2 и pt: классы вплетаются, конфликт решает tailwind-merge', () => {
    __setSkobUiTheme({ popover: { root: 'inline-flex', panel: 'max-w-[400px]', content: 'text-lg' } })
    const r = resolvePopoverPt({ position: 'bottom' }, { panel: { class: 'rounded-none' }, arrow: { class: 'border-silver' } })
    expect(r.root.class).toContain('inline-flex')
    expect(r.panel.class).toContain('rounded-none')
    expect(r.panel.class).not.toContain('rounded-control')
    expect(r.panel.class).not.toContain('max-w-[360px]')
    expect(r.content.class).toContain('text-lg')
    expect(r.arrow.class).toContain('border-silver')
  })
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

describe('resolveTablePt', () => {
  it('без состояния отдаёт пресет; sortable и stickyHeader добавляют свои классы', () => {
    const plain = resolveTablePt({})
    expect(plain.root.class).toContain('overflow-x-auto')
    expect(plain.root.class).not.toContain('overflow-y-auto')
    expect(plain.headCell.class).not.toContain('cursor-pointer')
    expect(plain.row.class).toContain('hover:')

    const sticky = resolveTablePt({ sortable: true, stickyHeader: true })
    expect(sticky.root.class).toContain('overflow-y-auto')
    expect(sticky.headCell.class).toContain('cursor-pointer')
  })

  it('sorted красит ячейку заголовка, пустой sorted — нет; pt сильнее темы', () => {
    const asc = resolveTablePt({ sortable: true, sorted: 'asc' })
    expect(asc.headCell.class).toContain(' text-ivory')
    const none = resolveTablePt({ sortable: true, sorted: '' })
    expect(none.headCell.class).not.toContain(' text-ivory')

    __setSkobUiTheme({ table: { headCell: 'text-lg' } })
    const themed = resolveTablePt({}, { headCell: { class: 'font-bold' } })
    expect(themed.headCell.class).toContain('text-lg')
    expect(themed.headCell.class).toContain('font-bold')
  })

  it('sticky: шапка, угол, колонка, строка, граница и border-separate', () => {
    const table = resolveTablePt({})
    expect(table.table.class).toContain('border-separate')
    expect(table.table.class).not.toContain('border-collapse')

    const head = resolveTablePt({ stickyHeader: true })
    expect(head.headCell.class).toContain('sticky')
    expect(head.headCell.class).toContain('top-0')
    expect(head.headCell.class).toContain('z-20')

    const corner = resolveTablePt({ stickyHeader: true, stickyColumn: true })
    expect(corner.headCell.class).toContain('z-30')

    const columnOnly = resolveTablePt({ stickyColumn: true, stickyEdge: true })
    expect(columnOnly.headCell.class).toContain('sticky')
    expect(columnOnly.cell.class).toContain('sticky')
    expect(columnOnly.cell.class).toContain('z-10')
    expect(columnOnly.cell.class).toContain('border-r')

    const pinnedRow = resolveTablePt({ stickyRow: true })
    expect(pinnedRow.cell.class).toContain('sticky')
    expect(pinnedRow.cell.class).toContain('z-10')

    const cellCorner = resolveTablePt({ stickyColumn: true, stickyRow: true, stickyEdge: true })
    expect(cellCorner.cell.class).toContain('z-15')
    expect(cellCorner.cell.class).not.toContain('z-10')
  })
})

describe('resolveTabsPt', () => {
  it('пресет бара, вкладки и disabled-класс без темы и pt', () => {
    const r = resolveTabsPt()
    expect(r.bar.class).toContain('border-b')
    expect(r.tab.class).toContain('px-4')
    expect(r.tabActive.class).toContain('border-silver')
    expect(r.disabled.class).toContain('pointer-events-none')
  })

  it('тема и pt на вкладку: конфликт решает tailwind-merge', () => {
    __setSkobUiTheme({ tabs: { tab: 'px-2' } })
    const r = resolveTabsPt({ tab: { class: 'font-bold' } })
    expect(r.tab.class).toContain('px-2')
    expect(r.tab.class).not.toContain('px-4')
    expect(r.tab.class).toContain('font-bold')
  })
})

describe('resolvePaginationPt', () => {
  it('current собирается поверх геометрии page', () => {
    const r = resolvePaginationPt({ current: true })
    expect(r.current.class).toContain('bg-silver')
    expect(r.current.class).toContain('h-9')
    expect(r.prev.class).toContain('rounded-item')
    expect(r.dots.class).toContain('select-none')
  })

  it('тема на счётчике, pt на корне', () => {
    __setSkobUiTheme({ pagination: { info: 'text-sm' } })
    const r = resolvePaginationPt({}, { root: { class: 'gap-4' } })
    expect(r.info.class).toContain('text-sm')
    expect(r.root.class).toContain('gap-4')
  })
})

describe('resolveBadgePt', () => {
  it('severity красит root: default — градиент silver, success — bg-success', () => {
    const plain = resolveBadgePt('default')
    expect(plain.root.class).toContain('rounded-pill')
    expect(plain.root.class).toContain('bg-[linear-gradient')
    expect(plain.root.class).toContain('text-base-deep')
    const success = resolveBadgePt('success')
    expect(success.root.class).toContain('bg-success')
  })

  it('pt перекрашивает поверх severity', () => {
    const r = resolveBadgePt('default', { root: { class: 'bg-none bg-blue-500' } })
    expect(r.root.class).toContain('bg-blue-500')
    expect(r.root.class).not.toContain('bg-[linear-gradient')
  })
})

describe('resolveAlertPt', () => {
  it('severity красит фон заливной ипостасью, рамка и геометрия общие', () => {
    const error = resolveAlertPt('error')
    expect(error.root.class).toContain('bg-error')
    expect(error.root.class).toContain('border')
    expect(error.icon.class).toContain('text-base-deep')
    const plain = resolveAlertPt('default')
    expect(plain.root.class).toContain('bg-[linear-gradient')
  })

  it('тема и pt на message', () => {
    __setSkobUiTheme({ alert: { message: 'text-base' } })
    const r = resolveAlertPt('warn', { message: { class: 'font-medium' } })
    expect(r.message.class).toContain('text-base')
    expect(r.message.class).toContain('font-medium')
  })
})

describe('resolveCardPt', () => {
  it('пресет корня и секций без состояния', () => {
    const r = resolveCardPt()
    expect(r.root.class).toContain('rounded-panel')
    expect(r.header.class).toContain('border-b')
    expect(r.footer.class).toContain('border-t')
    expect(r.body.class).toContain('text-sm')
  })

  it('тема и pt: конфликт решает tailwind-merge', () => {
    __setSkobUiTheme({ card: { root: 'rounded-none' } })
    const r = resolveCardPt({ root: { class: 'p-4' } })
    expect(r.root.class).toContain('rounded-none')
    expect(r.root.class).not.toContain('rounded-panel')
    expect(r.root.class).toContain('p-4')
    expect(r.root.class).not.toContain('p-6')
  })
})

describe('resolveLabelPt', () => {
  it('пресет метки без темы и pt', () => {
    const r = resolveLabelPt()
    expect(r.root.class).toContain('text-xs')
    expect(r.root.class).toContain('mb-1.5')
  })

  it('тема и pt: конфликт решает tailwind-merge', () => {
    __setSkobUiTheme({ label: { root: 'text-sm' } })
    const r = resolveLabelPt({ root: { class: 'mb-0' } })
    expect(r.root.class).toContain('text-sm')
    expect(r.root.class).not.toContain('text-xs')
    expect(r.root.class).toContain('mb-0')
    expect(r.root.class).not.toContain('mb-1.5')
  })
})

describe('resolveColorPickerPt', () => {
  it('свотч в геометрии поля ввода, значение — mono-текстом', () => {
    const r = resolveColorPickerPt()
    expect(r.swatch.class).toContain('rounded-control')
    expect(r.swatch.class).toContain('border-panel-border')
    expect(r.value.class).toContain('font-mono')
  })

  it('тема и pt перекрашивают секции', () => {
    __setSkobUiTheme({ colorPicker: { swatch: 'h-12' } })
    const r = resolveColorPickerPt({}, { swatch: { class: 'w-20' } })
    expect(r.swatch.class).toContain('h-12')
    expect(r.swatch.class).not.toContain('h-9')
    expect(r.swatch.class).toContain('w-20')
    expect(r.swatch.class).not.toContain('w-16')
  })

  it('подпись: top — колонка с выравниванием по левому краю, stretch — полная ширина', () => {
    const top = resolveColorPickerPt({ labelPosition: 'top' })
    expect(top.root.class).toContain('flex-col')
    expect(top.root.class).toContain('items-start')
    const stretched = resolveColorPickerPt({ stretch: true })
    expect(stretched.root.class).toContain('w-full')
  })
})

describe('resolveDialogPt', () => {
  it('слои поверх страницы: затемнение 7990, обёртка 8000 — под тостером (9990)', () => {
    const r = resolveDialogPt()
    expect(r.backdrop.class).toContain('z-[7990]')
    expect(r.wrapper.class).toContain('z-[8000]')
    expect(r.panel.class).toContain('max-w-2xl')
  })

  it('maxWidth заменяет пресетную ширину, тема и pt перебивают maxWidth', () => {
    const narrow = resolveDialogPt(undefined, 'max-w-md')
    expect(narrow.panel.class).toContain('max-w-md')
    expect(narrow.panel.class).not.toContain('max-w-2xl')

    __setSkobUiTheme({ dialog: { panel: 'max-w-lg' } })
    const themed = resolveDialogPt({ panel: { class: 'max-w-xl' } }, 'max-w-md')
    expect(themed.panel.class).toContain('max-w-xl')
    expect(themed.panel.class).not.toContain('max-w-lg')
    expect(themed.panel.class).not.toContain('max-w-md')
  })

  it('контент скроллится по вертикали и подрезан по горизонтали, панель — transform без фейда', () => {
    const r = resolveDialogPt()
    expect(r.content.class).toContain('overflow-y-auto')
    expect(r.content.class).toContain('overflow-x-clip')
    expect(r.transition.panel.enterFrom).toContain('scale-95')
    expect(r.transition.panel.enterFrom).not.toContain('opacity-0')
    expect(r.transition.backdrop.enterFrom).toContain('opacity-0')
  })
})

describe('resolveDatePickerPt', () => {
  it('панель — слой z-[110] как у select; disabled красит рамку поля', () => {
    const r = resolveDatePickerPt({})
    expect(r.panel.class).toContain('z-[110]')
    expect(r.field.class).toContain('focus-within:border-silver')

    const off = resolveDatePickerPt({ disabled: true })
    expect(off.field.class).toContain('cursor-not-allowed')
    expect(off.field.class).toContain('opacity-45')
    expect(off.field.class).not.toContain('focus-within:border-silver')
  })

  it('день: selected сильнее today, оба сильнее muted; тема и pt на дне', () => {
    expect(resolveDatePickerDay({ selected: true, today: true }).class).toContain('bg-silver')
    const today = resolveDatePickerDay({ today: true })
    expect(today.class).toContain('bg-wash-strong')
    expect(today.class).not.toContain('bg-silver')
    const muted = resolveDatePickerDay({ muted: true })
    expect(muted.class).toContain('text-ivory-faint')

    __setSkobUiTheme({ datePicker: { day: 'rounded-none' } })
    const themed = resolveDatePickerDay({}, { day: { class: 'h-8' } })
    expect(themed.class).toContain('rounded-none')
    expect(themed.class).toContain('h-8')
    expect(themed.class).not.toContain('h-7')
  })

  it('заголовок месяца — секция monthLabel, подпись поля — отдельная секция label', () => {
    const r = resolveDatePickerPt({})
    expect(r.monthLabel.class).toContain('text-center')
    expect(r.monthLabel.class).toContain('font-medium')
    expect(r.label.class).toContain('text-sm')
    expect(r.label.class).not.toContain('text-center')
  })

  it('ширина: боковая подпись сжимает поле, stretch и столбец возвращают полную ширину', () => {
    const side = resolveDatePickerPt({ hasLabel: true, labelPosition: 'right' })
    expect(side.root.class).not.toContain('w-full')
    expect(side.wrapper.class).toContain('min-w-[200px]')
    const stretched = resolveDatePickerPt({ hasLabel: true, labelPosition: 'left', stretch: true })
    expect(stretched.root.class).toContain('w-full')
    expect(stretched.root.class).toContain('flex-row-reverse')
    expect(stretched.wrapper.class).toContain('flex-1')
    const top = resolveDatePickerPt({ hasLabel: true, labelPosition: 'top' })
    expect(top.root.class).toContain('w-full')
    expect(top.root.class).toContain('flex-col')
  })
})

describe('resolveTimePickerPt', () => {
  it('панель — слой z-[110]; полоса выделения и разделитель из пресета', () => {
    const r = resolveTimePickerPt({})
    expect(r.panel.class).toContain('z-[110]')
    expect(r.band.class).toContain('bg-wash')
    expect(r.separator.class).toContain('text-slate-warm')
    expect(r.field.class).toContain('focus-within:border-silver')

    const off = resolveTimePickerPt({ disabled: true })
    expect(off.field.class).toContain('cursor-not-allowed')
  })

  it('подпись: боковая сжимает поле (естественная ширина), stretch возвращает полную', () => {
    const plain = resolveTimePickerPt({})
    expect(plain.root.class).toContain('w-full')
    const side = resolveTimePickerPt({ hasLabel: true, labelPosition: 'right' })
    expect(side.root.class).not.toContain('w-full')
    const stretched = resolveTimePickerPt({ hasLabel: true, labelPosition: 'right', stretch: true })
    expect(stretched.root.class).toContain('w-full')
    expect(stretched.wrapper.class).toContain('flex-1')
    expect(stretched.label.class).toContain('text-sm')
  })

  it('строка колеса: активная — серебром, высота h-9 (ITEM_HEIGHT = 36)', () => {
    const active = resolveTimePickerRow({ active: true })
    expect(active.class).toContain('h-9')
    expect(active.class).toContain('text-silver')
    expect(active.class).toContain('font-semibold')
    const idle = resolveTimePickerRow({})
    expect(idle.class).toContain('text-ivory-muted')
    expect(idle.class).not.toContain('text-silver')

    __setSkobUiTheme({ timePicker: { row: 'tracking-wide' } })
    const themed = resolveTimePickerRow({ active: true }, { row: { class: 'text-base' } })
    expect(themed.class).toContain('tracking-wide')
    expect(themed.class).toContain('text-base')
  })
})

describe('resolveWorkCalendarPt', () => {
  it('пресет корня и шапки без состояния', () => {
    const r = resolveWorkCalendarPt()
    expect(r.root.class).toContain('select-none')
    expect(r.title.class).toContain('text-ivory-muted')
    expect(r.navButton.class).toContain('rounded-item')
  })

  it('день: selected сильнее today; точка рабочего дня на выбранном дне тёмная', () => {
    expect(resolveWorkCalendarDay({ selected: true, today: true, working: true }).class).toContain('bg-silver')
    const muted = resolveWorkCalendarDay({ muted: true })
    expect(muted.class).toContain('text-ivory-faint')
    expect(muted.class).toContain('cursor-default')

    const dot = resolveWorkCalendarDay({ working: true }).dot
    expect(dot.class).toContain('bg-silver')
    const dotOnSelected = resolveWorkCalendarDay({ working: true, selected: true }).dot
    expect(dotOnSelected.class).toContain('bg-base-deep')
    expect(dotOnSelected.class).not.toContain('bg-silver')

    __setSkobUiTheme({ workCalendar: { dot: 'h-1.5' } })
    const themed = resolveWorkCalendarDay({ working: true }, { dot: { class: 'w-1.5' } }).dot
    expect(themed.class).toContain('h-1.5')
    expect(themed.class).toContain('w-1.5')
  })
})

describe('skNavItemValue', () => {
  it('identity пункта: value сильнее to, to сильнее label', () => {
    expect(skNavItemValue({ label: 'Дом', to: '/', value: 'home' })).toBe('home')
    expect(skNavItemValue({ label: 'Дом', to: '/' })).toBe('/')
    expect(skNavItemValue({ label: 'Дом' })).toBe('Дом')
  })
})

describe('resolveNavbarPt', () => {
  it('пресет: зоны, пункт с wash-hover, активный пункт поверх item', () => {
    const r = resolveNavbarPt()
    expect(r.root.class).toContain('justify-between')
    expect(r.list.class).toContain('flex items-center')
    expect(r.item.class).toContain('hover:bg-wash-soft')
    expect(r.itemActive.class).toContain('bg-wash')
    expect(r.end.class).toContain('gap-3')
  })

  it('уровень 2 и pt: активная секция тоже темизируется, конфликт решает twMerge', () => {
    __setSkobUiTheme({ navbar: { item: 'px-2', itemActive: 'bg-red-500' } })
    const r = resolveNavbarPt({ itemActive: { class: 'bg-blue-500' } })
    expect(r.item.class).toContain('px-2')
    expect(r.item.class).not.toContain('px-3')
    expect(r.itemActive.class).toContain('bg-blue-500')
    expect(r.itemActive.class).not.toContain('bg-red-500')
    expect(r.itemActive.class).not.toContain('bg-wash')
  })
})

describe('resolveSideNavPt', () => {
  it('пресет: группы, заголовок-капс, rounded-item у пункта', () => {
    const r = resolveSideNavPt()
    expect(r.root.class).toContain('flex-col')
    expect(r.groupTitle.class).toContain('uppercase')
    expect(r.item.class).toContain('rounded-item')
    expect(r.itemIcon.class).toContain('shrink-0')
  })

  it('уровень 2 и pt на вложенных секциях', () => {
    __setSkobUiTheme({ sideNav: { groupTitle: 'opacity-100' } })
    const r = resolveSideNavPt({ list: { class: 'gap-2' } })
    expect(r.groupTitle.class).toContain('opacity-100')
    expect(r.groupTitle.class).not.toContain('opacity-60')
    expect(r.list.class).toContain('gap-2')
  })
})

describe('resolveBreadcrumbsPt', () => {
  it('пресет: item-база, ссылка с hover-underline, текущий без курсора-пойнтера', () => {
    const r = resolveBreadcrumbsPt()
    expect(r.item.class).toContain('rounded-item')
    expect(r.itemLink.class).toContain('hover:underline')
    expect(r.current.class).toContain('text-ivory-muted')
    expect(r.separator.class).toContain('opacity-60')
    expect(r.overflow.class).toContain('cursor-pointer')
  })

  it('уровень 2 и pt: current перекрашивается, pt сильнее темы', () => {
    __setSkobUiTheme({ breadcrumbs: { current: 'text-red-500' } })
    const r = resolveBreadcrumbsPt({ current: { class: 'text-blue-500' } })
    expect(r.current.class).toContain('text-blue-500')
    expect(r.current.class).not.toContain('text-red-500')
    expect(r.current.class).not.toContain('text-ivory-muted')
  })
})

describe('resolveStepsPt', () => {
  it('пресет: маркер-круг на pill-токене, линия-разделитель, активные секции', () => {
    const r = resolveStepsPt()
    expect(r.marker.class).toContain('rounded-pill')
    expect(r.marker.class).toContain('h-7 w-7')
    expect(r.connector.class).toContain('flex-1')
    expect(r.connector.class).toContain('bg-panel-border')
    expect(r.itemActive.class).toContain('text-ivory')
    expect(r.markerCompleted.class).toContain('text-silver')
    expect(r.disabled.class).toContain('pointer-events-none')
  })

  it('уровень 2 и pt: маркер текущего темизируется, pt сильнее темы, конфликт решает twMerge', () => {
    __setSkobUiTheme({ steps: { markerActive: 'bg-red-500' } })
    const r = resolveStepsPt({ markerActive: { class: 'bg-blue-500' } })
    expect(r.markerActive.class).toContain('bg-blue-500')
    expect(r.markerActive.class).not.toContain('bg-red-500')
    expect(r.markerActive.class).not.toContain('bg-wash')
  })
})

describe('resolveDropdownMenuPt', () => {
  it('пресет: панель на слое popover, разделитель на panel-border, встроенный триггер', () => {
    const r = resolveDropdownMenuPt()
    expect(r.panel.class).toContain('z-[9985]')
    expect(r.panel.class).toContain('bg-panel-overlay')
    expect(r.separator.class).toContain('bg-panel-border')
    expect(r.trigger.class).toContain('rounded-control')
    expect(r.itemIcon.class).toContain('shrink-0')
    expect(r.transition.enterFrom).toContain('opacity-0')
  })

  it('пункт: danger красит error-тоном, disabled приглушает поверх всего', () => {
    const idle = resolveDropdownMenuItem({}, undefined)
    expect(idle.class).toContain('text-ivory')
    expect(idle.class).not.toContain('text-error')

    const danger = resolveDropdownMenuItem({ danger: true }, undefined)
    expect(danger.class).toContain('text-error')
    expect(danger.class).not.toContain('text-ivory')

    const disabled = resolveDropdownMenuItem({ danger: true, disabled: true }, undefined)
    expect(disabled.class).toContain('opacity-45')
  })

  it('уровень 2 и pt: пункт темизируется, pt сильнее темы, конфликт решает twMerge', () => {
    __setSkobUiTheme({ dropdownMenu: { item: 'text-red-500' } })
    const r = resolveDropdownMenuItem({}, { item: { class: 'text-blue-500' } })
    expect(r.class).toContain('text-blue-500')
    expect(r.class).not.toContain('text-red-500')
    expect(r.class).not.toContain('text-ivory')
  })
})

describe('resolveAnchorPt', () => {
  it('пресет: вертикальный список, пункт с wash-подложкой на hover', () => {
    const r = resolveAnchorPt()
    expect(r.root.class).toContain('flex flex-col')
    expect(r.list.class).toContain('flex flex-col')
    expect(r.item.class).toContain('rounded-item')
    expect(r.item.class).toContain('hover:bg-wash-soft')
    expect(r.itemActive.class).toContain('bg-wash')
    expect(r.itemActive.class).toContain('text-ivory')
    expect(r.itemIcon.class).toContain('shrink-0')
  })

  it('уровень 2 и pt: пункт темизируется, pt сильнее темы, конфликт решает twMerge', () => {
    __setSkobUiTheme({ anchor: { item: 'text-red-500' } })
    const r = resolveAnchorPt({ item: { class: 'text-blue-500' } })
    expect(r.item.class).toContain('text-blue-500')
    expect(r.item.class).not.toContain('text-red-500')
    expect(r.item.class).not.toContain('text-slate-warm')
  })
})

describe('resolveBottomNavPt', () => {
  it('пресет: полоса-панель с рамкой, сетка равных ячеек, иконка над подписью', () => {
    const r = resolveBottomNavPt()
    expect(r.root.class).toContain('bg-panel')
    expect(r.root.class).toContain('border-t')
    expect(r.root.class).toContain('safe-area-inset-bottom')
    expect(r.list.class).toContain('grid-flow-col')
    expect(r.list.class).toContain('auto-cols-fr')
    expect(r.item.class).toContain('flex-col items-center')
    expect(r.item.class).toContain('text-[11px]')
    expect(r.item.class).toContain('hover:bg-wash-soft')
    expect(r.itemActive.class).toContain('bg-wash')
    expect(r.itemIcon.class).toContain('text-[20px]')
    expect(r.disabled.class).toContain('pointer-events-none')
  })

  it('уровень 2 и pt: пункт темизируется, pt сильнее темы, конфликт решает twMerge', () => {
    __setSkobUiTheme({ bottomNav: { item: 'text-red-500' } })
    const r = resolveBottomNavPt({ item: { class: 'text-blue-500' } })
    expect(r.item.class).toContain('text-blue-500')
    expect(r.item.class).not.toContain('text-red-500')
    expect(r.item.class).not.toContain('text-slate-warm')
  })
})

describe('resolveAnchorPanelPt', () => {
  it('пресет: оглавление слева, блок с собственной прокруткой на max-h', () => {
    const r = resolveAnchorPanelPt()
    expect(r.root.class).toContain('flex items-start')
    expect(r.root.class).toContain('gap-4')
    expect(r.anchor.class).toContain('w-56')
    expect(r.anchor.class).toContain('shrink-0')
    expect(r.viewport.class).toContain('max-h-96')
    expect(r.viewport.class).toContain('overflow-y-auto')
    expect(r.viewport.class).toContain('focus-visible:ring-inset')
  })

  it('уровень 2 и pt: блок темизируется, pt сильнее темы, конфликт решает twMerge', () => {
    __setSkobUiTheme({ anchorPanel: { viewport: 'text-red-500' } })
    const r = resolveAnchorPanelPt({ viewport: { class: 'text-blue-500' } })
    expect(r.viewport.class).toContain('text-blue-500')
    expect(r.viewport.class).not.toContain('text-red-500')
    expect(r.viewport.class).not.toContain('text-slate-warm')
  })
})

describe('resolvePagerPt', () => {
  it('пресет: две карточки по краям ряда, next с зеркальным выравниванием, disabled глушит карточку', () => {
    const r = resolvePagerPt()
    expect(r.root.class).toContain('justify-between')
    expect(r.root.class).toContain('items-stretch')
    expect(r.prev.class).toContain('items-start')
    expect(r.prev.class).toContain('text-left')
    expect(r.prev.class).toContain('rounded-control')
    expect(r.prev.class).toContain('hover:bg-wash')
    expect(r.next.class).toContain('items-end')
    expect(r.next.class).toContain('text-right')
    expect(r.hint.class).toContain('text-xs')
    expect(r.label.class).toContain('text-ivory')
    expect(r.arrow.class).toContain('shrink-0')
    expect(r.disabled.class).toContain('pointer-events-none')
  })

  it('уровень 2 и pt: карточка темизируется, pt сильнее темы, конфликт решает twMerge', () => {
    __setSkobUiTheme({ pager: { prev: 'text-red-500' } })
    const r = resolvePagerPt({ prev: { class: 'text-blue-500' } })
    expect(r.prev.class).toContain('text-blue-500')
    expect(r.prev.class).not.toContain('text-red-500')
    expect(r.prev.class).not.toContain('text-ivory')
  })
})

describe('resolveFieldsetPt', () => {
  it('пресет: рамка без заливки, legend с отступом на рамке, описание приглушено, стек полей', () => {
    const r = resolveFieldsetPt()
    expect(r.root.class).toContain('rounded-panel')
    expect(r.root.class).toContain('border-panel-border')
    expect(r.root.class).not.toContain('bg-')
    expect(r.legend.class).toContain('px-2')
    expect(r.legend.class).toContain('text-ivory')
    expect(r.description.class).toContain('text-xs')
    expect(r.description.class).toContain('text-slate-warm')
    expect(r.content.class).toContain('flex flex-col gap-4')
  })

  it('уровень 2 и pt: рамка темизируется, pt сильнее темы, конфликт решает twMerge', () => {
    __setSkobUiTheme({ fieldset: { root: 'border-red-500' } })
    const r = resolveFieldsetPt({ root: { class: 'border-blue-500' } })
    expect(r.root.class).toContain('border-blue-500')
    expect(r.root.class).not.toContain('border-red-500')
    expect(r.root.class).not.toContain('border-panel-border')
  })
})

describe('resolveRatingPt', () => {
  it('пресет: ряд звёзд, кнопка с фокус-рингом и hover, активная с заливкой, показ без интерактивности', () => {
    const r = resolveRatingPt()
    expect(r.root.class).toContain('inline-flex')
    expect(r.item.class).toContain('rounded-item')
    expect(r.item.class).toContain('cursor-pointer')
    expect(r.item.class).toContain('focus-visible:ring-2')
    expect(r.itemActive.class).toContain('text-silver')
    expect(r.static.class).toContain('text-slate-warm')
    expect(r.static.class).not.toContain('cursor-pointer')
    expect(r.icon.class).toContain('text-[18px]')
    expect(r.iconActive.class).toContain('fill-current')
    expect(r.disabled.class).toContain('pointer-events-none')
  })

  it('уровень 2 и pt: звезда темизируется, pt сильнее темы, конфликт решает twMerge', () => {
    __setSkobUiTheme({ rating: { item: 'text-red-500' } })
    const r = resolveRatingPt({ item: { class: 'text-blue-500' } })
    expect(r.item.class).toContain('text-blue-500')
    expect(r.item.class).not.toContain('text-red-500')
    expect(r.item.class).not.toContain('text-slate-warm')
  })
})

describe('resolveAccordionPt', () => {
  it('пресет: список карточек, кнопка-заголовок с фокус-рингом, шеврон с поворотом, grid-анимация', () => {
    const r = resolveAccordionPt()
    expect(r.root.class).toContain('flex flex-col gap-2')
    expect(r.item.class).toContain('rounded-control')
    expect(r.item.class).toContain('bg-panel')
    expect(r.trigger.class).toContain('cursor-pointer')
    expect(r.trigger.class).toContain('focus-visible:ring-2')
    expect(r.icon.class).toContain('transition-transform')
    expect(r.iconActive.class).toContain('rotate-180')
    expect(r.content.class).toContain('grid')
    expect(r.content.class).toContain('transition-[grid-template-rows]')
    expect(r.contentInner.class).toContain('overflow-hidden')
    expect(r.contentOpen.class).toContain('grid-rows-[1fr]')
    expect(r.contentClosed.class).toContain('grid-rows-[0fr]')
    expect(r.disabled.class).toContain('cursor-not-allowed')
  })

  it('уровень 2 и pt: пункт темизируется, pt сильнее темы, конфликт решает twMerge', () => {
    __setSkobUiTheme({ accordion: { item: 'border-red-500' } })
    const r = resolveAccordionPt({ item: { class: 'border-blue-500' } })
    expect(r.item.class).toContain('border-blue-500')
    expect(r.item.class).not.toContain('border-red-500')
    expect(r.item.class).not.toContain('border-panel-border')
  })
})

describe('resolveSkipLinkPt', () => {
  it('пресет: скрыта до фокуса, по Tab — панель поверх слоёв в левом верхнем углу', () => {
    const r = resolveSkipLinkPt()
    expect(r.root.class).toContain('sr-only')
    expect(r.root.class).toContain('focus:not-sr-only')
    expect(r.root.class).toContain('focus:fixed')
    expect(r.root.class).toContain('focus:z-[9995]')
    expect(r.root.class).toContain('focus:rounded-control')
    expect(r.root.class).toContain('focus:bg-panel-overlay')
  })

  it('уровень 2 и pt: ссылка темизируется, pt сильнее темы; not-sr-only вытесняет sr-only', () => {
    __setSkobUiTheme({ skipLink: { root: 'focus:bg-red-500' } })
    const r = resolveSkipLinkPt({ root: { class: 'focus:bg-blue-500' } })
    expect(r.root.class).toContain('focus:bg-blue-500')
    expect(r.root.class).not.toContain('focus:bg-red-500')
    expect(r.root.class).not.toContain('focus:bg-panel-overlay')

    const revealed = resolveSkipLinkPt({ root: { class: 'not-sr-only' } })
    expect(revealed.root.class).toContain('not-sr-only')
    // подстрока «sr-only» сидит внутри «focus:not-sr-only» — проверяем токены
    expect(revealed.root.class.split(' ')).not.toContain('sr-only')
  })
})

describe('resolveContextMenuPt / resolveContextMenuItem', () => {
  it('пресет: панель fixed z-9985 у курсора, зона без бокса, пункты в языке DropdownMenu', () => {
    const r = resolveContextMenuPt()
    expect(r.root.class).toContain('contents')
    expect(r.panel.class).toContain('fixed')
    expect(r.panel.class).toContain('z-[9985]')
    expect(r.panel.class).toContain('bg-panel-overlay')
    expect(r.itemIcon.class).toContain('shrink-0')
    expect(r.itemLabel.class).toContain('truncate')
    expect(r.separator.class).toContain('bg-panel-border')
  })

  it('resolveContextMenuItem: danger красит error, disabled глушит, обычный тон wash-подложка', () => {
    const idle = resolveContextMenuItem({})
    expect(idle.class).toContain('text-ivory')
    expect(idle.class).toContain('hover:bg-wash')
    expect(idle.class).not.toContain('text-error')
    expect(idle.class).not.toContain('opacity-45')

    const danger = resolveContextMenuItem({ danger: true })
    expect(danger.class).toContain('text-error')
    expect(danger.class).not.toContain('text-ivory')

    const disabled = resolveContextMenuItem({ disabled: true })
    expect(disabled.class).toContain('opacity-45')
    expect(disabled.class).toContain('cursor-not-allowed')
  })

  it('уровень 2 и pt: панель темизируется, pt сильнее темы, конфликт решает twMerge', () => {
    __setSkobUiTheme({ contextMenu: { panel: 'bg-red-500' } })
    const r = resolveContextMenuPt({ panel: { class: 'bg-blue-500' } })
    expect(r.panel.class).toContain('bg-blue-500')
    expect(r.panel.class).not.toContain('bg-red-500')
    expect(r.panel.class).not.toContain('bg-panel-overlay')
  })
})

describe('resolveCommandPalettePt', () => {
  it('пресет: модальная панель сверху по центру (слои Dialog), поиск с линией, wash-подложка активного', () => {
    const r = resolveCommandPalettePt()
    expect(r.backdrop.class).toContain('z-[7990]')
    // z-слой панели живёт в пресет-only обёртке-центровщике
    expect(commandPalettePreset.panelWrapper).toContain('z-[8000]')
    expect(r.panel.class).toContain('max-w-lg')
    expect(r.panel.class).toContain('bg-panel-raised')
    expect(r.search.class).toContain('border-b')
    expect(r.search.class).toContain('placeholder:text-ivory-faint')
    expect(r.list.class).toContain('overflow-y-auto')
    expect(r.group.class).toContain('uppercase')
    expect(r.item.class).toContain('rounded-item')
    expect(r.itemActive.class).toContain('bg-wash')
    expect(r.itemHint.class).toContain('text-xs')
    expect(r.empty.class).toContain('text-center')
    expect(r.disabled.class).toContain('cursor-not-allowed')
  })

  it('уровень 2 и pt: панель темизируется, pt сильнее темы, конфликт решает twMerge', () => {
    __setSkobUiTheme({ commandPalette: { panel: 'bg-red-500' } })
    const r = resolveCommandPalettePt({ panel: { class: 'bg-blue-500' } })
    expect(r.panel.class).toContain('bg-blue-500')
    expect(r.panel.class).not.toContain('bg-red-500')
    expect(r.panel.class).not.toContain('bg-panel-raised')
  })
})

describe('resolveSelectPt', () => {
  it('пресет: триггер в стиле поля, обёртка держит min-w и растяжение', () => {
    const r = resolveSelectPt({})
    expect(r.wrapper.class).toContain('min-w-[200px]')
    expect(r.trigger.class).toContain('min-h-10')
    const stretched = resolveSelectPt({ stretch: true, labelPosition: 'right' })
    expect(stretched.wrapper.class).toContain('flex-1')
    const inColumn = resolveSelectPt({ stretch: true, labelPosition: 'top' })
    expect(inColumn.wrapper.class).toContain('w-full')
  })

  it('обёртка получает тему уровня 2 и pt (E22); pt сильнее темы, style пробрасывается', () => {
    __setSkobUiTheme({ select: { wrapper: 'max-w-md' } })
    expect(resolveSelectPt({}).wrapper.class).toContain('max-w-md')
    const pted = resolveSelectPt({}, { wrapper: { class: 'max-w-lg', style: { maxWidth: '320px' } } })
    expect(pted.wrapper.class).toContain('max-w-lg')
    expect(pted.wrapper.class).not.toContain('max-w-md')
    expect(pted.wrapper.style).toEqual({ maxWidth: '320px' })
  })
})

describe('resolveAutocompletePt / resolveAutocompleteOption', () => {
  it('пресет: поле в стиле Input, панель на слое Select, список скроллится, спиннер — кольцо', () => {
    const r = resolveAutocompletePt()
    expect(r.field.class).toContain('rounded-control')
    expect(r.field.class).toContain('bg-panel')
    expect(r.field.class).toContain('focus-within:border-silver')
    expect(r.input.class).toContain('placeholder:text-slate-warm')
    expect(r.panel.class).toContain('z-[110]')
    expect(r.panel.class).toContain('bg-panel-overlay')
    expect(r.list.class).toContain('overflow-auto')
    expect(r.loader.class).toContain('animate-spin')
    expect(r.empty.class).toContain('text-center')
  })

  it('состояния: открытая рамка серебром, disabled глушит корень, stretch растягивает, подпись top — колонка', () => {
    const open = resolveAutocompletePt({ open: true })
    expect(open.field.class).toContain('border-silver')
    expect(open.field.class).not.toContain('focus-within:border-silver')
    const disabled = resolveAutocompletePt({ disabled: true })
    expect(disabled.root.class).toContain('opacity-45')
    expect(disabled.root.class).toContain('cursor-not-allowed')
    const stretched = resolveAutocompletePt({ stretch: true })
    expect(stretched.root.class).toContain('w-full')
    expect(stretched.wrapper.class).toContain('flex-1')
    const top = resolveAutocompletePt({ labelPosition: 'top' })
    expect(top.root.class).toContain('flex-col')
  })

  it('опция: активная — wash-подложка, выбранная — серебро с галочкой, активная побеждает выбор', () => {
    const idle = resolveAutocompleteOption({})
    expect(idle.class).toContain('text-ivory')
    expect(idle.class).toContain('hover:bg-wash')
    const selected = resolveAutocompleteOption({ selected: true })
    expect(selected.class).toContain('bg-silver')
    expect(selected.class).toContain('text-base-deep')
    const active = resolveAutocompleteOption({ active: true })
    expect(active.class).toContain('bg-wash-strong')
    const both = resolveAutocompleteOption({ active: true, selected: true })
    expect(both.class).toContain('bg-wash-strong')
    expect(both.class).not.toContain('bg-silver')
  })

  it('уровень 2 и pt: поле темизируется, pt сильнее темы, optionActive применяется только при активности', () => {
    __setSkobUiTheme({ autocomplete: { field: 'bg-red-500' } })
    const r = resolveAutocompletePt({}, { field: { class: 'bg-blue-500' } })
    expect(r.field.class).toContain('bg-blue-500')
    expect(r.field.class).not.toContain('bg-red-500')
    const option = resolveAutocompleteOption({ active: true }, { optionActive: { class: 'bg-yellow-500' } })
    expect(option.class).toContain('bg-yellow-500')
    const idle = resolveAutocompleteOption({}, { optionActive: { class: 'bg-yellow-500' } })
    expect(idle.class).not.toContain('bg-yellow-500')
  })

  it('обёртка получает тему уровня 2 и pt (E22); pt сильнее темы, style пробрасывается', () => {
    __setSkobUiTheme({ autocomplete: { wrapper: 'max-w-md' } })
    expect(resolveAutocompletePt({}).wrapper.class).toContain('max-w-md')
    const pted = resolveAutocompletePt({}, { wrapper: { class: 'max-w-lg', style: { maxWidth: '320px' } } })
    expect(pted.wrapper.class).toContain('max-w-lg')
    expect(pted.wrapper.class).not.toContain('max-w-md')
    expect(pted.wrapper.style).toEqual({ maxWidth: '320px' })
  })
})

describe('resolveSuggestInputPt / resolveSuggestInputOption', () => {
  it('пресет: рамка поля в стиле Input, панель на слое Select, спиннер и empty-state', () => {
    const r = resolveSuggestInputPt()
    expect(r.field.class).toContain('rounded-control')
    expect(r.field.class).toContain('bg-panel')
    expect(r.panel.class).toContain('z-[110]')
    expect(r.panel.class).toContain('bg-panel-overlay')
    expect(r.list.class).toContain('overflow-auto')
    expect(r.loader.class).toContain('animate-spin')
    expect(r.empty.class).toContain('text-center')
    expect(r.label.class).toContain('text-sm')
  })

  it('состояния: открытая рамка серебром, disabled глушит корень, stretch растягивает, подпись top — колонка', () => {
    const open = resolveSuggestInputPt({ open: true })
    expect(open.field.class).toContain('border-silver')
    expect(open.field.class).not.toContain('focus-within:border-silver')
    const disabled = resolveSuggestInputPt({ disabled: true })
    expect(disabled.root.class).toContain('opacity-45')
    expect(disabled.root.class).toContain('cursor-not-allowed')
    const stretched = resolveSuggestInputPt({ stretch: true })
    expect(stretched.root.class).toContain('w-full')
    expect(stretched.wrapper.class).toContain('flex-1')
    const top = resolveSuggestInputPt({ labelPosition: 'top' })
    expect(top.root.class).toContain('flex-col')
  })

  it('уровень 2 и pt: поле темизируется, pt сильнее темы, style пробрасывается', () => {
    __setSkobUiTheme({ suggestInput: { field: 'bg-red-500' } })
    const r = resolveSuggestInputPt({}, { field: { class: 'bg-blue-500' } })
    expect(r.field.class).toContain('bg-blue-500')
    expect(r.field.class).not.toContain('bg-red-500')
    const pted = resolveSuggestInputPt({}, { wrapper: { class: 'max-w-lg', style: { maxWidth: '320px' } } })
    expect(pted.wrapper.class).toContain('max-w-lg')
    expect(pted.wrapper.style).toEqual({ maxWidth: '320px' })
  })

  it('подсказка: активная — wash-подложка поверх базы, без активности подложки нет', () => {
    const active = resolveSuggestInputOption({ active: true })
    expect(active.class).toContain('bg-wash-strong')
    expect(active.class).toContain('cursor-pointer')
    const idle = resolveSuggestInputOption({})
    expect(idle.class).not.toContain('bg-wash-strong')
    const pted = resolveSuggestInputOption({ active: true }, { optionActive: { class: 'bg-yellow-500' } })
    expect(pted.class).toContain('bg-yellow-500')
    const idlePted = resolveSuggestInputOption({}, { optionActive: { class: 'bg-yellow-500' } })
    expect(idlePted.class).not.toContain('bg-yellow-500')
  })
})

describe('resolveOtpInputPt', () => {
  it('пресет: группа inline, ячейка — бокс в геометрии Input, символ центрируется', () => {
    const r = resolveOtpInputPt()
    expect(r.root.class).toContain('inline-flex')
    expect(r.root.class).toContain('gap-2')
    expect(r.cell.class).toContain('rounded-control')
    expect(r.cell.class).toContain('bg-panel')
    expect(r.cell.class).toContain('text-center')
    expect(r.cell.class).toContain('focus:border-silver')
  })

  it('состояния: error красит рамку красным, disabled глушит ячейку', () => {
    const error = resolveOtpInputPt({ error: true })
    expect(error.cell.class).toContain('border-error')
    expect(error.cell.class).not.toContain('focus:border-silver')
    const disabled = resolveOtpInputPt({ disabled: true })
    expect(disabled.cell.class).toContain('opacity-45')
    expect(disabled.cell.class).toContain('cursor-not-allowed')
  })

  it('уровень 2 и pt: ячейка темизируется, pt сильнее темы, root темизируется отдельно', () => {
    __setSkobUiTheme({ otpInput: { cell: 'bg-red-500' } })
    const r = resolveOtpInputPt({}, { cell: { class: 'bg-blue-500' } })
    expect(r.cell.class).toContain('bg-blue-500')
    expect(r.cell.class).not.toContain('bg-red-500')
    const themedRoot = resolveOtpInputPt()
    expect(themedRoot.root.class).not.toContain('bg-red-500')
  })

  it('подпись: секция label отдельно от строки ячеек, left — ряд наоборот', () => {
    const r = resolveOtpInputPt()
    expect(r.wrapper.class).toContain('inline-flex')
    expect(r.label.class).toContain('text-sm')
    const left = resolveOtpInputPt({ labelPosition: 'left' })
    expect(left.root.class).toContain('flex-row-reverse')
  })
})

describe('warnPtShape — секции pt, переданные не объектом (E20)', () => {
  // Разбор секций идёт в resolve, а warnPtShape вызывается оттуда — здесь
  // проверяем и его самого, и поведение resolveCardPt как представителя.
  const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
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
