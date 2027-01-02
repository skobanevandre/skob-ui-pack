/**
 * PassThrough (pt) — механика стилизации skob-ui.
 *
 * Каскад — два слоя, каждый следующий ДОПОЛНЯЕТ предыдущий по секции:
 * 1. активная шкурка (дефолтная из src/skin/defaultSkin.ts с патчем потребителя,
 *    алиасы уже подставлены — useSkSkin());
 * 2. точечное переопределение в месте вызова — pt: секции { class, style }.
 *    Классы pt дописываются после классов шкурки, конфликтующие классы одной
 *    группы Tailwind (при одинаковых вариантах) разрешает skTwMerge:
 *    остаётся класс верхнего слоя, неконфликтующие сохраняются.
 * Произвольные значения — arbitrary-классами: 'bg-[#C96A5A]', 'max-w-[360px]'.
 */
import { skTwMerge } from './skTwMerge'
import { useSkSkin } from '../composables/useSkSkin'
import type { SkToastPosition, SkToastType } from '../composables/useSkToast'

/**
 * Предупреждение о секциях pt, переданных не объектом (E20): resolve читает
 * только поля class/style, поэтому секция строкой вида { root: 'p-4' }
 * молча не применяется. В dev-режиме предупреждаем один раз на пару
 * «компонент/секция» — повторные рендеры не спамят; в проде проверки нет.
 * undefined (весь pt или секция не передан) — норма, не предупреждается.
 */
const ptShapeWarned = new Set<string>()

function describePtValue(value: unknown): string {
  if (typeof value === 'string') return `строкой («${value}»)`
  if (value === null) return 'как null'
  if (Array.isArray(value)) return 'массивом'
  return `значением типа ${typeof value}`
}

export function warnPtShape(component: string, pt: unknown): void {
  if (!import.meta.dev) return
  const entries: [string, unknown][] =
    pt !== null && typeof pt === 'object' && !Array.isArray(pt)
      ? Object.entries(pt)
      : [['pt', pt]]
  for (const [section, value] of entries) {
    if (value === undefined) continue
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) continue
    const key = `${component}/${section}`
    if (ptShapeWarned.has(key)) continue
    ptShapeWarned.add(key)
    if (section === 'pt') {
      console.warn(
        `[${component}] параметр pt передан ${describePtValue(value)} — pt принимает объект «секция → { class, style }»; значение не применится`,
      )
    } else {
      console.warn(
        `[${component}] секция pt.${section} передана ${describePtValue(value)} — секция принимает только объект { class, style }; значение не применится`,
      )
    }
  }
}

/** Сброс дедупликации warnPtShape — для тестов. */
export function resetPtShapeWarnings(): void {
  ptShapeWarned.clear()
}

export type SkSeverity = 'default' | 'secondary' | 'success' | 'error' | 'warn' | 'info'
export type SkVariant = 'default' | 'icon' | 'text'

export const skSeverities: SkSeverity[] = ['default', 'secondary', 'success', 'error', 'warn', 'info']
export const skVariants: SkVariant[] = ['default', 'icon', 'text']

/** Секция pt: классы + inline-стили (как pass-through у PrimeVue) */
export interface SkPtSection {
  /** Строка секции — дополняет строку по умолчанию, конфликты классов решает skTwMerge в пользу pt */
  class?: string
  /** Inline-стили секции — точный CSS без классов */
  style?: Record<string, string>
}

export interface SkButtonPt {
  /** Корень кнопки */
  root?: SkPtSection
  /** Иконка */
  icon?: SkPtSection
}
/** Цветовая схема severity: заливная и текстовая ипостаси */
export interface SkSeverityScheme {
  filled: {
    bg: string
    text: string
    border?: string
    hoverShadow?: string
    hoverBorder?: string
    hoverBg?: string
  }
  text: {
    text: string
    hoverBg: string
  }
}
/* ─────────────── SkInput ─────────────── */

export interface SkInputPt {
  /** Внешний корень: держит позицию подписи и растяжение */
  root?: SkPtSection
  /** Обёртка ширины: полная по умолчанию, с боковой подписью — естественная */
  wrapper?: SkPtSection
  /** Рамка поля вокруг input */
  field?: SkPtSection
  /** Само поле input */
  input?: SkPtSection
  /** Иконка слева */
  icon?: SkPtSection
  /** Кнопка очистки */
  clear?: SkPtSection
  /** Подпись поля */
  label?: SkPtSection
}
/**
 * Поле: композиция пресета (корень с подписью + обёртка ширины + рамка +
 * прозрачное поле + иконка + крестик) + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt).
 */
export function resolveInputPt(
  state: { error?: boolean; icon?: boolean; clearable?: boolean; disabled?: boolean; labelPosition?: SkLabelPosition; stretch?: boolean; hasLabel?: boolean },
  pt?: SkInputPt,
): {
  root: { class: string; style?: Record<string, string> }
  wrapper: { class: string; style?: Record<string, string> }
  field: { class: string; style?: Record<string, string> }
  input: { class: string; style?: Record<string, string> }
  icon: { class: string; style?: Record<string, string> }
  clear: { class: string; style?: Record<string, string> }
  label: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkInput', pt)
  const preset = useSkSkin().input
  const position = state.labelPosition ?? 'right'
  const inColumn = position === 'top' || position === 'bottom'
  // Полная ширина — поведение по умолчанию; боковая подпись сжимает поле
  // до естественной, stretch возвращает полную ширину (в строке — flex-1)
  const wide = !state.hasLabel || inColumn
  return {
    root: {
      class: skTwMerge([
          preset.root,
          preset.positions[position],
          wide || state.stretch ? preset.stretchRoot : '',
        ].filter(Boolean).join(' '), pt?.root?.class),
      style: pt?.root?.style,
    },
    wrapper: {
      class: skTwMerge([
          preset.wrapper.base,
          wide ? preset.wrapper.stretchCol : state.stretch ? preset.wrapper.stretchRow : '',
        ].filter(Boolean).join(' '), pt?.wrapper?.class),
      style: pt?.wrapper?.style,
    },
    field: {
      class: skTwMerge([
          preset.field.base,
          state.error ? preset.field.error : preset.field.normal,
          state.disabled ? preset.field.disabled : '',
        ].filter(Boolean).join(' '), pt?.field?.class),
      style: pt?.field?.style,
    },
    input: {
      class: skTwMerge(preset.input, pt?.input?.class),
      style: pt?.input?.style,
    },
    icon: {
      class: skTwMerge(preset.icon, pt?.icon?.class),
      style: pt?.icon?.style,
    },
    clear: {
      class: skTwMerge(preset.clear, pt?.clear?.class),
      style: pt?.clear?.style,
    },
    label: {
      class: skTwMerge(preset.label, pt?.label?.class),
      style: pt?.label?.style,
    },
  }
}

/* ─────────────── SkTextarea ─────────────── */

/**
 * PassThrough-секции многострочного поля: набор секций свой (textarea вместо input,
 * без icon и clear), а пресет классов общий с SkInput — внешний вид берётся из
 * секции шкурки input, своя секция textarea в defaultSkin не заводится.
 */
export interface SkTextareaPt {
  /** Внешний корень: держит позицию подписи и растяжение */
  root?: SkPtSection
  /** Обёртка ширины поля */
  wrapper?: SkPtSection
  /** Рамка поля вокруг textarea */
  field?: SkPtSection
  /** Само многострочное поле textarea */
  textarea?: SkPtSection
  /** Подпись поля */
  label?: SkPtSection
}
/**
 * Многострочное поле: сборка классов переиспользует resolveInputPt (пресет input
 * активной шкурки), а поверх него — минимальная многострочная дельта и pt инстанса.
 * Дельта: items-start у рамки и у корня при боковой подписи (подпись и поле
 * выравниваются по верху, а не по центру строки), resize-y без autosize и
 * resize-none overflow-hidden при autosize. Порядок skTwMerge: пресет input →
 * многострочная дельта → pt инстанса (pt может перекрыть и дельту).
 */
export function resolveTextareaPt(
  state: { error?: boolean; disabled?: boolean; labelPosition?: SkLabelPosition; stretch?: boolean; hasLabel?: boolean; autosize?: boolean } = {},
  pt?: SkTextareaPt,
): {
  root: { class: string; style?: Record<string, string> }
  wrapper: { class: string; style?: Record<string, string> }
  field: { class: string; style?: Record<string, string> }
  textarea: { class: string; style?: Record<string, string> }
  label: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkTextarea', pt)
  const base = resolveInputPt({
    error: state.error,
    disabled: state.disabled,
    labelPosition: state.labelPosition,
    stretch: state.stretch,
    hasLabel: state.hasLabel,
  })
  const position = state.labelPosition ?? 'right'
  const sideLabel = position === 'left' || position === 'right'
  return {
    root: {
      class: skTwMerge(base.root.class, sideLabel ? 'items-start' : '', pt?.root?.class),
      style: pt?.root?.style,
    },
    wrapper: {
      class: skTwMerge(base.wrapper.class, pt?.wrapper?.class),
      style: pt?.wrapper?.style,
    },
    field: {
      class: skTwMerge(base.field.class, 'items-start', pt?.field?.class),
      style: pt?.field?.style,
    },
    textarea: {
      class: skTwMerge(base.input.class, state.autosize ? 'resize-none overflow-hidden' : 'resize-y', pt?.textarea?.class),
      style: pt?.textarea?.style,
    },
    label: {
      class: skTwMerge(base.label.class, pt?.label?.class),
      style: pt?.label?.style,
    },
  }
}

/* ─────────────── SkFileUpload ─────────────── */

/** PassThrough-секции плитки выбора файлов (шкурка fileUpload). */
export interface SkFileUploadPt {
  /** Внешняя обёртка плитки и скрытого input */
  root?: SkPtSection
  /** Кнопка-плитка с пунктирной рамкой */
  tile?: SkPtSection
  /** Иконка по умолчанию (когда не uploading и слот пуст) */
  icon?: SkPtSection
  /** Спиннер загрузки (когда uploading и слот пуст) */
  spinner?: SkPtSection
  /** Основная подпись плитки */
  label?: SkPtSection
  /** Строка подсказки под подписью */
  hint?: SkPtSection
  /** Скрытый нативный input type="file" */
  input?: SkPtSection
}
/**
 * Плитка выбора файлов: пресет fileUpload шкурки + состояние (dragging перекрывает
 * idle, disabled приглушает, uploading блокирует курсор без приглушения) + pt.
 */
export function resolveFileUploadPt(
  state: { dragging?: boolean; disabled?: boolean; uploading?: boolean } = {},
  pt?: SkFileUploadPt,
): {
  root: { class: string; style?: Record<string, string> }
  tile: { class: string; style?: Record<string, string> }
  icon: { class: string; style?: Record<string, string> }
  spinner: { class: string; style?: Record<string, string> }
  label: { class: string; style?: Record<string, string> }
  hint: { class: string; style?: Record<string, string> }
  input: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkFileUpload', pt)
  const preset = useSkSkin().fileUpload
  return {
    root: {
      class: skTwMerge(preset.root, pt?.root?.class),
      style: pt?.root?.style,
    },
    tile: {
      class: skTwMerge([
        preset.tile,
        state.disabled ? preset.disabled : state.dragging ? preset.dragging : preset.idle,
        state.uploading && !state.disabled ? 'cursor-not-allowed' : '',
      ].filter(Boolean).join(' '), pt?.tile?.class),
      style: pt?.tile?.style,
    },
    icon: {
      class: skTwMerge(preset.icon, pt?.icon?.class),
      style: pt?.icon?.style,
    },
    spinner: {
      class: skTwMerge(preset.spinner, pt?.spinner?.class),
      style: pt?.spinner?.style,
    },
    label: {
      class: skTwMerge(preset.label, pt?.label?.class),
      style: pt?.label?.style,
    },
    hint: {
      class: skTwMerge(preset.hint, pt?.hint?.class),
      style: pt?.hint?.style,
    },
    input: {
      class: skTwMerge(preset.input, pt?.input?.class),
      style: pt?.input?.style,
    },
  }
}

/* ─────────────── SkCheckbox ─────────────── */

export interface SkCheckboxPt {
  /** Вся строка с кликом (обёртка label) */
  root?: SkPtSection
  /** Квадратик */
  box?: SkPtSection
  /** Галочка */
  check?: SkPtSection
  /** Подпись */
  label?: SkPtSection
}

/** Позиция подписи относительно элемента выбора; top/bottom центруют. Общий для чекбокса и toggle */
export type SkLabelPosition = 'left' | 'right' | 'top' | 'bottom'
/**
 * Чекбокс: композиция пресета (база + состояние выбора + позиция подписи)
 * + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt).
 */
export function resolveCheckboxPt(
  state: { checked?: boolean; disabled?: boolean; labelPosition?: SkLabelPosition },
  pt?: SkCheckboxPt,
): {
  root: { class: string; style?: Record<string, string> }
  box: { class: string; style?: Record<string, string> }
  check: { class: string; style?: Record<string, string> }
  label: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkCheckbox', pt)
  const preset = useSkSkin().checkbox
  const position = state.labelPosition ?? 'right'
  return {
    root: {
      class: skTwMerge([
          preset.root,
          preset.positions[position],
          state.disabled ? preset.disabled : '',
        ].filter(Boolean).join(' '), pt?.root?.class),
      style: pt?.root?.style,
    },
    box: {
      class: skTwMerge([preset.box.base, state.checked ? preset.box.checked : preset.box.idle].join(' '), pt?.box?.class),
      style: pt?.box?.style,
    },
    check: {
      class: skTwMerge(preset.check, pt?.check?.class),
      style: pt?.check?.style,
    },
    label: {
      class: skTwMerge(preset.label, pt?.label?.class),
      style: pt?.label?.style,
    },
  }
}

/* ─────────────── SkToggle ─────────────── */

export interface SkTogglePt {
  /** Вся строка с кликом (обёртка label) */
  root?: SkPtSection
  /** Трек — пилюля, по которой ездит ручка */
  track?: SkPtSection
  /** Ручка */
  thumb?: SkPtSection
  /** Подпись */
  label?: SkPtSection
}
/**
 * Toggle: композиция пресета (база + состояние + позиция подписи + растяжение)
 * + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt).
 */
export function resolveTogglePt(
  state: { checked?: boolean; disabled?: boolean; labelPosition?: SkLabelPosition; stretch?: boolean },
  pt?: SkTogglePt,
): {
  root: { class: string; style?: Record<string, string> }
  track: { class: string; style?: Record<string, string> }
  thumb: { class: string; style?: Record<string, string> }
  label: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkToggle', pt)
  const preset = useSkSkin().toggle
  const position = state.labelPosition ?? 'right'
  const inColumn = position === 'top' || position === 'bottom'
  return {
    root: {
      class: skTwMerge([
          preset.root,
          preset.positions[position],
          state.stretch ? preset.stretchRoot : '',
          state.disabled ? preset.disabled : '',
        ].filter(Boolean).join(' '), pt?.root?.class),
      style: pt?.root?.style,
    },
    track: {
      class: skTwMerge([
          preset.track.base,
          state.stretch ? (inColumn ? preset.stretchCol : preset.stretchRow) : '',
          state.checked ? preset.track.checked : preset.track.idle,
        ].filter(Boolean).join(' '), pt?.track?.class),
      style: pt?.track?.style,
    },
    thumb: {
      class: skTwMerge([preset.thumb.base, state.checked ? preset.thumb.checked : preset.thumb.idle].join(' '), pt?.thumb?.class),
      style: pt?.thumb?.style,
    },
    label: {
      class: skTwMerge(preset.label, pt?.label?.class),
      style: pt?.label?.style,
    },
  }
}

/* ─────────────── SkSelect ─────────────── */

/** Описание одной опции селекта */
export interface SkSelectOption {
  /** Текст опции */
  label: string
  /** Значение опции */
  value: string | number | null
}

export interface SkSelectPt {
  /** Вся строка с подписью */
  root?: SkPtSection
  /** Обёртка поля — точка отсчёта ширины */
  wrapper?: SkPtSection
  /** Кнопка-триггер */
  trigger?: SkPtSection
  /** Стрелка в триггере */
  arrow?: SkPtSection
  /** Крестик обнуления выбора */
  clear?: SkPtSection
  /** Панель списка */
  panel?: SkPtSection
  /** Опция списка */
  option?: SkPtSection
  /** Подпись */
  label?: SkPtSection
  /** Чипс выбранного значения в мульти-режиме */
  tag?: SkPtSection
}
/**
 * Select: композиция пресета (обёртка + триггер + открытое состояние + крестик +
 * позиция подписи + растяжение) + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt).
 * Опция собирается отдельно — resolveSelectOption.
 */
export function resolveSelectPt(
  state: { open?: boolean; hasValue?: boolean; clearable?: boolean; disabled?: boolean; labelPosition?: SkLabelPosition; stretch?: boolean; multiple?: boolean },
  pt?: SkSelectPt,
): {
  root: { class: string; style?: Record<string, string> }
  wrapper: { class: string; style?: Record<string, string> }
  trigger: { class: string; style?: Record<string, string> }
  data: { class: string }
  icons: { class: string }
  arrow: { class: string; style?: Record<string, string> }
  clear: { class: string; style?: Record<string, string> }
  panel: { class: string; style?: Record<string, string> }
  label: { class: string; style?: Record<string, string> }
  tag: { class: string; style?: Record<string, string> }
  tagClear: { class: string }
} {
  warnPtShape('SkSelect', pt)
  const preset = useSkSkin().select
  const position = state.labelPosition ?? 'right'
  const inColumn = position === 'top' || position === 'bottom'
  return {
    root: {
      class: skTwMerge([
          preset.root,
          preset.positions[position],
          state.stretch ? preset.stretchRoot : '',
          state.disabled ? preset.disabled : '',
        ].filter(Boolean).join(' '), pt?.root?.class),
      style: pt?.root?.style,
    },
    wrapper: {
      class: skTwMerge([
          preset.wrapper.base,
          state.stretch ? (inColumn ? preset.wrapper.stretchCol : preset.wrapper.stretchRow) : '',
        ].filter(Boolean).join(' '), pt?.wrapper?.class),
      style: pt?.wrapper?.style,
    },
    trigger: {
      class: skTwMerge([
          preset.trigger.base,
          state.open ? preset.trigger.open : preset.trigger.idle,
          state.hasValue ? '' : preset.trigger.placeholder,
          state.multiple ? preset.trigger.multiple : '',
        ].filter(Boolean).join(' '), pt?.trigger?.class),
      style: pt?.trigger?.style,
    },
    data: {
      class: state.multiple ? preset.tagsRow : preset.data,
    },
    icons: {
      class: preset.icons,
    },
    arrow: {
      class: skTwMerge([preset.arrow, state.open ? preset.arrowOpen : ''].filter(Boolean).join(' '), pt?.arrow?.class),
      style: pt?.arrow?.style,
    },
    clear: {
      class: skTwMerge(preset.clear, pt?.clear?.class),
      style: pt?.clear?.style,
    },
    panel: {
      class: skTwMerge(preset.panel, pt?.panel?.class),
      style: pt?.panel?.style,
    },
    label: {
      class: skTwMerge(preset.label, pt?.label?.class),
      style: pt?.label?.style,
    },
    tag: {
      class: skTwMerge(preset.tag.base, pt?.tag?.class),
      style: pt?.tag?.style,
    },
    tagClear: {
      class: preset.tag.clear,
    },
  }
}

/**
 * Опция селекта: база + выбранное состояние + pt-секция option — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt).
 * Возвращает также колонку галочки и текстовый span.
 */
export function resolveSelectOption(
  state: { selected?: boolean },
  pt?: SkSelectPt,
): {
  class: string
  style?: Record<string, string>
  check: { class: string }
  text: { class: string }
} {
  const preset = useSkSkin().select.option
  return {
    class: skTwMerge([preset.base, state.selected ? preset.selected : preset.idle].join(' '), pt?.option?.class),
    style: pt?.option?.style,
    check: { class: preset.check },
    text: { class: preset.text },
  }
}

/* ─────────────── SkToaster ─────────────── */

/** Позиция стека уведомлений: угол экрана (определение в composables/useSkToast) */
export interface SkToasterPt {
  /** Контейнер стека — fixed в углу экрана */
  root?: SkPtSection
  /** Карточка уведомления */
  toast?: SkPtSection
  /** Иконка типа (красит resolveToastIcon) */
  icon?: SkPtSection
  /** Текст сообщения */
  message?: SkPtSection
  /** Крестик закрытия */
  close?: SkPtSection
}

/** Позиция подсказки относительно триггера */
export type SkTooltipPosition = 'top' | 'bottom' | 'left' | 'right'

export interface SkTooltipPt {
  /** Обёртка-триггер (span вокруг слота) */
  root?: SkPtSection
  /** Панель подсказки */
  panel?: SkPtSection
  /** Стрелка-указатель на триггер */
  arrow?: SkPtSection
  /** Текст сообщения */
  message?: SkPtSection
}

/* ─────────────── SkTable ─────────────── */

/** Направление сортировки столбца; пустая строка — столбец не сортируется */
export type SkTableSortDirection = 'asc' | 'desc' | ''

export interface SkTableColumn<T = Record<string, unknown>> {
  /** Ключ поля в строке данных */
  key: string
  /** Заголовок столбца */
  label: string
  /** Можно ли сортировать по этому столбцу */
  sortable?: boolean
  /** Кастомный рендер ячейки (возвращает строку или vnode-совместимое значение) */
  render?: (row: T) => unknown
}

export interface SkTablePt {
  /** Внешняя обёртка с overflow-x-auto и опциональной липкой шапкой */
  root?: SkPtSection
  /** Нативный &lt;table&gt; */
  table?: SkPtSection
  /** Шапка &lt;thead&gt; */
  head?: SkPtSection
  /** Строка заголовка &lt;tr&gt; */
  headRow?: SkPtSection
  /** Ячейка заголовка &lt;th&gt; */
  headCell?: SkPtSection
  /** Тело &lt;tbody&gt; */
  body?: SkPtSection
  /** Строка данных &lt;tr&gt; (компонент SkTableItem) */
  row?: SkPtSection
  /** Ячейка данных &lt;td&gt; */
  cell?: SkPtSection
  /** Пустое состояние (нет строк) */
  empty?: SkPtSection
  /** Контейнер пагинации под таблицей */
  pagination?: SkPtSection
  /** Кнопка «назад» встроенной пагинации таблицы */
  paginationPrev?: SkPtSection
  /** Кнопка «вперёд» встроенной пагинации таблицы */
  paginationNext?: SkPtSection
}
/**
 * Таблица: композиция пресета (обёртка + нативная таблица + липкая шапка +
 * состояние сортировки колонки + sticky-состояния ячеек) + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt). headCell и cell резолвятся per-ячейка: корень вызывает resolve
 * на каждую колонку шапки, SkTableItem — на каждую ячейку строки.
 * Возвращает классы для корня, таблицы, шапки, строки заголовка, ячейки
 * заголовка (sortable/сортировка/sticky), тела, строки, ячейки
 * (sticky-колонка/строка/угол/граница), пустого состояния и пагинации.
 */
export function resolveTablePt(
  state: {
    sortable?: boolean
    sorted?: SkTableSortDirection
    stickyHeader?: boolean
    /** Ячейка принадлежит закреплённой колонке (считая слева) */
    stickyColumn?: boolean
    /** Последняя закреплённая колонка — граница после неё */
    stickyEdge?: boolean
    /** Строка закреплена сверху (stickyRows) */
    stickyRow?: boolean
  },
  pt?: SkTablePt,
): {
  root: { class: string; style?: Record<string, string> }
  table: { class: string; style?: Record<string, string> }
  head: { class: string; style?: Record<string, string> }
  headRow: { class: string; style?: Record<string, string> }
  headCell: { class: string; style?: Record<string, string> }
  body: { class: string; style?: Record<string, string> }
  row: { class: string; style?: Record<string, string> }
  cell: { class: string; style?: Record<string, string> }
  empty: { class: string; style?: Record<string, string> }
  pagination: { class: string; style?: Record<string, string> }
  paginationPrev: { class: string; style?: Record<string, string> }
  paginationNext: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkTable', pt)
  const preset = useSkSkin().table
  const sorted = state.sorted ?? ''
  const isSorted = sorted !== ''
  return {
    root: {
      class: skTwMerge([preset.root.base, state.stickyHeader ? preset.root.sticky : ''].filter(Boolean).join(' '), pt?.root?.class),
      style: pt?.root?.style,
    },
    table: {
      class: skTwMerge(preset.table, pt?.table?.class),
      style: pt?.table?.style,
    },
    head: {
      class: skTwMerge(preset.head, pt?.head?.class),
      style: pt?.head?.style,
    },
    headRow: {
      class: skTwMerge(preset.headRow, pt?.headRow?.class),
      style: pt?.headRow?.style,
    },
    headCell: {
      class: skTwMerge([
          preset.headCell.base,
          state.sortable ? preset.headCell.sortable : '',
          isSorted ? (sorted === 'asc' ? preset.headCell.sortedAsc : preset.headCell.sortedDesc) : '',
          (state.stickyHeader || state.stickyColumn) ? preset.headCell.sticky : '',
          state.stickyHeader && state.stickyColumn ? preset.headCell.stickyCorner : '',
          state.stickyEdge ? preset.headCell.edge : '',
        ].filter(Boolean).join(' '), pt?.headCell?.class),
      style: pt?.headCell?.style,
    },
    body: {
      class: skTwMerge(preset.body, pt?.body?.class),
      style: pt?.body?.style,
    },
    row: {
      class: skTwMerge(preset.row, pt?.row?.class),
      style: pt?.row?.style,
    },
    cell: {
      class: skTwMerge([
          preset.cell.base,
          state.stickyColumn ? preset.cell.stickyColumn : '',
          state.stickyRow ? preset.cell.stickyRow : '',
          state.stickyColumn && state.stickyRow ? preset.cell.stickyCorner : '',
          state.stickyEdge ? preset.cell.edge : '',
        ].filter(Boolean).join(' '), pt?.cell?.class),
      style: pt?.cell?.style,
    },
    empty: {
      class: skTwMerge(preset.empty, pt?.empty?.class),
      style: pt?.empty?.style,
    },
    pagination: {
      class: skTwMerge('', pt?.pagination?.class),
      style: pt?.pagination?.style,
    },
    paginationPrev: {
      class: skTwMerge(preset.paginationPrev, pt?.paginationPrev?.class),
      style: pt?.paginationPrev?.style,
    },
    paginationNext: {
      class: skTwMerge(preset.paginationNext, pt?.paginationNext?.class),
      style: pt?.paginationNext?.style,
    },
  }
}

/* ─────────────── SkCard ─────────────── */

export interface SkCardPt {
  /** Карточка-контейнер (корневой &lt;div&gt;) */
  root?: SkPtSection
  /** Заголовок карточки (если передан title) */
  header?: SkPtSection
  /** Текст заголовка (title внутри шапки) */
  headerTitle?: SkPtSection
  /** Контейнер слота headerAction (правая часть шапки) */
  headerAction?: SkPtSection
  /** Тело карточки (слот по умолчанию) */
  body?: SkPtSection
  /** Нижний колонтитул (слот footer) */
  footer?: SkPtSection
}
/**
 * Карточка: композиция пресета (корень + опциональные header/body/footer) +
 * + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt). Состояния нет — секции собираются одинаково
 * при каждом вызове (заголовок/тело/колонтитул — по наличию слотов в
 * шаблоне, не через resolve).
 */
export function resolveCardPt(pt?: SkCardPt): {
  root: { class: string; style?: Record<string, string> }
  header: { class: string; style?: Record<string, string> }
  headerTitle: { class: string; style?: Record<string, string> }
  headerAction: { class: string; style?: Record<string, string> }
  body: { class: string; style?: Record<string, string> }
  footer: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkCard', pt)
  const preset = useSkSkin().card
  return {
    root: { class: skTwMerge(preset.root, pt?.root?.class), style: pt?.root?.style },
    header: { class: skTwMerge(preset.header, pt?.header?.class), style: pt?.header?.style },
    headerTitle: { class: skTwMerge(preset.headerTitle, pt?.headerTitle?.class), style: pt?.headerTitle?.style },
    headerAction: { class: skTwMerge(preset.headerAction, pt?.headerAction?.class), style: pt?.headerAction?.style },
    body: { class: skTwMerge(preset.body, pt?.body?.class), style: pt?.body?.style },
    footer: { class: skTwMerge(preset.footer, pt?.footer?.class), style: pt?.footer?.style },
  }
}

/* ─────────────── SkAlert ─────────────── */

export interface SkAlertPt {
  /** Карточка предупреждения (корневой &lt;div&gt;) */
  root?: SkPtSection
  /** Иконка слева (SkIcon) */
  icon?: SkPtSection
  /** Текст сообщения */
  message?: SkPtSection
  /** Крестик закрытия */
  close?: SkPtSection
}
/**
 * Алерт: композиция пресета (база severity из шкурки + рамка +
 * иконка + текст + крестик) + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt). Состояния нет —
 * severity и closable передаются в пресет-функцию, классы собираются
 * одинаково при каждом вызове.
 */
export function resolveAlertPt(
  severity: SkSeverity,
  pt?: SkAlertPt,
): {
  root: { class: string; style?: Record<string, string> }
  icon: { class: string; style?: Record<string, string> }
  message: { class: string; style?: Record<string, string> }
  close: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkAlert', pt)
  const preset = useSkSkin().alert
  const scheme = (useSkSkin().alert.severities as Record<SkSeverity, SkSeverityScheme>)[severity]
  const bg = scheme.filled.bg ?? ''
  return {
    root: {
      class: skTwMerge([preset.base, bg, preset.text].filter(Boolean).join(' '), pt?.root?.class),
      style: pt?.root?.style,
    },
    icon: { class: skTwMerge(preset.icon, pt?.icon?.class), style: pt?.icon?.style },
    message: { class: skTwMerge(preset.message, pt?.message?.class), style: pt?.message?.style },
    close: { class: skTwMerge(preset.close, pt?.close?.class), style: pt?.close?.style },
  }
}

/* ─────────────── SkBadge ─────────────── */

export interface SkBadgePt {
  /** Сам бейдж &lt;span&gt; */
  root?: SkPtSection
}
/**
 * Бейдж: композиция пресета (база + цветовая схема severity) + pt-секция root — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt). Активного состояния нет — классы собираются одинаково
 * при каждом вызове (состояние severity передаётся в resolve, не в DOM).
 */
export function resolveBadgePt(severity: SkSeverity, pt?: SkBadgePt): {
  root: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkBadge', pt)
  const preset = useSkSkin().badge
  const scheme = (useSkSkin().badge.severities as Record<SkSeverity, SkSeverityScheme>)[severity]
  const colors = [scheme.filled.bg, scheme.filled.text, scheme.filled.hoverShadow].filter(Boolean)
  return {
    root: {
      class: skTwMerge([preset.base, ...colors].filter(Boolean).join(' '), pt?.root?.class),
      style: pt?.root?.style,
    },
  }
}

/* ─────────────── SkPagination ─────────────── */

export interface SkPaginationPt {
  /** Корневой контейнер (flex-ряд со счётчиком и кнопками) */
  root?: SkPtSection
  /** Кнопка «назад» */
  prev?: SkPtSection
  /** Кнопка «вперёд» */
  next?: SkPtSection
  /** Кнопка страницы (не текущая) */
  page?: SkPtSection
  /** Текущая страница (доп. классы поверх page) */
  current?: SkPtSection
  /** Многоточие-разделитель */
  dots?: SkPtSection
  /** Счётчик «3 / 7 · 42 строк» */
  info?: SkPtSection
}
/**
 * Пагинация: композиция пресета (корень + кнопки + текущая + многоточие +
 * счётчик) + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt). Состояния disabled применяются в
 * шаблоне по краям (первая/последняя страница), current — по совпадению
 * страницы: кнопки страниц собираются в SkPagination циклом по массиву
 * видимых страниц (числа + '…' как многоточие).
 */
export function resolvePaginationPt(
  state: { current?: boolean; disabled?: boolean },
  pt?: SkPaginationPt,
): {
  root: { class: string; style?: Record<string, string> }
  prev: { class: string; style?: Record<string, string> }
  next: { class: string; style?: Record<string, string> }
  page: { class: string; style?: Record<string, string> }
  current: { class: string; style?: Record<string, string> }
  dots: { class: string; style?: Record<string, string> }
  info: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkPagination', pt)
  const preset = useSkSkin().pagination
  return {
    root: { class: skTwMerge(preset.root, pt?.root?.class), style: pt?.root?.style },
    prev: { class: skTwMerge(preset.prev, pt?.prev?.class), style: pt?.prev?.style },
    next: { class: skTwMerge(preset.next, pt?.next?.class), style: pt?.next?.style },
    page: { class: skTwMerge(preset.page, pt?.page?.class), style: pt?.page?.style },
    current: { class: skTwMerge([preset.page, preset.current].join(' '), pt?.current?.class), style: pt?.current?.style },
    dots: { class: skTwMerge(preset.dots, pt?.dots?.class), style: pt?.dots?.style },
    info: { class: skTwMerge(preset.info, pt?.info?.class), style: pt?.info?.style },
  }
}

/** Описание одной вкладки */
export interface SkTabItem {
  /** Текст на кнопке вкладки */
  label: string
  /** Уникальное значение вкладки */
  value: string
  /** Вкладка недоступна (клик и фокус отключены) */
  disabled?: boolean
}

export interface SkTabsPt {
  /** Корневой контейнер (вертикальный стек: бар + панели) */
  root?: SkPtSection
  /** Обёртка таб-бара (sticky-опционально, relative для стрелок) */
  bar?: SkPtSection
  /** Контейнер прокрутки вкладок (overflow-x-auto) */
  tabList?: SkPtSection
  /** Кнопка-вкладка &lt;button&gt; */
  tab?: SkPtSection
  /** Активная вкладка (дополнительные классы поверх tab) */
  tabActive?: SkPtSection
  /** Индикатор активной вкладки (нижняя линия) */
  indicator?: SkPtSection
  /** Контейнер панелей содержимого */
  panels?: SkPtSection
  /** Одна панель содержимого */
  panel?: SkPtSection
  /** Кнопки прокрутки таб-бара (стрелки; геометрия в шаблоне) */
  arrow?: SkPtSection
}
/**
 * Табы: композиция пресета (корень + бар + список + вкладка + активная +
 * индикатор + панели + панель) + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt).
 * Динамических состояний у самих секций нет — активность вкладки держит
 * SkTabs (modelValue), tabActive применяется в шаблоне по условию.
 */
export function resolveTabsPt(pt?: SkTabsPt): {
  root: { class: string; style?: Record<string, string> }
  bar: { class: string; style?: Record<string, string> }
  tabList: { class: string; style?: Record<string, string> }
  tab: { class: string; style?: Record<string, string> }
  tabActive: { class: string; style?: Record<string, string> }
  indicator: { class: string; style?: Record<string, string> }
  panels: { class: string; style?: Record<string, string> }
  panel: { class: string; style?: Record<string, string> }
  arrow: { class: string; style?: Record<string, string> }
  disabled: { class: string }
} {
  warnPtShape('SkTabs', pt)
  const preset = useSkSkin().tabs
  return {
    root: { class: skTwMerge(preset.root, pt?.root?.class), style: pt?.root?.style },
    bar: { class: skTwMerge(preset.bar, pt?.bar?.class), style: pt?.bar?.style },
    tabList: { class: skTwMerge(preset.tabList, pt?.tabList?.class), style: pt?.tabList?.style },
    tab: { class: skTwMerge(preset.tab, pt?.tab?.class), style: pt?.tab?.style },
    tabActive: { class: skTwMerge(preset.tabActive, pt?.tabActive?.class), style: pt?.tabActive?.style },
    indicator: { class: skTwMerge(preset.indicator, pt?.indicator?.class), style: pt?.indicator?.style },
    panels: { class: skTwMerge(preset.panels, pt?.panels?.class), style: pt?.panels?.style },
    panel: { class: skTwMerge(preset.panel, pt?.panel?.class), style: pt?.panel?.style },
    arrow: { class: skTwMerge(preset.arrow, pt?.arrow?.class), style: pt?.arrow?.style },
    disabled: { class: preset.disabled },
  }
}

/* ─────────────── SkPopover ─────────────── */

/** Позиция панели поповера относительно триггера (та же шкала, что у тултипа) */
export type SkPopoverPosition = 'top' | 'bottom' | 'left' | 'right'

export interface SkPopoverPt {
  /** Обёртка-триггер (span вокруг слота) */
  root?: SkPtSection
  /** Панель у триггера (fixed, интерактивная — pointer-events-auto) */
  panel?: SkPtSection
  /** Контейнер содержимого слота content */
  content?: SkPtSection
  /** Стрелка-указатель на триггер */
  arrow?: SkPtSection
}
/**
 * Поповер: композиция пресета (позиция → сторона стрелки и анимация)
 * + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt). Динамических состояний нет — секции
 * собираются одинаково при каждом вызове.
 */
export function resolvePopoverPt(
  state: { position?: SkPopoverPosition },
  pt?: SkPopoverPt,
): {
  root: { class: string; style?: Record<string, string> }
  panel: { class: string; style?: Record<string, string> }
  content: { class: string; style?: Record<string, string> }
  arrow: { class: string; style?: Record<string, string> }
  transition: { enterActive: string; enterFrom: string; enterTo: string; leaveActive: string; leaveFrom: string; leaveTo: string }
} {
  warnPtShape('SkPopover', pt)
  const preset = useSkSkin().popover
  const position = state.position ?? 'bottom'
  return {
    root: {
      class: skTwMerge(preset.root, pt?.root?.class),
      style: pt?.root?.style,
    },
    panel: {
      class: skTwMerge(preset.panel, pt?.panel?.class),
      style: pt?.panel?.style,
    },
    content: {
      class: skTwMerge(preset.content, pt?.content?.class),
      style: pt?.content?.style,
    },
    arrow: {
      class: skTwMerge([preset.arrow.base, preset.arrow[position]].filter(Boolean).join(' '), pt?.arrow?.class),
      style: pt?.arrow?.style,
    },
    transition: preset.transition[position],
  }
}
/**
 * Тостер: композиция пресета (угол экрана) + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt).
 * Анимацию transition отдаёт целиком — по стороне угла, без темы и pt.
 * Иконку уведомления собирает resolveToastIcon.
 */
export function resolveToasterPt(
  state: { position?: SkToastPosition },
  pt?: SkToasterPt,
): {
  root: { class: string; style?: Record<string, string> }
  toast: { class: string; style?: Record<string, string> }
  message: { class: string; style?: Record<string, string> }
  close: { class: string; style?: Record<string, string> }
  transition: { enterActive: string; enterFrom: string; enterTo: string; leaveActive: string; leaveFrom: string; leaveTo: string; move: string }
} {
  warnPtShape('SkToaster', pt)
  const preset = useSkSkin().toaster
  const position = state.position ?? 'top-right'
  return {
    root: {
      class: skTwMerge([preset.root.base, preset.root.positions[position]].filter(Boolean).join(' '), pt?.root?.class),
      style: pt?.root?.style,
    },
    toast: {
      class: skTwMerge(preset.toast, pt?.toast?.class),
      style: pt?.toast?.style,
    },
    message: {
      class: skTwMerge(preset.message, pt?.message?.class),
      style: pt?.message?.style,
    },
    close: {
      class: skTwMerge(preset.close, pt?.close?.class),
      style: pt?.close?.style,
    },
    transition: position.endsWith('left') ? preset.transitionLeft : preset.transition,
  }
}

/**
 * Иконка уведомления: база + цвет типа (severities) + pt-секция icon — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt). Собирается на каждый тост — цвет у каждого свой.
 */
export function resolveToastIcon(
  state: { type: SkToastType },
  pt?: SkToasterPt,
): {
  class: string
  style?: Record<string, string>
} {
  return {
    class: skTwMerge([useSkSkin().toaster.icon, useSkSkin().toaster.severities[state.type]].filter(Boolean).join(' '), pt?.icon?.class),
    style: pt?.icon?.style,
  }
}

/* ─────────────── SkConfirmDialog ─────────────── */

export interface SkConfirmDialogPt {
  /** Затемнение под панелью */
  backdrop?: SkPtSection
  /** Карточка диалога */
  panel?: SkPtSection
  /** Заголовок */
  title?: SkPtSection
  /** Текст сообщения (или содержимое слота) */
  message?: SkPtSection
  /** Ряд кнопок */
  footer?: SkPtSection
  /** Крестик закрытия */
  close?: SkPtSection
  /** Кнопка отмены — секции SkButton (root, icon). Слой 2 (композиция): без pt кнопки идут по собственному каскаду; переданные секции дополняют пресет кнопки (конфликты решает skTwMerge в пользу pt) */
  cancelButton?: SkButtonPt
  /** Кнопка подтверждения — секции SkButton (root, icon). Слой 2 (композиция): без pt кнопки идут по собственному каскаду; переданные секции дополняют пресет кнопки (конфликты решает skTwMerge в пользу pt) */
  confirmButton?: SkButtonPt
}
/**
 * Подтверждение: пресет + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt). Динамических состояний
 * нет — секции собираются одинаково при каждом вызове. Секции cancelButton
 * и confirmButton имеют форму SkButton и передаются внутренним SkButton как
 * есть (слой 2 каскада — композиция): pt не передан — секции не выдаются
 * вовсе и кнопки идут по собственному каскаду; переданные секции дополняют
 * пресет кнопки — внутренний SkButton смерджит их со своей строкой через
 * resolveButtonPt (не заменяют целиком).
 */
export function resolveConfirmDialogPt(pt?: SkConfirmDialogPt): {
  backdrop: { class: string; style?: Record<string, string> }
  wrapper: { class: string }
  panel: { class: string; style?: Record<string, string> }
  title: { class: string; style?: Record<string, string> }
  message: { class: string; style?: Record<string, string> }
  footer: { class: string; style?: Record<string, string> }
  close: { class: string; style?: Record<string, string> }
  cancelButton?: SkButtonPt
  confirmButton?: SkButtonPt
  transition: {
    backdrop: { enterActive: string; enterFrom: string; enterTo: string; leaveActive: string; leaveFrom: string; leaveTo: string }
    panel: { enterActive: string; enterFrom: string; enterTo: string; leaveActive: string; leaveFrom: string; leaveTo: string }
  }
} {
  warnPtShape('SkConfirmDialog', pt)
  const preset = useSkSkin().confirmDialog
  return {
    backdrop: {
      class: skTwMerge(preset.backdrop, pt?.backdrop?.class),
      style: pt?.backdrop?.style,
    },
    wrapper: {
      class: preset.panelWrapper,
    },
    panel: {
      class: skTwMerge(preset.panel, pt?.panel?.class),
      style: pt?.panel?.style,
    },
    title: {
      class: skTwMerge(preset.title, pt?.title?.class),
      style: pt?.title?.style,
    },
    message: {
      class: skTwMerge(preset.message, pt?.message?.class),
      style: pt?.message?.style,
    },
    footer: {
      class: skTwMerge(preset.footer, pt?.footer?.class),
      style: pt?.footer?.style,
    },
    close: {
      class: skTwMerge(preset.close, pt?.close?.class),
      style: pt?.close?.style,
    },
    // Слой 2 (композиция): секции кнопок передаются внутренним SkButton как
    // есть. Раньше здесь шился объект с root.class ?? '' — пустая строка
    // побеждала пресет кнопки в resolveButtonPt и оставляла её голой (E26).
    cancelButton: pt?.cancelButton,
    confirmButton: pt?.confirmButton,
    transition: preset.transition,
  }
}

/* ─────────────── SkDialog ─────────────── */

export interface SkDialogPt {
  /** Затемнение под панелью */
  backdrop?: SkPtSection
  /** Карточка диалога */
  panel?: SkPtSection
  /** Заголовок */
  title?: SkPtSection
  /** Крестик закрытия */
  close?: SkPtSection
  /** Область содержимого — скроллится, если контент выше вьюпорта */
  content?: SkPtSection
  /** Подвал диалога (слот footer) — закреплён под скролл-областью */
  footer?: SkPtSection
}
/**
 * Диалог: пресет + ширина из пропа maxWidth + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt).
 * Ширина подставляется в панель после пресета и до pt — поэтому maxWidth
 * перебивает пресетную ширину, а pt.panel с max-w-* перебивает maxWidth,
 * не стирая остальные классы панели.
 * Динамических состояний нет — секции собираются одинаково при каждом вызове.
 */
export function resolveDialogPt(pt?: SkDialogPt, maxWidth = 'max-w-2xl'): {
  backdrop: { class: string; style?: Record<string, string> }
  wrapper: { class: string }
  panel: { class: string; style?: Record<string, string> }
  title: { class: string; style?: Record<string, string> }
  close: { class: string; style?: Record<string, string> }
  content: { class: string; style?: Record<string, string> }
  footer: { class: string; style?: Record<string, string> }
  transition: {
    backdrop: { enterActive: string; enterFrom: string; enterTo: string; leaveActive: string; leaveFrom: string; leaveTo: string }
    panel: { enterActive: string; enterFrom: string; enterTo: string; leaveActive: string; leaveFrom: string; leaveTo: string }
  }
} {
  warnPtShape('SkDialog', pt)
  const preset = useSkSkin().dialog
  return {
    backdrop: {
      class: skTwMerge(preset.backdrop, pt?.backdrop?.class),
      style: pt?.backdrop?.style,
    },
    wrapper: {
      class: preset.panelWrapper,
    },
    panel: {
      class: skTwMerge([preset.panel, maxWidth].join(' '), pt?.panel?.class),
      style: pt?.panel?.style,
    },
    title: {
      class: skTwMerge(preset.title, pt?.title?.class),
      style: pt?.title?.style,
    },
    close: {
      class: skTwMerge(preset.close, pt?.close?.class),
      style: pt?.close?.style,
    },
    content: {
      class: skTwMerge(preset.content, pt?.content?.class),
      style: pt?.content?.style,
    },
    footer: {
      class: skTwMerge(preset.footer, pt?.footer?.class),
      style: pt?.footer?.style,
    },
    transition: preset.transition,
  }
}

/**
 * Тултип: композиция пресета (позиция → сторона стрелки и анимация)
 * + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt). Динамических состояний нет — секции
 * собираются одинаково при каждом вызове.
 */
export function resolveTooltipPt(
  state: { position?: SkTooltipPosition },
  pt?: SkTooltipPt,
): {
  root: { class: string; style?: Record<string, string> }
  panel: { class: string; style?: Record<string, string> }
  arrow: { class: string; style?: Record<string, string> }
  message: { class: string; style?: Record<string, string> }
  transition: { enterActive: string; enterFrom: string; enterTo: string; leaveActive: string; leaveFrom: string; leaveTo: string }
} {
  warnPtShape('SkTooltip', pt)
  const preset = useSkSkin().tooltip
  const position = state.position ?? 'top'
  return {
    root: {
      class: skTwMerge(preset.root, pt?.root?.class),
      style: pt?.root?.style,
    },
    panel: {
      class: skTwMerge(preset.panel, pt?.panel?.class),
      style: pt?.panel?.style,
    },
    arrow: {
      class: skTwMerge([preset.arrow.base, preset.arrow[position]].filter(Boolean).join(' '), pt?.arrow?.class),
      style: pt?.arrow?.style,
    },
    message: {
      class: skTwMerge(preset.message, pt?.message?.class),
      style: pt?.message?.style,
    },
    transition: preset.transition[position],
  }
}

/**
 * Кнопка: композиция пресета (база + геометрия + схема severity)
 * + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt).
 * Перекраска заливной кнопки: её фон — градиент (accent-gradient), поэтому
 * pt-строке достаточно собственного bg-* — градиент перебьётся как
 * конфликтующий класс, цвет текста и остальные классы пресета останутся,
 * пока pt не задаёт свои.
 */
export function resolveButtonPt(
  severity: SkSeverity,
  variant: SkVariant,
  pt?: SkButtonPt,
): {
  root: { class: string; style?: Record<string, string> }
  icon: { class?: string; style?: Record<string, string> }
} {
  warnPtShape('SkButton', pt)
  const skin = useSkSkin().button
  const scheme = (skin.severities as Record<SkSeverity, SkSeverityScheme>)[severity]
  const colors =
    variant === 'text'
      ? [scheme.text.text, scheme.text.hoverBg]
      : [
          scheme.filled.bg,
          scheme.filled.text,
          scheme.filled.border,
          scheme.filled.hoverShadow,
          scheme.filled.hoverBorder,
          scheme.filled.hoverBg,
        ]
  return {
    root: {
      class: skTwMerge([skin.base, skin.geometry[variant], ...colors].filter(Boolean).join(' '), pt?.root?.class),
      style: pt?.root?.style,
    },
    icon: {
      class: skTwMerge('', pt?.icon?.class),
      style: pt?.icon?.style,
    },
  }
}

/* ─────────────── SkLabel ─────────────── */

export interface SkLabelPt {
  /** Сама метка &lt;label&gt; */
  root?: SkPtSection
}
/**
 * Метка: композиция пресета + pt-секция root — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt). Состояния
 * нет — классы собираются одинаково при каждом вызове.
 */
export function resolveLabelPt(pt?: SkLabelPt): {
  root: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkLabel', pt)
  const preset = useSkSkin().label
  return {
    root: {
      class: skTwMerge(preset.root, pt?.root?.class),
      style: pt?.root?.style,
    },
  }
}

/* ─────────────── SkColorPicker ─────────────── */

export interface SkColorPickerPt {
  /** Внешний корень: держит позицию подписи и растяжение */
  root?: SkPtSection
  /** Строка: свотч + значение (обычный режим без непустого swatches) */
  wrapper?: SkPtSection
  /** Нативный input[type=color] (свотч в обычном режиме) */
  swatch?: SkPtSection
  /** Текст hex-значения справа (обычный режим без непустого swatches) */
  value?: SkPtSection
  /** Панель поповера палитры (режим swatches; передаётся в pt.panel внутреннего SkPopover — ширина и отступы панели) */
  panel?: SkPtSection
  /** Кнопка-кубик текущего цвета, открывающая палитру (режим swatches) */
  trigger?: SkPtSection
  /** Сетка свотчей внутри панели палитры (режим swatches) */
  swatches?: SkPtSection
  /** Кнопка одного свотча в палитре (режим swatches) */
  option?: SkPtSection
  /** Выбранный свотч поверх option: кольцо-обводка (режим swatches) */
  optionActive?: SkPtSection
  /** Подвал панели палитры с кнопками «Отмена» и «Сохранить» (режим swatches) */
  footer?: SkPtSection
  /** Подпись поля */
  label?: SkPtSection
}
/**
 * Поле выбора цвета: композиция пресета + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt).
 * Секции режима swatches (panel, trigger, swatches, footer) собираются всегда, но рисуются только в режиме палитры; кнопку свотча собирает resolveColorPickerOptionPt.
 */
export function resolveColorPickerPt(
  state: { labelPosition?: SkLabelPosition; stretch?: boolean } = {},
  pt?: SkColorPickerPt,
): {
  root: { class: string; style?: Record<string, string> }
  wrapper: { class: string; style?: Record<string, string> }
  swatch: { class: string; style?: Record<string, string> }
  value: { class: string; style?: Record<string, string> }
  panel: { class: string; style?: Record<string, string> }
  trigger: { class: string; style?: Record<string, string> }
  swatches: { class: string; style?: Record<string, string> }
  footer: { class: string; style?: Record<string, string> }
  label: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkColorPicker', pt)
  const preset = useSkSkin().colorPicker
  const position = state.labelPosition ?? 'right'
  return {
    root: {
      class: skTwMerge([preset.root, preset.positions[position], state.stretch ? preset.stretchRoot : ''].filter(Boolean).join(' '), pt?.root?.class),
      style: pt?.root?.style,
    },
    wrapper: {
      class: skTwMerge(preset.wrapper, pt?.wrapper?.class),
      style: pt?.wrapper?.style,
    },
    swatch: {
      class: skTwMerge(preset.swatch, pt?.swatch?.class),
      style: pt?.swatch?.style,
    },
    value: {
      class: skTwMerge(preset.value, pt?.value?.class),
      style: pt?.value?.style,
    },
    panel: {
      class: skTwMerge(preset.panel, pt?.panel?.class),
      style: pt?.panel?.style,
    },
    trigger: {
      class: skTwMerge(preset.trigger, pt?.trigger?.class),
      style: pt?.trigger?.style,
    },
    swatches: {
      class: skTwMerge(preset.swatches, pt?.swatches?.class),
      style: pt?.swatches?.style,
    },
    footer: {
      class: skTwMerge(preset.footer, pt?.footer?.class),
      style: pt?.footer?.style,
    },
    label: {
      class: skTwMerge(preset.label, pt?.label?.class),
      style: pt?.label?.style,
    },
  }
}

/**
 * Один свотч палитры (режим swatches): строка option + при selected строка optionActive,
 * сверху секции pt.option и pt.optionActive; конфликты классов разрешает skTwMerge в пользу pt.
 */
export function resolveColorPickerOptionPt(
  state: { selected?: boolean } = {},
  pt?: SkColorPickerPt,
): { class: string; style?: Record<string, string> } {
  const preset = useSkSkin().colorPicker
  return {
    class: skTwMerge(
      [preset.option, state.selected ? preset.optionActive : ''].filter(Boolean).join(' '),
      pt?.option?.class,
      state.selected ? pt?.optionActive?.class : undefined,
    ),
    style: state.selected ? { ...pt?.option?.style, ...pt?.optionActive?.style } : pt?.option?.style,
  }
}

/* ─────────────── SkDatePicker ─────────────── */

export interface SkDatePickerPt {
  /** Внешний корень: держит позицию подписи и растяжение */
  root?: SkPtSection
  /** Обёртка ширины: полная по умолчанию, с боковой подписью — естественная */
  wrapper?: SkPtSection
  /** Рамка поля вокруг input */
  field?: SkPtSection
  /** Само поле input */
  input?: SkPtSection
  /** Панель календаря */
  panel?: SkPtSection
  /** Кнопки листания месяца и года */
  navButton?: SkPtSection
  /** Заголовок «месяц и год» в шапке панели */
  monthLabel?: SkPtSection
  /** Имена дней недели в шапке сетки */
  weekDay?: SkPtSection
  /** Клетка дня — состояния собирает resolveDatePickerDay */
  day?: SkPtSection
  /** Подпись поля */
  label?: SkPtSection
}
/**
 * Календарь: композиция пресета (корень с подписью + обёртка ширины + поле +
 * активное состояние) + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt). Панель и дни собирают
 * resolveDatePickerDay отдельно.
 */
export function resolveDatePickerPt(
  state: { disabled?: boolean; labelPosition?: SkLabelPosition; stretch?: boolean; hasLabel?: boolean },
  pt?: SkDatePickerPt,
): {
  root: { class: string; style?: Record<string, string> }
  wrapper: { class: string; style?: Record<string, string> }
  field: { class: string; style?: Record<string, string> }
  input: { class: string; style?: Record<string, string> }
  panel: { class: string; style?: Record<string, string> }
  navButton: { class: string; style?: Record<string, string> }
  monthLabel: { class: string; style?: Record<string, string> }
  weekDay: { class: string; style?: Record<string, string> }
  label: { class: string; style?: Record<string, string> }
  transition: { enterActive: string; enterFrom: string; enterTo: string; leaveActive: string; leaveFrom: string; leaveTo: string }
} {
  warnPtShape('SkDatePicker', pt)
  const preset = useSkSkin().datePicker
  const position = state.labelPosition ?? 'right'
  const inColumn = position === 'top' || position === 'bottom'
  // Полная ширина — поведение по умолчанию; боковая подпись сжимает поле
  // до естественной, stretch возвращает полную ширину (в строке — flex-1)
  const wide = !state.hasLabel || inColumn
  return {
    root: {
      class: skTwMerge([preset.root, preset.positions[position], wide || state.stretch ? preset.stretchRoot : ''].filter(Boolean).join(' '), pt?.root?.class),
      style: pt?.root?.style,
    },
    wrapper: {
      class: skTwMerge([
          preset.wrapper.base,
          wide ? preset.wrapper.stretchCol : state.stretch ? preset.wrapper.stretchRow : '',
        ].filter(Boolean).join(' '), pt?.wrapper?.class),
      style: pt?.wrapper?.style,
    },
    field: {
      class: skTwMerge([preset.field.base, state.disabled ? preset.field.disabled : preset.field.normal].filter(Boolean).join(' '), pt?.field?.class),
      style: pt?.field?.style,
    },
    input: {
      class: skTwMerge(preset.input, pt?.input?.class),
      style: pt?.input?.style,
    },
    panel: {
      class: skTwMerge(preset.panel, pt?.panel?.class),
      style: pt?.panel?.style,
    },
    navButton: {
      class: skTwMerge(preset.navButton, pt?.navButton?.class),
      style: pt?.navButton?.style,
    },
    monthLabel: {
      class: skTwMerge(preset.monthLabel, pt?.monthLabel?.class),
      style: pt?.monthLabel?.style,
    },
    weekDay: {
      class: skTwMerge(preset.weekDay, pt?.weekDay?.class),
      style: pt?.weekDay?.style,
    },
    label: {
      class: skTwMerge(preset.label, pt?.label?.class),
      style: pt?.label?.style,
    },
    transition: preset.transition,
  }
}

/**
 * День календаря: база + одно из состояний (selected сильнее today, оба
 * сильнее muted) + pt-секция day — секция дополняет строку (конфликты классов решает skTwMerge в пользу pt).
 */
export function resolveDatePickerDay(
  state: { selected?: boolean; today?: boolean; muted?: boolean },
  pt?: SkDatePickerPt,
): { class: string; style?: Record<string, string> } {
  const preset = useSkSkin().datePicker.day
  const tone = state.selected ? preset.selected : state.today ? preset.today : state.muted ? preset.muted : preset.idle
  return {
    class: skTwMerge([preset.base, tone].filter(Boolean).join(' '), pt?.day?.class),
    style: pt?.day?.style,
  }
}

/* ─────────────── SkTimePicker ─────────────── */

export interface SkTimePickerPt {
  /** Внешний корень: держит позицию подписи и растяжение */
  root?: SkPtSection
  /** Обёртка ширины: полная по умолчанию, с боковой подписью — естественная */
  wrapper?: SkPtSection
  /** Рамка поля вокруг input */
  field?: SkPtSection
  /** Само поле input */
  input?: SkPtSection
  /** Панель колёс */
  panel?: SkPtSection
  /** Колонка колеса (часы и минуты) */
  wheel?: SkPtSection
  /** Центральная полоса выделения */
  band?: SkPtSection
  /** Разделитель «:» между колёсами */
  separator?: SkPtSection
  /** Строка значения — состояния собирает resolveTimePickerRow */
  row?: SkPtSection
  /** Подпись поля */
  label?: SkPtSection
}
/**
 * Время: композиция пресета (корень с подписью + обёртка ширины + поле +
 * активное состояние) + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt). Строки колёс собирает
 * resolveTimePickerRow отдельно.
 */
export function resolveTimePickerPt(
  state: { disabled?: boolean; labelPosition?: SkLabelPosition; stretch?: boolean; hasLabel?: boolean },
  pt?: SkTimePickerPt,
): {
  root: { class: string; style?: Record<string, string> }
  wrapper: { class: string; style?: Record<string, string> }
  field: { class: string; style?: Record<string, string> }
  input: { class: string; style?: Record<string, string> }
  panel: { class: string; style?: Record<string, string> }
  wheel: { class: string; style?: Record<string, string> }
  band: { class: string; style?: Record<string, string> }
  separator: { class: string; style?: Record<string, string> }
  label: { class: string; style?: Record<string, string> }
  transition: { enterActive: string; enterFrom: string; enterTo: string; leaveActive: string; leaveFrom: string; leaveTo: string }
} {
  warnPtShape('SkTimePicker', pt)
  const preset = useSkSkin().timePicker
  const position = state.labelPosition ?? 'right'
  const inColumn = position === 'top' || position === 'bottom'
  // Полная ширина — поведение по умолчанию; боковая подпись сжимает поле
  // до естественной, stretch возвращает полную ширину (в строке — flex-1)
  const wide = !state.hasLabel || inColumn
  return {
    root: {
      class: skTwMerge([preset.root, preset.positions[position], wide || state.stretch ? preset.stretchRoot : ''].filter(Boolean).join(' '), pt?.root?.class),
      style: pt?.root?.style,
    },
    wrapper: {
      class: skTwMerge([
          preset.wrapper.base,
          wide ? preset.wrapper.stretchCol : state.stretch ? preset.wrapper.stretchRow : '',
        ].filter(Boolean).join(' '), pt?.wrapper?.class),
      style: pt?.wrapper?.style,
    },
    field: {
      class: skTwMerge([preset.field.base, state.disabled ? preset.field.disabled : preset.field.normal].filter(Boolean).join(' '), pt?.field?.class),
      style: pt?.field?.style,
    },
    input: {
      class: skTwMerge(preset.input, pt?.input?.class),
      style: pt?.input?.style,
    },
    panel: {
      class: skTwMerge(preset.panel, pt?.panel?.class),
      style: pt?.panel?.style,
    },
    wheel: {
      class: skTwMerge(preset.wheel, pt?.wheel?.class),
      style: pt?.wheel?.style,
    },
    band: {
      class: skTwMerge(preset.band, pt?.band?.class),
      style: pt?.band?.style,
    },
    separator: {
      class: skTwMerge(preset.separator, pt?.separator?.class),
      style: pt?.separator?.style,
    },
    label: {
      class: skTwMerge(preset.label, pt?.label?.class),
      style: pt?.label?.style,
    },
    transition: preset.transition,
  }
}

/**
 * Строка колеса: база + активный или обычный тон + pt-секция row —
 * секция дополняет строку, конфликты классов решает skTwMerge в пользу pt.
 */
export function resolveTimePickerRow(
  state: { active?: boolean },
  pt?: SkTimePickerPt,
): { class: string; style?: Record<string, string> } {
  const preset = useSkSkin().timePicker.row
  return {
    class: skTwMerge([preset.base, state.active ? preset.active : preset.idle].filter(Boolean).join(' '), pt?.row?.class),
    style: pt?.row?.style,
  }
}

/* ─────────────── SkWorkCalendar ─────────────── */

export interface SkWorkCalendarPt {
  /** Корень календаря */
  root?: SkPtSection
  /** Заголовок над календарём */
  title?: SkPtSection
  /** Кнопки листания месяца */
  navButton?: SkPtSection
  /** Заголовок «месяц и год» */
  label?: SkPtSection
  /** Имена дней недели в шапке сетки */
  weekDay?: SkPtSection
  /** Клетка дня — состояния собирает resolveWorkCalendarDay */
  day?: SkPtSection
  /** Точка рабочего дня под числом */
  dot?: SkPtSection
}
/**
 * Рабочий календарь: композиция пресета + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt).
 * Клетки дня собирает resolveWorkCalendarDay отдельно.
 */
export function resolveWorkCalendarPt(
  pt?: SkWorkCalendarPt,
): {
  root: { class: string; style?: Record<string, string> }
  title: { class: string; style?: Record<string, string> }
  navButton: { class: string; style?: Record<string, string> }
  label: { class: string; style?: Record<string, string> }
  weekDay: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkWorkCalendar', pt)
  const preset = useSkSkin().workCalendar
  return {
    root: {
      class: skTwMerge(preset.root, pt?.root?.class),
      style: pt?.root?.style,
    },
    title: {
      class: skTwMerge(preset.title, pt?.title?.class),
      style: pt?.title?.style,
    },
    navButton: {
      class: skTwMerge(preset.navButton, pt?.navButton?.class),
      style: pt?.navButton?.style,
    },
    label: {
      class: skTwMerge(preset.label, pt?.label?.class),
      style: pt?.label?.style,
    },
    weekDay: {
      class: skTwMerge(preset.weekDay, pt?.weekDay?.class),
      style: pt?.weekDay?.style,
    },
  }
}

/**
 * День рабочего календаря: база + одно из состояний (selected сильнее
 * today, оба сильнее muted) + pt-секция day — секция дополняет строку (конфликты классов решает skTwMerge в пользу pt).
 * Точка рабочего дня возвращается рядом: на выбранном дне она тёмная,
 * чтобы читалась на серебряной подложке.
 */
export function resolveWorkCalendarDay(
  state: { selected?: boolean; today?: boolean; muted?: boolean; working?: boolean },
  pt?: SkWorkCalendarPt,
): { class: string; style?: Record<string, string>; dot: { class: string; style?: Record<string, string> } } {
  const preset = useSkSkin().workCalendar.day
  const dotPreset = useSkSkin().workCalendar.dot
  const tone = state.selected ? preset.selected : state.today ? preset.today : state.muted ? preset.muted : preset.idle
  return {
    class: skTwMerge([preset.base, tone].filter(Boolean).join(' '), pt?.day?.class),
    style: pt?.day?.style,
    dot: {
      class: skTwMerge([dotPreset.base, state.selected ? dotPreset.onSelected : ''].filter(Boolean).join(' '), pt?.dot?.class),
      style: pt?.dot?.style,
    },
  }
}

/* ─────────────── SkNavbar / SkSideNav / SkBreadcrumbs ─────────────── */

/** Пункт меню SkNavbar и SkSideNav */
export interface SkNavItem {
  /** Текст пункта */
  label: string
  /** Идентификатор для v-model; по умолчанию — to, без to — label */
  value?: string
  /** Адрес NuxtLink; без to пункт рендерится кнопкой и эмитит select */
  to?: string
  /** Имя иконки из реестра SkIcon */
  icon?: string
  /** Пункт недоступен (клик и фокус отключены) */
  disabled?: boolean
}

/** Значение пункта по умолчанию: value, затем to, затем label. Тот же порядок у шагов SkSteps (там нет to) */
export function skNavItemValue(item: Pick<SkNavItem, 'value' | 'to' | 'label'>): string {
  return item.value ?? item.to ?? item.label
}

/** Группа пунктов SkSideNav */
export interface SkSideNavGroup {
  /** Заголовок группы; без него группа рисуется списком без заголовка */
  title?: string
  /** Пункты группы */
  items: SkNavItem[]
}

/** Пункт хлебных крошек; последний — текущая страница, to у него игнорируется */
export interface SkBreadcrumbItem {
  /** Текст пункта */
  label: string
  /** Адрес NuxtLink */
  to?: string
}

export interface SkNavbarPt {
  /** Корень <nav> */
  root?: SkPtSection
  /** Левая зона (слот start: бренд, логотип) */
  start?: SkPtSection
  /** Список пунктов <ul> */
  list?: SkPtSection
  /** Пункт меню (ссылка или кнопка) */
  item?: SkPtSection
  /** Активный пункт (поверх item) */
  itemActive?: SkPtSection
  /** Иконка внутри пункта */
  itemIcon?: SkPtSection
  /** Правая зона (слот end: действия) */
  end?: SkPtSection
}

export interface SkSideNavPt {
  /** Корень <nav> */
  root?: SkPtSection
  /** Группа пунктов */
  group?: SkPtSection
  /** Заголовок группы */
  groupTitle?: SkPtSection
  /** Список пунктов группы <ul> */
  list?: SkPtSection
  /** Пункт меню (ссылка или кнопка) */
  item?: SkPtSection
  /** Активный пункт (поверх item) */
  itemActive?: SkPtSection
  /** Иконка внутри пункта */
  itemIcon?: SkPtSection
}

export interface SkBreadcrumbsPt {
  /** Корень <nav> */
  root?: SkPtSection
  /** Список <ol> */
  list?: SkPtSection
  /** Пункт (ссылка или span) */
  item?: SkPtSection
  /** Кликабельная ссылка-предок (поверх item) */
  itemLink?: SkPtSection
  /** Последний пункт — текущая страница (поверх item) */
  current?: SkPtSection
  /** Разделитель между пунктами */
  separator?: SkPtSection
  /** Кнопка «…» свёрнутой середины */
  overflow?: SkPtSection
}
/**
 * Навбар: композиция пресета (корень + зоны + пункт + активный + иконка)
 * + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt). Динамических состояний нет — активность
 * держит SkNavbar (modelValue), itemActive применяется в шаблоне по условию.
 */
export function resolveNavbarPt(pt?: SkNavbarPt): {
  root: { class: string; style?: Record<string, string> }
  start: { class: string; style?: Record<string, string> }
  list: { class: string; style?: Record<string, string> }
  item: { class: string; style?: Record<string, string> }
  itemActive: { class: string; style?: Record<string, string> }
  itemIcon: { class: string; style?: Record<string, string> }
  end: { class: string; style?: Record<string, string> }
  disabled: { class: string }
} {
  warnPtShape('SkNavbar', pt)
  const preset = useSkSkin().navbar
  return {
    root: { class: skTwMerge(preset.root, pt?.root?.class), style: pt?.root?.style },
    start: { class: skTwMerge(preset.start, pt?.start?.class), style: pt?.start?.style },
    list: { class: skTwMerge(preset.list, pt?.list?.class), style: pt?.list?.style },
    item: { class: skTwMerge(preset.item, pt?.item?.class), style: pt?.item?.style },
    itemActive: { class: skTwMerge(preset.itemActive, pt?.itemActive?.class), style: pt?.itemActive?.style },
    itemIcon: { class: skTwMerge(preset.itemIcon, pt?.itemIcon?.class), style: pt?.itemIcon?.style },
    end: { class: skTwMerge(preset.end, pt?.end?.class), style: pt?.end?.style },
    disabled: { class: preset.disabled },
  }
}

/**
 * Боковое меню: композиция пресета (корень + группа + заголовок + пункт +
 * активный + иконка) + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt). Динамических состояний
 * нет — активность держит SkSideNav (modelValue).
 */
export function resolveSideNavPt(pt?: SkSideNavPt): {
  root: { class: string; style?: Record<string, string> }
  group: { class: string; style?: Record<string, string> }
  groupTitle: { class: string; style?: Record<string, string> }
  list: { class: string; style?: Record<string, string> }
  item: { class: string; style?: Record<string, string> }
  itemActive: { class: string; style?: Record<string, string> }
  itemIcon: { class: string; style?: Record<string, string> }
  disabled: { class: string }
} {
  warnPtShape('SkSideNav', pt)
  const preset = useSkSkin().sideNav
  return {
    root: { class: skTwMerge(preset.root, pt?.root?.class), style: pt?.root?.style },
    group: { class: skTwMerge(preset.group, pt?.group?.class), style: pt?.group?.style },
    groupTitle: { class: skTwMerge(preset.groupTitle, pt?.groupTitle?.class), style: pt?.groupTitle?.style },
    list: { class: skTwMerge(preset.list, pt?.list?.class), style: pt?.list?.style },
    item: { class: skTwMerge(preset.item, pt?.item?.class), style: pt?.item?.style },
    itemActive: { class: skTwMerge(preset.itemActive, pt?.itemActive?.class), style: pt?.itemActive?.style },
    itemIcon: { class: skTwMerge(preset.itemIcon, pt?.itemIcon?.class), style: pt?.itemIcon?.style },
    disabled: { class: preset.disabled },
  }
}

/**
 * Крошки: композиция пресета (корень + список + пункт + ссылка + текущий +
 * разделитель + «…») + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt). Динамических состояний
 * нет — «кто последний» знает SkBreadcrumbs, itemLink/current применяются
 * в шаблоне по условию.
 */
export function resolveBreadcrumbsPt(pt?: SkBreadcrumbsPt): {
  root: { class: string; style?: Record<string, string> }
  list: { class: string; style?: Record<string, string> }
  item: { class: string; style?: Record<string, string> }
  itemLink: { class: string; style?: Record<string, string> }
  current: { class: string; style?: Record<string, string> }
  separator: { class: string; style?: Record<string, string> }
  overflow: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkBreadcrumbs', pt)
  const preset = useSkSkin().breadcrumbs
  return {
    root: { class: skTwMerge(preset.root, pt?.root?.class), style: pt?.root?.style },
    list: { class: skTwMerge(preset.list, pt?.list?.class), style: pt?.list?.style },
    item: { class: skTwMerge(preset.item, pt?.item?.class), style: pt?.item?.style },
    itemLink: { class: skTwMerge(preset.itemLink, pt?.itemLink?.class), style: pt?.itemLink?.style },
    current: { class: skTwMerge(preset.current, pt?.current?.class), style: pt?.current?.style },
    separator: { class: skTwMerge(preset.separator, pt?.separator?.class), style: pt?.separator?.style },
    overflow: { class: skTwMerge(preset.overflow, pt?.overflow?.class), style: pt?.overflow?.style },
  }
}

/* ─────────────── SkSteps ─────────────── */

/** Шаг SkSteps */
export interface SkStep {
  /** Текст шага */
  label: string
  /** Вторая строка под текстом шага */
  description?: string
  /** Идентификатор для v-model; по умолчанию — label */
  value?: string
  /** Шаг недоступен (клик и фокус отключены) */
  disabled?: boolean
}

export interface SkStepsPt {
  /** Корень <ol> */
  root?: SkPtSection
  /** Кнопка шага */
  item?: SkPtSection
  /** Текущий шаг (поверх item) */
  itemActive?: SkPtSection
  /** Маркер шага — круг с номером или галочкой */
  marker?: SkPtSection
  /** Маркер текущего шага (поверх marker) */
  markerActive?: SkPtSection
  /** Маркер завершённого шага (поверх marker) */
  markerCompleted?: SkPtSection
  /** Текст шага */
  label?: SkPtSection
  /** Вторая строка под текстом шага */
  description?: SkPtSection
  /** Линия-разделитель между шагами */
  connector?: SkPtSection
}
/**
 * Шаги: композиция пресета (корень + шаг + маркер + его состояния + тексты +
 * линия) + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt). Состояния — не данные шага: их считает
 * SkSteps, секции itemActive/markerActive/markerCompleted применяются
 * в шаблоне по условию.
 */
export function resolveStepsPt(pt?: SkStepsPt): {
  root: { class: string; style?: Record<string, string> }
  item: { class: string; style?: Record<string, string> }
  itemActive: { class: string; style?: Record<string, string> }
  marker: { class: string; style?: Record<string, string> }
  markerActive: { class: string; style?: Record<string, string> }
  markerCompleted: { class: string; style?: Record<string, string> }
  label: { class: string; style?: Record<string, string> }
  description: { class: string; style?: Record<string, string> }
  connector: { class: string; style?: Record<string, string> }
  disabled: { class: string }
} {
  warnPtShape('SkSteps', pt)
  const preset = useSkSkin().steps
  return {
    root: { class: skTwMerge(preset.root, pt?.root?.class), style: pt?.root?.style },
    item: { class: skTwMerge(preset.item, pt?.item?.class), style: pt?.item?.style },
    itemActive: { class: skTwMerge(preset.itemActive, pt?.itemActive?.class), style: pt?.itemActive?.style },
    marker: { class: skTwMerge(preset.marker, pt?.marker?.class), style: pt?.marker?.style },
    markerActive: { class: skTwMerge(preset.markerActive, pt?.markerActive?.class), style: pt?.markerActive?.style },
    markerCompleted: { class: skTwMerge(preset.markerCompleted, pt?.markerCompleted?.class), style: pt?.markerCompleted?.style },
    label: { class: skTwMerge(preset.label, pt?.label?.class), style: pt?.label?.style },
    description: { class: skTwMerge(preset.description, pt?.description?.class), style: pt?.description?.style },
    connector: { class: skTwMerge(preset.connector, pt?.connector?.class), style: pt?.connector?.style },
    disabled: { class: preset.disabled },
  }
}

/* ─────────────── SkDropdownMenu ─────────────── */

/** Пункт меню SkDropdownMenu */
export interface SkDropdownMenuItem {
  /** Текст пункта; у разделителя не нужен */
  label?: string
  /** Имя иконки из реестра SkIcon */
  icon?: string
  /** Идентификатор пункта в событии select; по умолчанию label */
  value?: string
  /** Пункт недоступен: не отвечает и пропускается при обходе стрелками */
  disabled?: boolean
  /** Разрушительное действие — пункт красным (error) */
  danger?: boolean
  /** Разделитель вместо пункта: горизонтальная линия */
  separator?: boolean
}

export interface SkDropdownMenuPt {
  /** Обёртка триггера */
  root?: SkPtSection
  /** Встроенная икон-кнопка триггера; при своём триггере (слот) не применяется */
  trigger?: SkPtSection
  /** Панель меню (телепортируется в body) */
  panel?: SkPtSection
  /** Пункт меню; состояния danger/disabled собирает resolveDropdownMenuItem */
  item?: SkPtSection
  /** Иконка пункта */
  itemIcon?: SkPtSection
  /** Текст пункта */
  itemLabel?: SkPtSection
  /** Линия-разделитель между пунктами */
  separator?: SkPtSection
}
/**
 * Пункт меню: база + тон (danger красит текстом error) + pt-секция item —
 * секция дополняет строку, конфликты классов решает skTwMerge в пользу
 * pt; disabled приглушает поверх всего.
 */
export function resolveDropdownMenuItem(
  state: { danger?: boolean; disabled?: boolean },
  pt?: SkDropdownMenuPt,
): { class: string; style?: Record<string, string> } {
  const preset = useSkSkin().dropdownMenu.item
  const tone = state.danger ? preset.danger : preset.idle
  return {
    class: skTwMerge([preset.base, tone, state.disabled ? useSkSkin().dropdownMenu.disabled : ''].filter(Boolean).join(' '), pt?.item?.class),
    style: pt?.item?.style,
  }
}

/**
 * DropdownMenu: композиция пресета (обёртка + встроенный триггер + панель +
 * иконка и текст пункта + разделитель) + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt).
 * Пункт собирает resolveDropdownMenuItem.
 */
export function resolveDropdownMenuPt(pt?: SkDropdownMenuPt): {
  root: { class: string; style?: Record<string, string> }
  trigger: { class: string; style?: Record<string, string> }
  panel: { class: string; style?: Record<string, string> }
  itemIcon: { class: string; style?: Record<string, string> }
  itemLabel: { class: string; style?: Record<string, string> }
  separator: { class: string; style?: Record<string, string> }
  transition: { enterActive: string; enterFrom: string; enterTo: string; leaveActive: string; leaveFrom: string; leaveTo: string }
} {
  warnPtShape('SkDropdownMenu', pt)
  const preset = useSkSkin().dropdownMenu
  return {
    root: { class: skTwMerge(preset.root, pt?.root?.class), style: pt?.root?.style },
    trigger: { class: skTwMerge(preset.trigger, pt?.trigger?.class), style: pt?.trigger?.style },
    panel: { class: skTwMerge(preset.panel, pt?.panel?.class), style: pt?.panel?.style },
    itemIcon: { class: skTwMerge(preset.itemIcon, pt?.itemIcon?.class), style: pt?.itemIcon?.style },
    itemLabel: { class: skTwMerge(preset.itemLabel, pt?.itemLabel?.class), style: pt?.itemLabel?.style },
    separator: { class: skTwMerge(preset.separator, pt?.separator?.class), style: pt?.separator?.style },
    transition: preset.transition,
  }
}

/* ─────────────── SkAnchor ─────────────── */

/** Пункт оглавления SkAnchor */
export interface SkAnchorItem {
  /** id целевого элемента на странице (без #) */
  id: string
  /** Текст пункта */
  label: string
  /** Имя иконки из реестра SkIcon */
  icon?: string
}

export interface SkAnchorPt {
  /** Корень <nav> */
  root?: SkPtSection
  /** Список пунктов <ul> */
  list?: SkPtSection
  /** Пункт оглавления (ссылка) */
  item?: SkPtSection
  /** Активный пункт (поверх item) */
  itemActive?: SkPtSection
  /** Иконка внутри пункта */
  itemIcon?: SkPtSection
}
/**
 * Оглавление: композиция пресета (корень + список + пункт + активный +
 * иконка) + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt). Динамических состояний нет —
 * активность держит SkAnchor (scroll-spy и клик), itemActive применяется
 * в шаблоне по условию.
 */
export function resolveAnchorPt(pt?: SkAnchorPt): {
  root: { class: string; style?: Record<string, string> }
  list: { class: string; style?: Record<string, string> }
  item: { class: string; style?: Record<string, string> }
  itemActive: { class: string; style?: Record<string, string> }
  itemIcon: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkAnchor', pt)
  const preset = useSkSkin().anchor
  return {
    root: { class: skTwMerge(preset.root, pt?.root?.class), style: pt?.root?.style },
    list: { class: skTwMerge(preset.list, pt?.list?.class), style: pt?.list?.style },
    item: { class: skTwMerge(preset.item, pt?.item?.class), style: pt?.item?.style },
    itemActive: { class: skTwMerge(preset.itemActive, pt?.itemActive?.class), style: pt?.itemActive?.style },
    itemIcon: { class: skTwMerge(preset.itemIcon, pt?.itemIcon?.class), style: pt?.itemIcon?.style },
  }
}

/* ─────────────── SkBottomNav ─────────────── */

export interface SkBottomNavPt {
  /** Корень <nav> — сама полоса */
  root?: SkPtSection
  /** Сетка пунктов <ul> */
  list?: SkPtSection
  /** Пункт полосы (ссылка или кнопка): иконка над подписью */
  item?: SkPtSection
  /** Активный пункт (поверх item) */
  itemActive?: SkPtSection
  /** Иконка внутри пункта */
  itemIcon?: SkPtSection
}
/**
 * Нижняя полоса: композиция пресета (корень + сетка + пункт + активный +
 * иконка) + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt). Динамических состояний нет —
 * активность держит SkBottomNav (modelValue), itemActive применяется
 * в шаблоне по условию.
 */
export function resolveBottomNavPt(pt?: SkBottomNavPt): {
  root: { class: string; style?: Record<string, string> }
  list: { class: string; style?: Record<string, string> }
  item: { class: string; style?: Record<string, string> }
  itemActive: { class: string; style?: Record<string, string> }
  itemIcon: { class: string; style?: Record<string, string> }
  disabled: { class: string }
} {
  warnPtShape('SkBottomNav', pt)
  const preset = useSkSkin().bottomNav
  return {
    root: { class: skTwMerge(preset.root, pt?.root?.class), style: pt?.root?.style },
    list: { class: skTwMerge(preset.list, pt?.list?.class), style: pt?.list?.style },
    item: { class: skTwMerge(preset.item, pt?.item?.class), style: pt?.item?.style },
    itemActive: { class: skTwMerge(preset.itemActive, pt?.itemActive?.class), style: pt?.itemActive?.style },
    itemIcon: { class: skTwMerge(preset.itemIcon, pt?.itemIcon?.class), style: pt?.itemIcon?.style },
    disabled: { class: preset.disabled },
  }
}

/* ─────────────── SkAnchorPanel ─────────────── */

export interface SkAnchorPanelPt {
  /** Корень: строка «оглавление слева, блок справа» */
  root?: SkPtSection
  /** Колонка оглавления — обёртка над встроенным SkAnchor */
  anchor?: SkPtSection
  /** Прокручиваемый блок с содержимым (слот SkAnchorPanel) */
  viewport?: SkPtSection
}
/**
 * Панель с оглавлением: композиция пресета (корень + колонка оглавления +
 * прокручиваемый блок) + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt). Прокрутку, подсветку
 * и клик держит встроенный SkAnchor.
 */
export function resolveAnchorPanelPt(pt?: SkAnchorPanelPt): {
  root: { class: string; style?: Record<string, string> }
  anchor: { class: string; style?: Record<string, string> }
  viewport: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkAnchorPanel', pt)
  const preset = useSkSkin().anchorPanel
  return {
    root: { class: skTwMerge(preset.root, pt?.root?.class), style: pt?.root?.style },
    anchor: { class: skTwMerge(preset.anchor, pt?.anchor?.class), style: pt?.anchor?.style },
    viewport: { class: skTwMerge(preset.viewport, pt?.viewport?.class), style: pt?.viewport?.style },
  }
}

/* ─────────────── SkPager ─────────────── */

/** Цель пейджера: предыдущая или следующая запись последовательности */
export interface SkPagerItem {
  /** Заголовок цели */
  label: string
  /** Подпись назначения над заголовком; по умолчанию «Назад» у prev и «Вперёд» у next */
  hint?: string
  /** Идентификатор для select; по умолчанию — to, без to — label */
  value?: string
  /** Адрес NuxtLink; без to — кнопка с событием select */
  to?: string
  /** Цель недоступна (клик и фокус отключены) */
  disabled?: boolean
}

export interface SkPagerPt {
  /** Корень <nav> — ряд «назад … вперёд» */
  root?: SkPtSection
  /** Левая карточка — цель назад */
  prev?: SkPtSection
  /** Правая карточка — цель вперёд */
  next?: SkPtSection
  /** Подпись назначения рядом с шевроном */
  hint?: SkPtSection
  /** Заголовок цели под подписью */
  label?: SkPtSection
  /** Шеврон-стрелка */
  arrow?: SkPtSection
}
/**
 * Пейджер: композиция пресета (корень + карточки + подписи + шеврон)
 * + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt). Динамических состояний нет — активного
 * пункта у пейджера нет, disabled применяется в шаблоне из пресета.
 */
export function resolvePagerPt(pt?: SkPagerPt): {
  root: { class: string; style?: Record<string, string> }
  prev: { class: string; style?: Record<string, string> }
  next: { class: string; style?: Record<string, string> }
  hint: { class: string; style?: Record<string, string> }
  label: { class: string; style?: Record<string, string> }
  arrow: { class: string; style?: Record<string, string> }
  disabled: { class: string }
} {
  warnPtShape('SkPager', pt)
  const preset = useSkSkin().pager
  return {
    root: { class: skTwMerge(preset.root, pt?.root?.class), style: pt?.root?.style },
    prev: { class: skTwMerge(preset.prev, pt?.prev?.class), style: pt?.prev?.style },
    next: { class: skTwMerge(preset.next, pt?.next?.class), style: pt?.next?.style },
    hint: { class: skTwMerge(preset.hint, pt?.hint?.class), style: pt?.hint?.style },
    label: { class: skTwMerge(preset.label, pt?.label?.class), style: pt?.label?.style },
    arrow: { class: skTwMerge(preset.arrow, pt?.arrow?.class), style: pt?.arrow?.style },
    disabled: { class: preset.disabled },
  }
}

/* ─────────────── SkFieldset ─────────────── */

export interface SkFieldsetPt {
  /** Корень <fieldset> — рамка группы */
  root?: SkPtSection
  /** Заголовок группы — нативный <legend> на верхней рамке */
  legend?: SkPtSection
  /** Пояснение под заголовком */
  description?: SkPtSection
  /** Обёртка содержимого — стек полей */
  content?: SkPtSection
}
/**
 * Группа полей: композиция пресета (рамка + legend + описание + стек)
 * + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt). Состояний нет — disabled нативный.
 */
export function resolveFieldsetPt(pt?: SkFieldsetPt): {
  root: { class: string; style?: Record<string, string> }
  legend: { class: string; style?: Record<string, string> }
  description: { class: string; style?: Record<string, string> }
  content: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkFieldset', pt)
  const preset = useSkSkin().fieldset
  return {
    root: { class: skTwMerge(preset.root, pt?.root?.class), style: pt?.root?.style },
    legend: { class: skTwMerge(preset.legend, pt?.legend?.class), style: pt?.legend?.style },
    description: { class: skTwMerge(preset.description, pt?.description?.class), style: pt?.description?.style },
    content: { class: skTwMerge(preset.content, pt?.content?.class), style: pt?.content?.style },
  }
}

/* ─────────────── SkRating ─────────────── */

export interface SkRatingPt {
  /** Корень — ряд звёзд (radiogroup) */
  root?: SkPtSection
  /** Звезда-кнопка — режим выбора */
  item?: SkPtSection
  /** Выбранная звезда поверх item */
  itemActive?: SkPtSection
  /** Звезда-спан — режим показа (readonly/disabled) */
  static?: SkPtSection
  /** Иконка звезды */
  icon?: SkPtSection
  /** Заливка выбранной звезды поверх icon */
  iconActive?: SkPtSection
}
/**
 * Рейтинг: композиция пресета (ряд + звезда + заливка) + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt). Состояния выбора собирает шаблон (itemActive/iconActive по
 * значению), disabled применяется из пресета.
 */
export function resolveRatingPt(pt?: SkRatingPt): {
  root: { class: string; style?: Record<string, string> }
  item: { class: string; style?: Record<string, string> }
  itemActive: { class: string; style?: Record<string, string> }
  static: { class: string; style?: Record<string, string> }
  icon: { class: string; style?: Record<string, string> }
  iconActive: { class: string; style?: Record<string, string> }
  disabled: { class: string }
} {
  warnPtShape('SkRating', pt)
  const preset = useSkSkin().rating
  return {
    root: { class: skTwMerge(preset.root, pt?.root?.class), style: pt?.root?.style },
    item: { class: skTwMerge(preset.item, pt?.item?.class), style: pt?.item?.style },
    itemActive: { class: skTwMerge(preset.itemActive, pt?.itemActive?.class), style: pt?.itemActive?.style },
    static: { class: skTwMerge(preset.static, pt?.static?.class), style: pt?.static?.style },
    icon: { class: skTwMerge(preset.icon, pt?.icon?.class), style: pt?.icon?.style },
    iconActive: { class: skTwMerge(preset.iconActive, pt?.iconActive?.class), style: pt?.iconActive?.style },
    disabled: { class: preset.disabled },
  }
}

/* ─────────────── SkAccordion ─────────────── */

/** Значение аккордеона: один раздел (single) или список открытых (multiple) */
export type SkAccordionValue = string | string[]

export interface SkAccordionPt {
  /** Корень — список пунктов */
  root?: SkPtSection
  /** Обёртка пункта — карточка с рамкой */
  item?: SkPtSection
  /** Обёртка открытого пункта поверх item */
  itemActive?: SkPtSection
  /** Кнопка заголовка пункта */
  trigger?: SkPtSection
  /** Кнопка открытого пункта поверх trigger */
  triggerActive?: SkPtSection
  /** Шеврон заголовка */
  icon?: SkPtSection
  /** Шеврон открытого пункта поверх icon */
  iconActive?: SkPtSection
  /** Обёртка содержимого — grid-строка с анимацией высоты */
  content?: SkPtSection
  /** Внутренний блок содержимого — обрезка при сворачивании */
  contentInner?: SkPtSection
}
/**
 * Аккордеон: композиция пресета (список + пункт + заголовок + шеврон +
 * содержимое) + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt). Один resolve на оба компонента:
 * корень применяет root, панели — остальные секции по своему состоянию.
 */
export function resolveAccordionPt(pt?: SkAccordionPt): {
  root: { class: string; style?: Record<string, string> }
  item: { class: string; style?: Record<string, string> }
  itemActive: { class: string; style?: Record<string, string> }
  trigger: { class: string; style?: Record<string, string> }
  triggerActive: { class: string; style?: Record<string, string> }
  icon: { class: string; style?: Record<string, string> }
  iconActive: { class: string; style?: Record<string, string> }
  content: { class: string; style?: Record<string, string> }
  contentInner: { class: string; style?: Record<string, string> }
  contentOpen: { class: string }
  contentClosed: { class: string }
  disabled: { class: string }
} {
  warnPtShape('SkAccordion', pt)
  const preset = useSkSkin().accordion
  return {
    root: { class: skTwMerge(preset.root, pt?.root?.class), style: pt?.root?.style },
    item: { class: skTwMerge(preset.item, pt?.item?.class), style: pt?.item?.style },
    itemActive: { class: skTwMerge(preset.itemActive, pt?.itemActive?.class), style: pt?.itemActive?.style },
    trigger: { class: skTwMerge(preset.trigger, pt?.trigger?.class), style: pt?.trigger?.style },
    triggerActive: { class: skTwMerge(preset.triggerActive, pt?.triggerActive?.class), style: pt?.triggerActive?.style },
    icon: { class: skTwMerge(preset.icon, pt?.icon?.class), style: pt?.icon?.style },
    iconActive: { class: skTwMerge(preset.iconActive, pt?.iconActive?.class), style: pt?.iconActive?.style },
    content: { class: skTwMerge(preset.content, pt?.content?.class), style: pt?.content?.style },
    contentInner: { class: skTwMerge(preset.contentInner, pt?.contentInner?.class), style: pt?.contentInner?.style },
    contentOpen: { class: preset.contentOpen },
    contentClosed: { class: preset.contentClosed },
    disabled: { class: preset.disabled },
  }
}

/* ─────────────── SkSkipLink ─────────────── */

export interface SkSkipLinkPt {
  /** Ссылка — скрыта до фокуса, по Tab раскрывается над страницей */
  root?: SkPtSection
}
/**
 * Ссылка пропуска: композиция пресета + pt-секция — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt).
 * Состояний нет — видимость управляет фокус самой ссылки.
 */
export function resolveSkipLinkPt(pt?: SkSkipLinkPt): {
  root: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkSkipLink', pt)
  const preset = useSkSkin().skipLink
  return {
    root: { class: skTwMerge(preset.root, pt?.root?.class), style: pt?.root?.style },
  }
}

/* ─────────────── SkContextMenu ─────────────── */

export interface SkContextMenuPt {
  /** Обёртка зоны правого клика */
  root?: SkPtSection
  /** Панель меню (телепортируется в body) */
  panel?: SkPtSection
  /** Пункт меню; состояния danger/disabled собирает resolveContextMenuItem */
  item?: SkPtSection
  /** Иконка пункта */
  itemIcon?: SkPtSection
  /** Текст пункта */
  itemLabel?: SkPtSection
  /** Линия-разделитель между пунктами */
  separator?: SkPtSection
}
/** Состояния пункта контекстного меню: base + тон (обычный/разрушительный) + глушение */
export function resolveContextMenuItem(
  state: { danger?: boolean; disabled?: boolean },
  pt?: SkContextMenuPt,
): { class: string; style?: Record<string, string> } {
  const preset = useSkSkin().contextMenu.item
  const tone = state.danger ? preset.danger : preset.idle
  return {
    class: skTwMerge([preset.base, tone, state.disabled ? useSkSkin().contextMenu.disabled : ''].filter(Boolean).join(' '), pt?.item?.class),
    style: pt?.item?.style,
  }
}

/**
 * Контекстное меню: композиция пресета (зона + панель + пункты) + тема
 * уровня 2 + pt-секции. Пункт целиком собирает resolveContextMenuItem.
 */
export function resolveContextMenuPt(pt?: SkContextMenuPt): {
  root: { class: string; style?: Record<string, string> }
  panel: { class: string; style?: Record<string, string> }
  itemIcon: { class: string; style?: Record<string, string> }
  itemLabel: { class: string; style?: Record<string, string> }
  separator: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkContextMenu', pt)
  const preset = useSkSkin().contextMenu
  return {
    root: { class: skTwMerge(preset.root, pt?.root?.class), style: pt?.root?.style },
    panel: { class: skTwMerge(preset.panel, pt?.panel?.class), style: pt?.panel?.style },
    itemIcon: { class: skTwMerge(preset.itemIcon, pt?.itemIcon?.class), style: pt?.itemIcon?.style },
    itemLabel: { class: skTwMerge(preset.itemLabel, pt?.itemLabel?.class), style: pt?.itemLabel?.style },
    separator: { class: skTwMerge(preset.separator, pt?.separator?.class), style: pt?.separator?.style },
  }
}

/* ─────────────── SkCommandPalette ─────────────── */

/** Пункт палитры команд: действие с подписью, группой и иконкой */
export interface SkCommandItem {
  /** Подпись действия (участвует в поиске) */
  label: string
  /** Идентификатор события select; по умолчанию — label */
  value?: string
  /** Группа: заголовок над первым пунктом группы */
  group?: string
  /** Имя иконки из реестра SkIcon */
  icon?: string
  /** Дополнительный текст справа */
  hint?: string
  /** Пункт недоступен: не выбирается и в обходе пропускается */
  disabled?: boolean
}

export interface SkCommandPalettePt {
  /** Затемнение под панелью */
  backdrop?: SkPtSection
  /** Панель палитры */
  panel?: SkPtSection
  /** Поле поиска (нативный input) */
  search?: SkPtSection
  /** Список пунктов (скроллится) */
  list?: SkPtSection
  /** Заголовок группы */
  group?: SkPtSection
  /** Пункт действия */
  item?: SkPtSection
  /** Активный пункт поверх item */
  itemActive?: SkPtSection
  /** Иконка пункта */
  itemIcon?: SkPtSection
  /** Подпись пункта */
  itemLabel?: SkPtSection
  /** Дополнительный текст пункта справа */
  itemHint?: SkPtSection
  /** Сообщение «ничего не найдено» */
  empty?: SkPtSection
}
/**
 * Палитра команд: композиция пресета (затемнение + панель + поиск +
 * список + пункты) + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt). Состояния (активный
 * пункт, disabled) применяет шаблон; обёртка-центровщик и transition —
 * пресет-only.
 */
export function resolveCommandPalettePt(pt?: SkCommandPalettePt): {
  backdrop: { class: string; style?: Record<string, string> }
  panel: { class: string; style?: Record<string, string> }
  search: { class: string; style?: Record<string, string> }
  list: { class: string; style?: Record<string, string> }
  group: { class: string; style?: Record<string, string> }
  item: { class: string; style?: Record<string, string> }
  itemActive: { class: string; style?: Record<string, string> }
  itemIcon: { class: string; style?: Record<string, string> }
  itemLabel: { class: string; style?: Record<string, string> }
  itemHint: { class: string; style?: Record<string, string> }
  empty: { class: string; style?: Record<string, string> }
  disabled: { class: string }
} {
  warnPtShape('SkCommandPalette', pt)
  const preset = useSkSkin().commandPalette
  return {
    backdrop: { class: skTwMerge(preset.backdrop, pt?.backdrop?.class), style: pt?.backdrop?.style },
    panel: { class: skTwMerge(preset.panel, pt?.panel?.class), style: pt?.panel?.style },
    search: { class: skTwMerge(preset.search, pt?.search?.class), style: pt?.search?.style },
    list: { class: skTwMerge(preset.list, pt?.list?.class), style: pt?.list?.style },
    group: { class: skTwMerge(preset.group, pt?.group?.class), style: pt?.group?.style },
    item: { class: skTwMerge(preset.item, pt?.item?.class), style: pt?.item?.style },
    itemActive: { class: skTwMerge(preset.itemActive, pt?.itemActive?.class), style: pt?.itemActive?.style },
    itemIcon: { class: skTwMerge(preset.itemIcon, pt?.itemIcon?.class), style: pt?.itemIcon?.style },
    itemLabel: { class: skTwMerge(preset.itemLabel, pt?.itemLabel?.class), style: pt?.itemLabel?.style },
    itemHint: { class: skTwMerge(preset.itemHint, pt?.itemHint?.class), style: pt?.itemHint?.style },
    empty: { class: skTwMerge(preset.empty, pt?.empty?.class), style: pt?.empty?.style },
    disabled: { class: preset.disabled },
  }
}

/* ─────────────── SkAutocomplete ─────────────── */

export interface SkAutocompletePt {
  /** Вся строка с подписью */
  root?: SkPtSection
  /** Обёртка поля — точка отсчёта ширины */
  wrapper?: SkPtSection
  /** Рамка поля */
  field?: SkPtSection
  /** Само поле input */
  input?: SkPtSection
  /** Стрелка в поле */
  arrow?: SkPtSection
  /** Крестик обнуления выбора */
  clear?: SkPtSection
  /** Спиннер загрузки (loading при режиме external) */
  loader?: SkPtSection
  /** Панель подсказок */
  panel?: SkPtSection
  /** Список опций внутри панели (скроллится) */
  list?: SkPtSection
  /** Опция списка */
  option?: SkPtSection
  /** Активная опция поверх option: стрелки и hover */
  optionActive?: SkPtSection
  /** Сообщение «ничего не найдено» и «Загрузка…» */
  empty?: SkPtSection
  /** Подпись */
  label?: SkPtSection
}
/**
 * Autocomplete: композиция пресета (обёртка + рамка поля + открытое
 * состояние + крестик + позиция подписи + растяжение) + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt). Опцию собирает отдельно resolveAutocompleteOption.
 */
export function resolveAutocompletePt(
  state: { open?: boolean; hasValue?: boolean; clearable?: boolean; disabled?: boolean; labelPosition?: SkLabelPosition; stretch?: boolean; loading?: boolean } = {},
  pt?: SkAutocompletePt,
): {
  root: { class: string; style?: Record<string, string> }
  wrapper: { class: string; style?: Record<string, string> }
  field: { class: string; style?: Record<string, string> }
  input: { class: string; style?: Record<string, string> }
  arrow: { class: string; style?: Record<string, string> }
  clear: { class: string; style?: Record<string, string> }
  loader: { class: string; style?: Record<string, string> }
  panel: { class: string; style?: Record<string, string> }
  list: { class: string; style?: Record<string, string> }
  empty: { class: string; style?: Record<string, string> }
  label: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkAutocomplete', pt)
  const preset = useSkSkin().autocomplete
  const position = state.labelPosition ?? 'right'
  const inColumn = position === 'top' || position === 'bottom'
  return {
    root: {
      class: skTwMerge([
          preset.root,
          preset.positions[position],
          state.stretch ? preset.stretchRoot : '',
          state.disabled ? preset.disabled : '',
        ].filter(Boolean).join(' '), pt?.root?.class),
      style: pt?.root?.style,
    },
    wrapper: {
      class: skTwMerge([
          preset.wrapper.base,
          state.stretch ? (inColumn ? preset.wrapper.stretchCol : preset.wrapper.stretchRow) : '',
        ].filter(Boolean).join(' '), pt?.wrapper?.class),
      style: pt?.wrapper?.style,
    },
    field: {
      class: skTwMerge([
          preset.field.base,
          state.open ? preset.field.open : preset.field.idle,
        ].filter(Boolean).join(' '), pt?.field?.class),
      style: pt?.field?.style,
    },
    input: {
      class: skTwMerge(preset.input, pt?.input?.class),
      style: pt?.input?.style,
    },
    arrow: {
      class: skTwMerge([preset.arrow, state.open ? preset.arrowOpen : ''].filter(Boolean).join(' '), pt?.arrow?.class),
      style: pt?.arrow?.style,
    },
    clear: {
      class: skTwMerge(preset.clear, pt?.clear?.class),
      style: pt?.clear?.style,
    },
    loader: {
      class: skTwMerge(preset.loader, pt?.loader?.class),
      style: pt?.loader?.style,
    },
    panel: {
      class: skTwMerge(preset.panel, pt?.panel?.class),
      style: pt?.panel?.style,
    },
    list: {
      class: skTwMerge(preset.list, pt?.list?.class),
      style: pt?.list?.style,
    },
    empty: {
      class: skTwMerge(preset.empty, pt?.empty?.class),
      style: pt?.empty?.style,
    },
    label: {
      class: skTwMerge(preset.label, pt?.label?.class),
      style: pt?.label?.style,
    },
  }
}

/**
 * Опция autocomplete: база + выбранное состояние + активная подложка
 * (поверх выбора — активная побеждает) + pt-секции option и optionActive —
 * option дополняет composed, optionActive (при активности) дополняет option;
 * конфликты классов решает skTwMerge в пользу верхнего слоя каскада.
 * Возвращает также колонку галочки и текст.
 */
export function resolveAutocompleteOption(
  state: { active?: boolean; selected?: boolean },
  pt?: SkAutocompletePt,
): {
  class: string
  style?: Record<string, string>
  check: { class: string }
  text: { class: string }
} {
  const preset = useSkSkin().autocomplete.option
  const composed = [
    preset.base,
    state.selected ? preset.selected : preset.idle,
    state.active ? useSkSkin().autocomplete.optionActive : '',
  ].filter(Boolean).join(' ')
  return {
    class: skTwMerge(composed, pt?.option?.class, state.active ? pt?.optionActive?.class : undefined),
    style: state.active
      ? { ...pt?.option?.style, ...pt?.optionActive?.style }
      : pt?.option?.style,
    check: { class: preset.check },
    text: { class: preset.text },
  }
}

/* ─────────────── SkSuggestInput ─────────────── */

export interface SkSuggestInputPt {
  /** Вся строка с подписью */
  root?: SkPtSection
  /** Обёртка поля — точка отсчёта ширины */
  wrapper?: SkPtSection
  /** Рамка поля */
  field?: SkPtSection
  /** Само поле input */
  input?: SkPtSection
  /** Стрелка в поле */
  arrow?: SkPtSection
  /** Крестик очистки текста */
  clear?: SkPtSection
  /** Спиннер загрузки (проп loading) */
  loader?: SkPtSection
  /** Панель подсказок */
  panel?: SkPtSection
  /** Список подсказок внутри панели (скроллится) */
  list?: SkPtSection
  /** Обёртка одной подсказки; содержимое рисует слот option */
  option?: SkPtSection
  /** Активная подсказка поверх option: стрелки и hover */
  optionActive?: SkPtSection
  /** Сообщение «ничего не найдено» и «Загрузка…» */
  empty?: SkPtSection
  /** Подпись */
  label?: SkPtSection
}
/**
 * SuggestInput: композиция пресета (обёртка + рамка поля + открытое
 * состояние + крестик + позиция подписи + растяжение) + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt). Обёртку подсказки собирает отдельно resolveSuggestInputOption.
 */
export function resolveSuggestInputPt(
  state: { open?: boolean; disabled?: boolean; labelPosition?: SkLabelPosition; stretch?: boolean } = {},
  pt?: SkSuggestInputPt,
): {
  root: { class: string; style?: Record<string, string> }
  wrapper: { class: string; style?: Record<string, string> }
  field: { class: string; style?: Record<string, string> }
  input: { class: string; style?: Record<string, string> }
  arrow: { class: string; style?: Record<string, string> }
  clear: { class: string; style?: Record<string, string> }
  loader: { class: string; style?: Record<string, string> }
  panel: { class: string; style?: Record<string, string> }
  list: { class: string; style?: Record<string, string> }
  empty: { class: string; style?: Record<string, string> }
  label: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkSuggestInput', pt)
  const preset = useSkSkin().suggestInput
  const position = state.labelPosition ?? 'right'
  const inColumn = position === 'top' || position === 'bottom'
  return {
    root: {
      class: skTwMerge([
          preset.root,
          preset.positions[position],
          state.stretch ? preset.stretchRoot : '',
          state.disabled ? preset.disabled : '',
        ].filter(Boolean).join(' '), pt?.root?.class),
      style: pt?.root?.style,
    },
    wrapper: {
      class: skTwMerge([
          preset.wrapper.base,
          state.stretch ? (inColumn ? preset.wrapper.stretchCol : preset.wrapper.stretchRow) : '',
        ].filter(Boolean).join(' '), pt?.wrapper?.class),
      style: pt?.wrapper?.style,
    },
    field: {
      class: skTwMerge([
          preset.field.base,
          state.open ? preset.field.open : preset.field.idle,
        ].filter(Boolean).join(' '), pt?.field?.class),
      style: pt?.field?.style,
    },
    input: {
      class: skTwMerge(preset.input, pt?.input?.class),
      style: pt?.input?.style,
    },
    arrow: {
      class: skTwMerge([preset.arrow, state.open ? preset.arrowOpen : ''].filter(Boolean).join(' '), pt?.arrow?.class),
      style: pt?.arrow?.style,
    },
    clear: {
      class: skTwMerge(preset.clear, pt?.clear?.class),
      style: pt?.clear?.style,
    },
    loader: {
      class: skTwMerge(preset.loader, pt?.loader?.class),
      style: pt?.loader?.style,
    },
    panel: {
      class: skTwMerge(preset.panel, pt?.panel?.class),
      style: pt?.panel?.style,
    },
    list: {
      class: skTwMerge(preset.list, pt?.list?.class),
      style: pt?.list?.style,
    },
    empty: {
      class: skTwMerge(preset.empty, pt?.empty?.class),
      style: pt?.empty?.style,
    },
    label: {
      class: skTwMerge(preset.label, pt?.label?.class),
      style: pt?.label?.style,
    },
  }
}

/**
 * Обёртка подсказки suggestInput: база + активная подложка
 * + pt-секции option и optionActive — option дополняет composed,
 * optionActive (при активности) дополняет option; конфликты классов
 * решает skTwMerge в пользу верхнего слоя каскада. Содержимое
 * подсказки рисует слот option — пресет красит только обёртку.
 */
export function resolveSuggestInputOption(
  state: { active?: boolean },
  pt?: SkSuggestInputPt,
): {
  class: string
  style?: Record<string, string>
} {
  const preset = useSkSkin().suggestInput.option
  const composed = [
    preset.base,
    state.active ? useSkSkin().suggestInput.optionActive : '',
  ].filter(Boolean).join(' ')
  return {
    class: skTwMerge(composed, pt?.option?.class, state.active ? pt?.optionActive?.class : undefined),
    style: state.active
      ? { ...pt?.option?.style, ...pt?.optionActive?.style }
      : pt?.option?.style,
  }
}

/* ─────────────── SkOtpInput ─────────────── */

export interface SkOtpInputPt {
  /** Внешний корень: держит позицию подписи */
  root?: SkPtSection
  /** Строка ячеек */
  wrapper?: SkPtSection
  /** Ячейка кода — отдельный input */
  cell?: SkPtSection
  /** Подпись */
  label?: SkPtSection
}
/**
 * Ввод одноразового кода: композиция пресета (корень с подписью + строка
 * ячеек + ячейка) + состояния error/disabled + pt-секции — секция дополняет строку по умолчанию (конфликты классов решает skTwMerge в пользу pt).
 */
export function resolveOtpInputPt(
  state: { error?: boolean; disabled?: boolean; labelPosition?: SkLabelPosition } = {},
  pt?: SkOtpInputPt,
): {
  root: { class: string; style?: Record<string, string> }
  wrapper: { class: string; style?: Record<string, string> }
  cell: { class: string; style?: Record<string, string> }
  label: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkOtpInput', pt)
  const preset = useSkSkin().otpInput
  const cell = preset.cell
  const position = state.labelPosition ?? 'right'
  return {
    root: {
      class: skTwMerge([preset.root, preset.positions[position]].filter(Boolean).join(' '), pt?.root?.class),
      style: pt?.root?.style,
    },
    wrapper: {
      class: skTwMerge(preset.wrapper, pt?.wrapper?.class),
      style: pt?.wrapper?.style,
    },
    cell: {
      class: skTwMerge([
          cell.base,
          state.error ? cell.error : cell.normal,
          state.disabled ? cell.disabled : '',
        ].filter(Boolean).join(' '), pt?.cell?.class),
      style: pt?.cell?.style,
    },
    label: {
      class: skTwMerge(preset.label, pt?.label?.class),
      style: pt?.label?.style,
    },
  }
}