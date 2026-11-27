/**
 * PassThrough (pt) — механика стилизации skob-ui.
 *
 * Тема — три уровня, мержатся в порядке «пресет → theme → pt»:
 * 1. дефолтный пресет здесь — то, как выглядит сайт-дока;
 * 2. глобальная тема потребителя (опция модуля `theme`, useSkTheme()):
 *    классы секций по компонентам;
 * 3. точечное переопределение в месте вызова — pt: секции { class, style }.
 * Конфликты классов решает tailwind-merge ('p-2' вытесняет 'px-5 py-2.5').
 * Произвольные значения — arbitrary-классами: 'bg-[#C96A5A]', 'rounded-[10px]'.
 */
import { twMerge } from 'tailwind-merge'
import { useSkTheme } from '../composables/useSkTheme'
import type { SkToastPosition, SkToastType } from '../composables/useSkToast'
import type { SkThemeConfig } from '../../theme/types'

/**
 * Глобальная тема потребителя (уровень 2). Вне Nuxt-контекста (вызов
 * resolve-функции вне компонента, юнит-тесты) — пустая тема: пресет без наложений.
 */
function skTheme(): SkThemeConfig {
  try {
    return useSkTheme()
  } catch {
    return {}
  }
}

export type SkSeverity = 'default' | 'secondary' | 'success' | 'error' | 'warn'
export type SkVariant = 'default' | 'icon' | 'text'

export const skSeverities: SkSeverity[] = ['default', 'secondary', 'success', 'error', 'warn']
export const skVariants: SkVariant[] = ['default', 'icon', 'text']

/** Секция pt: классы + inline-стили (как pass-through у PrimeVue) */
export interface SkPtSection {
  /** Классы поверх секции пресета — конфликты решает tailwind-merge */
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

/** База кнопки: типографика, переходы, поведение — часть дефолтной шкурки */
const base: string = [
  'inline-flex items-center justify-center gap-2 leading-none select-none',
  'font-semibold uppercase tracking-[0.12em] text-[11px]',
  'cursor-pointer',
  'transition-[transform,box-shadow,background-color,border-color,color] duration-[400ms] ease-[cubic-bezier(0.16,1,0.3,1)]',
  'hover:scale-[1.02]',
  'disabled:opacity-45 disabled:cursor-not-allowed',
].join(' ')

/** Геометрия варианта: форма и отступы — описаны один раз, без цветов */
const variantGeometry: Record<SkVariant, string> = {
  default: 'px-5 py-2.5 border rounded-full border-transparent',
  icon: 'w-9 h-9 p-0 border rounded-full border-transparent',
  text: 'px-3 py-1.5 border border-transparent rounded-full',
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

/**
 * Цветовые схемы severity. Новый тип кнопки (help, info…) =
 * одна запись здесь — никаких новых пресетов рисовать не надо.
 */
export const severitySchemes: Record<SkSeverity, SkSeverityScheme> = {
  default: {
    filled: {
      bg: 'bg-[linear-gradient(135deg,var(--color-silver),var(--color-slate-light))]',
      text: 'text-base-deep',
      hoverShadow: 'hover:shadow-[0_8px_30px_rgba(176,184,196,0.18)]',
    },
    text: { text: 'text-ivory', hoverBg: 'hover:bg-[rgba(156,163,175,0.06)]' },
  },
  secondary: {
    filled: {
      bg: '',
      text: 'text-ivory-muted',
      border: 'border-panel-border',
      hoverBorder: 'hover:border-[rgba(156,163,175,0.2)]',
      hoverBg: 'hover:bg-[rgba(156,163,175,0.04)]',
    },
    text: { text: 'text-ivory-muted', hoverBg: 'hover:bg-[rgba(156,163,175,0.06)]' },
  },
  success: {
    filled: {
      bg: 'bg-success',
      text: 'text-base-deep',
      hoverShadow: 'hover:shadow-[0_8px_30px_rgba(74,222,128,0.2)]',
    },
    text: { text: 'text-success', hoverBg: 'hover:bg-[rgba(74,222,128,0.08)]' },
  },
  error: {
    filled: {
      bg: 'bg-error',
      text: 'text-base-deep',
      hoverShadow: 'hover:shadow-[0_8px_30px_rgba(248,113,113,0.2)]',
    },
    text: { text: 'text-error', hoverBg: 'hover:bg-[rgba(248,113,113,0.08)]' },
  },
  warn: {
    filled: {
      bg: 'bg-warn',
      text: 'text-base-deep',
      hoverShadow: 'hover:shadow-[0_8px_30px_rgba(251,191,36,0.2)]',
    },
    text: { text: 'text-warn', hoverBg: 'hover:bg-[rgba(251,191,36,0.08)]' },
  },
}

/**
 * Пресет кнопки: структура один раз (база + геометрия вариантов),
 * severity — только цветовые схемы. Дефолтная шкурка — то, как выглядит сайт.
 */
export const buttonPreset = {
  base,
  geometry: variantGeometry,
  severities: severitySchemes,
}

/* ─────────────── SkInput ─────────────── */

export interface SkInputPt {
  /** Обёртка поля */
  root?: SkPtSection
  /** Само поле input */
  input?: SkPtSection
  /** Иконка слева */
  icon?: SkPtSection
  /** Кнопка очистки */
  clear?: SkPtSection
}

/**
 * Пресет поля ввода: рамку, фон и высоту держит обёртка root — иконка,
 * поле и крестик идут внутри неё обычным потоком и наехать друг на друга
 * не могут. Поле прозрачное, состояние ошибки — цветом рамки обёртки.
 */
export const inputPreset = {
  root: {
    base: 'relative flex w-full items-center gap-2 rounded-[10px] border bg-[rgba(22,26,32,0.55)] px-3.5 py-2.5 transition-colors duration-200',
    normal: 'border-panel-border focus-within:border-silver',
    error: 'border-error focus-within:border-error',
    disabled: 'opacity-45 cursor-not-allowed',
  },
  icon: 'shrink-0 text-base text-slate-warm pointer-events-none',
  clear: 'shrink-0 cursor-pointer text-base text-slate-warm transition-colors duration-200 hover:text-ivory',
  input: 'min-w-0 flex-1 bg-transparent text-sm text-ivory placeholder:text-slate-warm focus:outline-none',
}

/**
 * Поле: композиция пресета (обёртка-рамка + прозрачное поле + иконка + крестик)
 * + тема уровня 2 + pt-секции.
 */
export function resolveInputPt(
  state: { error?: boolean; icon?: boolean; clearable?: boolean; disabled?: boolean },
  pt?: SkInputPt,
): {
  root: { class: string; style?: Record<string, string> }
  input: { class: string; style?: Record<string, string> }
  icon: { class: string; style?: Record<string, string> }
  clear: { class: string; style?: Record<string, string> }
} {
  const root = inputPreset.root
  const theme = skTheme().input
  return {
    root: {
      class: twMerge(
        [
          root.base,
          state.error ? root.error : root.normal,
          state.disabled ? root.disabled : '',
        ].filter(Boolean).join(' '),
        theme?.root,
        pt?.root?.class,
      ),
      style: pt?.root?.style,
    },
    input: {
      class: twMerge(inputPreset.input, theme?.input, pt?.input?.class),
      style: pt?.input?.style,
    },
    icon: {
      class: twMerge(inputPreset.icon, theme?.icon, pt?.icon?.class),
      style: pt?.icon?.style,
    },
    clear: {
      class: twMerge(inputPreset.clear, theme?.clear, pt?.clear?.class),
      style: pt?.clear?.style,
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
 * Пресет чекбокса: квадратик рисуем сами, источник истины — настоящий input
 * (sr-only peer). Классы выбранного состояния собирает resolveCheckboxPt
 * по state.checked; peer-* остаётся только для фокус-ринга.
 */
export const checkboxPreset = {
  root: 'inline-flex gap-2 cursor-pointer select-none',
  box: {
    base: 'relative flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border transition-colors duration-200 peer-focus-visible:ring-2 peer-focus-visible:ring-silver',
    idle: 'border-panel-border bg-[rgba(22,26,32,0.55)]',
    checked: 'border-silver bg-silver',
  },
  check: 'text-[12px] text-base-deep',
  label: 'text-sm text-ivory',
  disabled: 'opacity-45 cursor-not-allowed',
  positions: {
    right: 'flex-row',
    left: 'flex-row-reverse',
    top: 'flex-col-reverse items-center',
    bottom: 'flex-col items-center',
  },
}

/**
 * Чекбокс: композиция пресета (база + состояние выбора + позиция подписи)
 * + тема уровня 2 + pt-секции.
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
  const preset = checkboxPreset
  const theme = skTheme().checkbox
  const position = state.labelPosition ?? 'right'
  return {
    root: {
      class: twMerge(
        [
          preset.root,
          preset.positions[position],
          state.disabled ? preset.disabled : '',
        ].filter(Boolean).join(' '),
        theme?.root,
        pt?.root?.class,
      ),
      style: pt?.root?.style,
    },
    box: {
      class: twMerge(
        [preset.box.base, state.checked ? preset.box.checked : preset.box.idle].join(' '),
        theme?.box,
        pt?.box?.class,
      ),
      style: pt?.box?.style,
    },
    check: {
      class: twMerge(preset.check, theme?.check, pt?.check?.class),
      style: pt?.check?.style,
    },
    label: {
      class: twMerge(preset.label, theme?.label, pt?.label?.class),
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
 * Пресет toggle: трек и ручка рисуем сами, состояние живёт на настоящем
 * input (sr-only peer). Ручка позиционируется через left: выключена — 3px
 * от левого края, включена — до правого. calc() делает скольжение плавным
 * при любой ширине трека, поэтому stretch не ломает анимацию.
 * stretch: корень тянется на всю ширину блока; трек в строке занимает
 * место рядом с подписью (flex-1), в столбце — полную ширину строки.
 */
export const togglePreset = {
  root: 'inline-flex items-center gap-2 cursor-pointer select-none',
  track: {
    base: 'relative flex h-6 w-[44px] shrink-0 rounded-full border transition-[background-color,border-color] duration-200 peer-focus-visible:ring-2 peer-focus-visible:ring-silver',
    idle: 'border-panel-border bg-[rgba(22,26,32,0.55)]',
    checked: 'border-silver bg-silver',
  },
  thumb: {
    base: 'absolute left-[3px] top-1/2 -translate-y-1/2 h-[18px] w-[18px] rounded-full transition-[left,background-color] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]',
    idle: 'bg-ivory',
    checked: 'left-[calc(100%-21px)] bg-base-deep',
  },
  label: 'text-sm text-ivory',
  disabled: 'opacity-45 cursor-not-allowed',
  stretchRoot: 'w-full',
  stretchRow: 'flex-1 shrink',
  stretchCol: 'w-full',
  positions: {
    right: 'flex-row',
    left: 'flex-row-reverse',
    top: 'flex-col-reverse items-center',
    bottom: 'flex-col items-center',
  },
}

/**
 * Toggle: композиция пресета (база + состояние + позиция подписи + растяжение)
 * + тема уровня 2 + pt-секции.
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
  const preset = togglePreset
  const theme = skTheme().toggle
  const position = state.labelPosition ?? 'right'
  const inColumn = position === 'top' || position === 'bottom'
  return {
    root: {
      class: twMerge(
        [
          preset.root,
          preset.positions[position],
          state.stretch ? preset.stretchRoot : '',
          state.disabled ? preset.disabled : '',
        ].filter(Boolean).join(' '),
        theme?.root,
        pt?.root?.class,
      ),
      style: pt?.root?.style,
    },
    track: {
      class: twMerge(
        [
          preset.track.base,
          state.stretch ? (inColumn ? preset.stretchCol : preset.stretchRow) : '',
          state.checked ? preset.track.checked : preset.track.idle,
        ].filter(Boolean).join(' '),
        theme?.track,
        pt?.track?.class,
      ),
      style: pt?.track?.style,
    },
    thumb: {
      class: twMerge(
        [preset.thumb.base, state.checked ? preset.thumb.checked : preset.thumb.idle].join(' '),
        theme?.thumb,
        pt?.thumb?.class,
      ),
      style: pt?.thumb?.style,
    },
    label: {
      class: twMerge(preset.label, theme?.label, pt?.label?.class),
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
 * Пресет select: триггер в стиле поля, панель телепортируется в body и
 * рисуется как стеклянный тёмный список. Выбранная опция — серебром,
 * hover и клавиатурная подсветка — приглушённая подложка.
 * Обёртка держит ширину и точку отсчёта для крестика, крестик — при
 * clearable: сдвигает текст (pr-16), чтобы тот не наезжал на него.
 */
export const selectPreset = {
  root: 'inline-flex items-center gap-2 select-none',
  wrapper: {
    base: 'relative inline-flex min-w-[200px]',
    stretchRow: 'flex-1 min-w-0',
    stretchCol: 'w-full',
  },
  trigger: {
    /* Блок данных и блок иконок — два флекс-ребёнка: пересечься не могут, никаких абсолютов и отрицательных отступов */
    base: 'flex min-h-10 w-full items-center gap-1.5 rounded-[10px] border px-4 text-sm transition-colors duration-200 focus:outline-none',
    idle: 'border-panel-border bg-[rgba(22,26,32,0.55)] text-ivory focus:border-silver',
    open: 'border-silver bg-[rgba(22,26,32,0.55)] text-ivory',
    placeholder: 'text-slate-warm',
    /* Мульти-режим: чипсы переносятся, триггер дышит по вертикали */
    multiple: 'py-1.5',
  },
  data: 'min-w-0 flex-1 truncate',
  icons: 'flex shrink-0 items-center gap-1',
  arrow: 'text-base text-slate-warm transition-transform duration-200',
  arrowOpen: 'rotate-180',
  clear: 'flex h-6 w-6 cursor-pointer items-center justify-center text-base text-slate-warm transition-colors duration-200 hover:text-ivory',
  tagsRow: 'flex min-w-0 flex-1 flex-wrap items-center gap-1.5 text-left',
  tag: {
    base: 'inline-flex items-center gap-1 rounded-full bg-[rgba(176,184,196,0.14)] py-0.5 pl-3 pr-2 text-xs text-ivory',
    clear: 'flex cursor-pointer items-center text-slate-warm transition-colors duration-150 hover:text-ivory',
  },
  panel: 'fixed z-[110] rounded-[10px] border border-panel-border bg-[rgba(15,17,21,0.95)] py-1 max-h-60 overflow-auto shadow-[0_8px_30px_rgba(0,0,0,0.35)]',
  option: {
    base: 'flex w-full items-center gap-2 px-4 py-2 text-left text-sm transition-colors duration-150 cursor-pointer focus:outline-none',
    check: 'flex h-4 w-4 shrink-0 items-center justify-center text-xs',
    text: 'min-w-0 flex-1 truncate',
    idle: 'text-ivory hover:bg-[rgba(176,184,196,0.08)] focus:bg-[rgba(176,184,196,0.12)]',
    selected: 'bg-silver text-base-deep',
  },
  label: 'text-sm text-ivory',
  disabled: 'opacity-45 cursor-not-allowed',
  stretchRoot: 'w-full',
  stretchRow: 'flex-1 min-w-0',
  stretchCol: 'w-full',
  positions: {
    right: 'flex-row',
    left: 'flex-row-reverse',
    top: 'flex-col-reverse items-center',
    bottom: 'flex-col items-center',
  },
  transition: {
    enterActive: 'transition-[opacity,transform] duration-200 ease-out',
    enterFrom: 'opacity-0 -translate-y-1',
    enterTo: 'opacity-100 translate-y-0',
    leaveActive: 'transition-[opacity,transform] duration-150 ease-in',
    leaveFrom: 'opacity-100 translate-y-0',
    leaveTo: 'opacity-0 -translate-y-1',
  },
}

/**
 * Select: композиция пресета (обёртка + триггер + открытое состояние + крестик +
 * позиция подписи + растяжение) + тема уровня 2 + pt-секции.
 * Опция собирается отдельно — resolveSelectOption.
 */
export function resolveSelectPt(
  state: { open?: boolean; hasValue?: boolean; clearable?: boolean; disabled?: boolean; labelPosition?: SkLabelPosition; stretch?: boolean; multiple?: boolean },
  pt?: SkSelectPt,
): {
  root: { class: string; style?: Record<string, string> }
  wrapper: { class: string }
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
  const preset = selectPreset
  const theme = skTheme().select
  const position = state.labelPosition ?? 'right'
  const inColumn = position === 'top' || position === 'bottom'
  return {
    root: {
      class: twMerge(
        [
          preset.root,
          preset.positions[position],
          state.stretch ? preset.stretchRoot : '',
          state.disabled ? preset.disabled : '',
        ].filter(Boolean).join(' '),
        theme?.root,
        pt?.root?.class,
      ),
      style: pt?.root?.style,
    },
    wrapper: {
      class: twMerge(
        [
          preset.wrapper.base,
          state.stretch ? (inColumn ? preset.wrapper.stretchCol : preset.wrapper.stretchRow) : '',
        ].filter(Boolean).join(' '),
      ),
    },
    trigger: {
      class: twMerge(
        [
          preset.trigger.base,
          state.open ? preset.trigger.open : preset.trigger.idle,
          state.hasValue ? '' : preset.trigger.placeholder,
          state.multiple ? preset.trigger.multiple : '',
        ].filter(Boolean).join(' '),
        theme?.trigger,
        pt?.trigger?.class,
      ),
      style: pt?.trigger?.style,
    },
    data: {
      class: twMerge(state.multiple ? preset.tagsRow : preset.data),
    },
    icons: {
      class: twMerge(preset.icons),
    },
    arrow: {
      class: twMerge(
        [preset.arrow, state.open ? preset.arrowOpen : ''].filter(Boolean).join(' '),
        theme?.arrow,
        pt?.arrow?.class,
      ),
      style: pt?.arrow?.style,
    },
    clear: {
      class: twMerge(preset.clear, theme?.clear, pt?.clear?.class),
      style: pt?.clear?.style,
    },
    panel: {
      class: twMerge(preset.panel, theme?.panel, pt?.panel?.class),
      style: pt?.panel?.style,
    },
    label: {
      class: twMerge(preset.label, theme?.label, pt?.label?.class),
      style: pt?.label?.style,
    },
    tag: {
      class: twMerge(preset.tag.base, theme?.tag, pt?.tag?.class),
      style: pt?.tag?.style,
    },
    tagClear: {
      class: twMerge(preset.tag.clear),
    },
  }
}

/**
 * Опция селекта: база + выбранное состояние + тема уровня 2 + pt-секция option.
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
  const preset = selectPreset.option
  const theme = skTheme().select
  return {
    class: twMerge(
      [preset.base, state.selected ? preset.selected : preset.idle].join(' '),
      theme?.option,
      pt?.option?.class,
    ),
    style: pt?.option?.style,
    check: { class: twMerge(preset.check) },
    text: { class: twMerge(preset.text) },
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
 * Пресет поповера: панель телепортируется в body, позиционируется fixed у
 * триггера — не обрезается overflow родителя. В отличие от тултипа панель
 * интерактивная (pointer-events-auto): содержимое слота можно читать и
 * кликать. Фон панели сплошной (base-deep), стрелка его повторяет. Анимация
 * только transform (translate + scale), без opacity — текст читаем в любой
 * момент. Слой z-[9985]: выше тултипа (9980), ниже тостера (9990).
 */
export const popoverPreset = {
  root: 'relative inline-flex max-w-full',
  panel: 'fixed z-[9985] flex w-fit min-w-[200px] max-w-[360px] flex-col rounded-[10px] border border-panel-border bg-base-deep p-4 pointer-events-auto shadow-[0_8px_30px_rgba(0,0,0,0.35)]',
  content: 'min-w-0 text-sm text-ivory',
  arrow: {
    base: 'absolute w-2 h-2 rotate-45 border border-panel-border bg-base-deep',
    top: 'bottom-[-5px] left-1/2 -translate-x-1/2',
    bottom: 'top-[-5px] left-1/2 -translate-x-1/2',
    left: 'right-[-5px] top-1/2 -translate-y-1/2',
    right: 'left-[-5px] top-1/2 -translate-y-1/2',
  },
  transition: {
    top: { enterActive: 'transition-transform duration-200 ease-out', enterFrom: 'translate-y-1 scale-95', enterTo: 'translate-y-0 scale-100', leaveActive: 'transition-transform duration-150 ease-in', leaveFrom: 'translate-y-0 scale-100', leaveTo: 'translate-y-1 scale-95' },
    bottom: { enterActive: 'transition-transform duration-200 ease-out', enterFrom: '-translate-y-1 scale-95', enterTo: 'translate-y-0 scale-100', leaveActive: 'transition-transform duration-150 ease-in', leaveFrom: 'translate-y-0 scale-100', leaveTo: '-translate-y-1 scale-95' },
    left: { enterActive: 'transition-transform duration-200 ease-out', enterFrom: 'translate-x-1 scale-95', enterTo: 'translate-x-0 scale-100', leaveActive: 'transition-transform duration-150 ease-in', leaveFrom: 'translate-x-0 scale-100', leaveTo: 'translate-x-1 scale-95' },
    right: { enterActive: 'transition-transform duration-200 ease-out', enterFrom: '-translate-x-1 scale-95', enterTo: 'translate-x-0 scale-100', leaveActive: 'transition-transform duration-150 ease-in', leaveFrom: 'translate-x-0 scale-100', leaveTo: '-translate-x-1 scale-95' },
  },
}

/**
 * Поповер: композиция пресета (позиция → сторона стрелки и анимация)
 * + тема уровня 2 + pt-секции. Динамических состояний нет — секции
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
  const preset = popoverPreset
  const theme = skTheme().popover
  const position = state.position ?? 'bottom'
  return {
    root: {
      class: twMerge(preset.root, theme?.root, pt?.root?.class),
      style: pt?.root?.style,
    },
    panel: {
      class: twMerge(preset.panel, theme?.panel, pt?.panel?.class),
      style: pt?.panel?.style,
    },
    content: {
      class: twMerge(preset.content, theme?.content, pt?.content?.class),
      style: pt?.content?.style,
    },
    arrow: {
      class: twMerge(
        [preset.arrow.base, preset.arrow[position]].filter(Boolean).join(' '),
        theme?.arrow,
        pt?.arrow?.class,
      ),
      style: pt?.arrow?.style,
    },
    transition: preset.transition[position],
  }
}

/**
 * Пресет тостера: стек в углу экрана, карточка — сплошной тёмный фон base-deep.
 * Тип уведомления красит только иконку (severities), карточка единая
 * для всех типов. Анимация выезда зависит от стороны угла: правые углы
 * выезжают справа, левые — слева (transitionLeft); анимируется только
 * transform — карточка непрозрачна в любой момент, текст читаем всегда.
 */
export const toasterPreset = {
  root: {
    base: 'pointer-events-none fixed z-[9990] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2',
    positions: {
      'top-right': 'top-4 right-4',
      'top-left': 'top-4 left-4',
      'bottom-right': 'bottom-4 right-4',
      'bottom-left': 'bottom-4 left-4',
    },
  },
  toast: 'pointer-events-auto flex items-start gap-3 rounded-[10px] border border-panel-border bg-base-deep p-3.5 shadow-[0_8px_30px_rgba(0,0,0,0.35)]',
  icon: 'shrink-0 text-lg leading-none',
  severities: {
    info: 'text-silver',
    success: 'text-success',
    warn: 'text-warn',
    error: 'text-error',
  },
  message: 'min-w-0 flex-1 text-sm leading-snug text-ivory',
  close: 'shrink-0 cursor-pointer text-slate-warm transition-colors duration-200 hover:text-ivory',
  transition: {
    enterActive: 'transition-transform duration-300 ease-out',
    enterFrom: 'translate-x-full',
    enterTo: 'translate-x-0',
    leaveActive: 'transition-transform duration-200 ease-in',
    leaveFrom: 'translate-x-0',
    leaveTo: 'translate-x-full',
    move: 'transition-transform duration-300',
  },
  transitionLeft: {
    enterActive: 'transition-transform duration-300 ease-out',
    enterFrom: '-translate-x-full',
    enterTo: 'translate-x-0',
    leaveActive: 'transition-transform duration-200 ease-in',
    leaveFrom: 'translate-x-0',
    leaveTo: '-translate-x-full',
    move: 'transition-transform duration-300',
  },
}

/**
 * Тостер: композиция пресета (угол экрана) + тема уровня 2 + pt-секции.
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
  const preset = toasterPreset
  const theme = skTheme().toaster
  const position = state.position ?? 'top-right'
  return {
    root: {
      class: twMerge(
        [preset.root.base, preset.root.positions[position]].filter(Boolean).join(' '),
        theme?.root,
        pt?.root?.class,
      ),
      style: pt?.root?.style,
    },
    toast: {
      class: twMerge(preset.toast, theme?.toast, pt?.toast?.class),
      style: pt?.toast?.style,
    },
    message: {
      class: twMerge(preset.message, theme?.message, pt?.message?.class),
      style: pt?.message?.style,
    },
    close: {
      class: twMerge(preset.close, theme?.close, pt?.close?.class),
      style: pt?.close?.style,
    },
    transition: position.endsWith('left') ? preset.transitionLeft : preset.transition,
  }
}

/**
 * Иконка уведомления: база + цвет типа (severities) + тема уровня 2 +
 * pt-секция icon. Собирается на каждый тост — цвет у каждого свой.
 */
export function resolveToastIcon(
  state: { type: SkToastType },
  pt?: SkToasterPt,
): {
  class: string
  style?: Record<string, string>
} {
  const theme = skTheme().toaster
  return {
    class: twMerge(
      toasterPreset.icon,
      toasterPreset.severities[state.type],
      theme?.icon,
      pt?.icon?.class,
    ),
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
  /** Кнопка отмены — секции SkButton (root, icon) поверх её собственного пресета */
  cancelButton?: SkButtonPt
  /** Кнопка подтверждения — секции SkButton (root, icon) поверх её собственного пресета */
  confirmButton?: SkButtonPt
}

/**
 * Пресет подтверждения: затемнение + стеклянная панель поверх страницы.
 * Слои — между шапкой сайта (600) и тостером (9990): затемнение 7990,
 * обёртка-центровщик 8000, тосты видны поверх диалога. Панель анимируется
 * только transform (scale), затемнение — фейдом. Обёртка-центровщик —
 * служебная, вне pt: её точку настройки отдаёт секция panel (ширина
 * карточки и пр.).
 */
export const confirmDialogPreset = {
  backdrop: 'fixed inset-0 z-[7990] bg-[rgba(8,10,13,0.6)] backdrop-blur-[2px]',
  panelWrapper: 'pointer-events-none fixed inset-0 z-[8000] flex items-center justify-center p-4',
  panel: 'pointer-events-auto relative w-full max-w-md rounded-[14px] border border-panel-border bg-[rgba(15,17,21,0.95)] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.45)]',
  title: 'pr-8 text-base font-semibold text-ivory',
  message: 'mt-2 text-sm leading-snug text-ivory-muted',
  footer: 'mt-6 flex items-center justify-end gap-3',
  close: 'absolute top-4 right-4 flex h-6 w-6 cursor-pointer items-center justify-center text-slate-warm transition-colors duration-200 hover:text-ivory',
  transition: {
    backdrop: {
      enterActive: 'transition-opacity duration-200 ease-out',
      enterFrom: 'opacity-0',
      enterTo: 'opacity-100',
      leaveActive: 'transition-opacity duration-150 ease-in',
      leaveFrom: 'opacity-100',
      leaveTo: 'opacity-0',
    },
    panel: {
      enterActive: 'transition-transform duration-200 ease-silk',
      enterFrom: 'scale-95',
      enterTo: 'scale-100',
      leaveActive: 'transition-transform duration-150 ease-in',
      leaveFrom: 'scale-100',
      leaveTo: 'scale-95',
    },
  },
}

/**
 * Подтверждение: пресет + тема уровня 2 + pt-секции. Динамических состояний
 * нет — секции собираются одинаково при каждом вызове. Секции cancelButton
 * и confirmButton имеют форму SkButton: их root и icon уходят во внутренние
 * SkButton поверх их собственного пресета (первый пример пробрасывания pt
 * многоклеточного компонента во вложенные).
 */
export function resolveConfirmDialogPt(pt?: SkConfirmDialogPt): {
  backdrop: { class: string; style?: Record<string, string> }
  wrapper: { class: string }
  panel: { class: string; style?: Record<string, string> }
  title: { class: string; style?: Record<string, string> }
  message: { class: string; style?: Record<string, string> }
  footer: { class: string; style?: Record<string, string> }
  close: { class: string; style?: Record<string, string> }
  cancelButton: SkButtonPt
  confirmButton: SkButtonPt
  transition: {
    backdrop: { enterActive: string; enterFrom: string; enterTo: string; leaveActive: string; leaveFrom: string; leaveTo: string }
    panel: { enterActive: string; enterFrom: string; enterTo: string; leaveActive: string; leaveFrom: string; leaveTo: string }
  }
} {
  const preset = confirmDialogPreset
  const theme = skTheme().confirmDialog
  return {
    backdrop: {
      class: twMerge(preset.backdrop, theme?.backdrop, pt?.backdrop?.class),
      style: pt?.backdrop?.style,
    },
    wrapper: {
      class: twMerge(preset.panelWrapper),
    },
    panel: {
      class: twMerge(preset.panel, theme?.panel, pt?.panel?.class),
      style: pt?.panel?.style,
    },
    title: {
      class: twMerge(preset.title, theme?.title, pt?.title?.class),
      style: pt?.title?.style,
    },
    message: {
      class: twMerge(preset.message, theme?.message, pt?.message?.class),
      style: pt?.message?.style,
    },
    footer: {
      class: twMerge(preset.footer, theme?.footer, pt?.footer?.class),
      style: pt?.footer?.style,
    },
    close: {
      class: twMerge(preset.close, theme?.close, pt?.close?.class),
      style: pt?.close?.style,
    },
    cancelButton: {
      root: {
        class: twMerge(theme?.cancelButton, pt?.cancelButton?.root?.class),
        style: pt?.cancelButton?.root?.style,
      },
      icon: {
        class: pt?.cancelButton?.icon?.class,
        style: pt?.cancelButton?.icon?.style,
      },
    },
    confirmButton: {
      root: {
        class: twMerge(theme?.confirmButton, pt?.confirmButton?.root?.class),
        style: pt?.confirmButton?.root?.style,
      },
      icon: {
        class: pt?.confirmButton?.icon?.class,
        style: pt?.confirmButton?.icon?.style,
      },
    },
    transition: preset.transition,
  }
}


/**
 * Всплывающая подсказка: панель телепортируется в body, позиционируется
 * fixed у триггера — не обрезается overflow родителя. Фон панели сплошной
 * (base-deep), стрелка его повторяет. Анимация только transform (translate +
 * scale), без opacity — текст читаем в любой момент. Слой z-[9980]: выше
 * диалога подтверждения (8000), ниже тостера (9990).
 */
export const tooltipPreset = {
  root: 'relative inline-flex max-w-full',
  panel: 'fixed z-[9980] flex max-w-[240px] items-center gap-2 rounded-[8px] border border-panel-border bg-base-deep px-3 py-1.5 text-xs pointer-events-none shadow-[0_8px_30px_rgba(0,0,0,0.35)]',
  message: 'min-w-0 flex-1 leading-snug text-ivory',
  arrow: {
    base: 'absolute w-2 h-2 rotate-45 border border-panel-border bg-base-deep',
    top: 'bottom-[-5px] left-1/2 -translate-x-1/2',
    bottom: 'top-[-5px] left-1/2 -translate-x-1/2',
    left: 'right-[-5px] top-1/2 -translate-y-1/2',
    right: 'left-[-5px] top-1/2 -translate-y-1/2',
  },
  transition: {
    top: { enterActive: 'transition-transform duration-200 ease-out', enterFrom: 'translate-y-1 scale-95', enterTo: 'translate-y-0 scale-100', leaveActive: 'transition-transform duration-150 ease-in', leaveFrom: 'translate-y-0 scale-100', leaveTo: 'translate-y-1 scale-95' },
    bottom: { enterActive: 'transition-transform duration-200 ease-out', enterFrom: '-translate-y-1 scale-95', enterTo: 'translate-y-0 scale-100', leaveActive: 'transition-transform duration-150 ease-in', leaveFrom: 'translate-y-0 scale-100', leaveTo: '-translate-y-1 scale-95' },
    left: { enterActive: 'transition-transform duration-200 ease-out', enterFrom: 'translate-x-1 scale-95', enterTo: 'translate-x-0 scale-100', leaveActive: 'transition-transform duration-150 ease-in', leaveFrom: 'translate-x-0 scale-100', leaveTo: 'translate-x-1 scale-95' },
    right: { enterActive: 'transition-transform duration-200 ease-out', enterFrom: '-translate-x-1 scale-95', enterTo: 'translate-x-0 scale-100', leaveActive: 'transition-transform duration-150 ease-in', leaveFrom: 'translate-x-0 scale-100', leaveTo: '-translate-x-1 scale-95' },
  },
}

/**
 * Пресет всего бандла: компонент → пресет.
 * Растёт вместе с паком: каждый новый компонент добавляет свою секцию.
 */
export const bundlePreset = { button: buttonPreset, input: inputPreset, checkbox: checkboxPreset, toggle: togglePreset, select: selectPreset, toaster: toasterPreset, confirmDialog: confirmDialogPreset, tooltip: tooltipPreset, popover: popoverPreset }

/**
 * Тултип: композиция пресета (позиция → сторона стрелки и анимация)
 * + тема уровня 2 + pt-секции. Динамических состояний нет — секции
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
  const preset = tooltipPreset
  const theme = skTheme().tooltip
  const position = state.position ?? 'top'
  return {
    root: {
      class: twMerge(preset.root, theme?.root, pt?.root?.class),
      style: pt?.root?.style,
    },
    panel: {
      class: twMerge(preset.panel, theme?.panel, pt?.panel?.class),
      style: pt?.panel?.style,
    },
    arrow: {
      class: twMerge(
        [preset.arrow.base, preset.arrow[position]].filter(Boolean).join(' '),
        theme?.arrow,
        pt?.arrow?.class,
      ),
      style: pt?.arrow?.style,
    },
    message: {
      class: twMerge(preset.message, theme?.message, pt?.message?.class),
      style: pt?.message?.style,
    },
    transition: preset.transition[position],
  }
}

/**
 * Кнопка: композиция пресета (база + геометрия + схема severity)
 * + тема уровня 2 + pt-секции.
 * tailwind-merge снимает конфликты классов: 'p-2' из темы или pt вытесняет
 * 'px-5 py-2.5' пресета. Перекраска заливной кнопки — помните про фон-градиент:
 * tw-merge не считает background-image и background-color конфликтом, поэтому
 * тема/pt несут 'bg-none bg-X' — градиент снимается явно.
 */
export function resolveButtonPt(
  severity: SkSeverity,
  variant: SkVariant,
  pt?: SkButtonPt,
): {
  root: { class: string; style?: Record<string, string> }
  icon: { class?: string; style?: Record<string, string> }
} {
  const scheme = severitySchemes[severity]
  const theme = skTheme().button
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
      class: twMerge(
        [base, variantGeometry[variant], ...colors].filter(Boolean).join(' '),
        theme?.root,
        pt?.root?.class,
      ),
      style: pt?.root?.style,
    },
    icon: {
      class: twMerge(theme?.icon, pt?.icon?.class),
      style: pt?.icon?.style,
    },
  }
}
