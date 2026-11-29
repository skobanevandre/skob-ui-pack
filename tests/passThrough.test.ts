import { afterEach, describe, expect, it } from 'vitest'
import {
  resolveAlertPt,
  resolveBadgePt,
  resolveButtonPt,
  resolveCardPt,
  resolveCheckboxPt,
  resolveConfirmDialogPt,
  resolveInputPt,
  resolvePaginationPt,
  resolvePopoverPt,
  resolveTablePt,
  resolveTabsPt,
  resolveToastIcon,
  resolveToasterPt,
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
  it('ошибка красит рамку обёртки, обычная рамка вытесняется', () => {
    const r = resolveInputPt({ error: true })
    expect(r.root.class).toContain('border-error')
    expect(r.root.class).not.toContain('border-panel-border')
  })

  it('уровень 2 работает и на вложенные секции поля', () => {
    __setSkobUiTheme({ input: { input: 'text-lg' } })
    const r = resolveInputPt({})
    expect(r.input.class).toContain('text-lg')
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
