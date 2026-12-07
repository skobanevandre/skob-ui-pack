/**
 * PassThrough (pt) — механика стилизации skob-ui.
 *
 * Тема — три уровня, мержатся в порядке «пресет → theme → pt»:
 * 1. дефолтный пресет здесь — то, как выглядит сайт-дока;
 * 2. глобальная тема потребителя (опция модуля `theme`, useSkTheme()):
 *    классы секций по компонентам;
 * 3. точечное переопределение в месте вызова — pt: секции { class, style }.
 * Конфликты классов решает tailwind-merge ('p-2' вытесняет 'px-5 py-2.5').
 * Произвольные значения — arbitrary-классами: 'bg-[#C96A5A]', 'max-w-[360px]'.
 */
import { extendTailwindMerge } from 'tailwind-merge'
import { useSkTheme } from '../composables/useSkTheme'
import type { SkToastPosition, SkToastType } from '../composables/useSkToast'
import type { SkThemeConfig } from '../../theme/types'

/**
 * tailwind-merge знает только дефолтную шкалу скруглений: без расширения
 * rounded-check/item/control/panel не конфликтуют с rounded-none и не
 * вытесняются pt-переопределением.
 * Экспортирован: компоненты, склеивающие секции классов в рантайме
 * (SkTabs — активная вкладка поверх базовой), мержат им итоговую строку.
 */
export const twMerge = extendTailwindMerge({
  extend: { classGroups: { rounded: [{ rounded: ['check', 'item', 'control', 'panel', 'pill'] }] } },
})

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
  default: 'px-5 py-2.5 border rounded-pill border-transparent',
  icon: 'w-9 h-9 p-0 border rounded-pill border-transparent',
  text: 'px-3 py-1.5 border border-transparent rounded-pill',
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
    text: { text: 'text-ivory', hoverBg: 'hover:bg-wash-soft' },
  },
  secondary: {
    filled: {
      bg: '',
      text: 'text-ivory-muted',
      border: 'border-panel-border',
      hoverBorder: 'hover:border-panel-border-strong',
      hoverBg: 'hover:bg-wash-soft',
    },
    text: { text: 'text-ivory-muted', hoverBg: 'hover:bg-wash-soft' },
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
 * Пресет поля ввода: рамку, фон и высоту держит field — иконка,
 * поле и крестик идут внутри неё обычным потоком и наехать друг на друга
 * не могут. Поле прозрачное, состояние ошибки — цветом рамки field.
 * Корень и wrapper держат подпись (позиции) и ширину: без подписи и при
 * подписи сверху/снизу поле тянется на всю ширину, при боковой подписи
 * сжимается до естественной, stretch возвращает полную ширину.
 */
export const inputPreset = {
  root: 'relative inline-flex items-center gap-2 select-none',
  wrapper: {
    base: 'relative inline-flex min-w-[200px]',
    stretchRow: 'flex-1 min-w-0',
    stretchCol: 'w-full',
  },
  field: {
    base: 'relative flex w-full items-center gap-2 rounded-control border bg-panel px-3.5 py-2.5 transition-colors duration-200',
    normal: 'border-panel-border focus-within:border-silver',
    error: 'border-error focus-within:border-error',
    disabled: 'opacity-45 cursor-not-allowed',
  },
  icon: 'shrink-0 text-base text-slate-warm pointer-events-none',
  clear: 'shrink-0 cursor-pointer text-base text-slate-warm transition-colors duration-200 hover:text-ivory',
  input: 'min-w-0 flex-1 bg-transparent text-sm text-ivory placeholder:text-slate-warm focus:outline-none',
  label: 'text-sm text-ivory',
  stretchRoot: 'w-full',
  positions: {
    right: 'flex-row',
    left: 'flex-row-reverse',
    top: 'flex-col-reverse items-center',
    bottom: 'flex-col items-center',
  },
}

/**
 * Поле: композиция пресета (корень с подписью + обёртка ширины + рамка +
 * прозрачное поле + иконка + крестик) + тема уровня 2 + pt-секции.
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
  const preset = inputPreset
  const theme = skTheme().input
  const position = state.labelPosition ?? 'right'
  const inColumn = position === 'top' || position === 'bottom'
  // Полная ширина — поведение по умолчанию; боковая подпись сжимает поле
  // до естественной, stretch возвращает полную ширину (в строке — flex-1)
  const wide = !state.hasLabel || inColumn
  return {
    root: {
      class: twMerge(
        [
          preset.root,
          preset.positions[position],
          wide || state.stretch ? preset.stretchRoot : '',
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
          wide ? preset.wrapper.stretchCol : state.stretch ? preset.wrapper.stretchRow : '',
        ].filter(Boolean).join(' '),
        theme?.wrapper,
        pt?.wrapper?.class,
      ),
      style: pt?.wrapper?.style,
    },
    field: {
      class: twMerge(
        [
          preset.field.base,
          state.error ? preset.field.error : preset.field.normal,
          state.disabled ? preset.field.disabled : '',
        ].filter(Boolean).join(' '),
        theme?.field,
        pt?.field?.class,
      ),
      style: pt?.field?.style,
    },
    input: {
      class: twMerge(preset.input, theme?.input, pt?.input?.class),
      style: pt?.input?.style,
    },
    icon: {
      class: twMerge(preset.icon, theme?.icon, pt?.icon?.class),
      style: pt?.icon?.style,
    },
    clear: {
      class: twMerge(preset.clear, theme?.clear, pt?.clear?.class),
      style: pt?.clear?.style,
    },
    label: {
      class: twMerge(preset.label, theme?.label, pt?.label?.class),
      style: pt?.label?.style,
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
    base: 'relative flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-check border transition-colors duration-200 peer-focus-visible:ring-2 peer-focus-visible:ring-silver',
    idle: 'border-panel-border bg-panel',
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
  warnPtShape('SkCheckbox', pt)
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
    base: 'relative flex h-6 w-[44px] shrink-0 rounded-pill border transition-[background-color,border-color] duration-200 peer-focus-visible:ring-2 peer-focus-visible:ring-silver',
    idle: 'border-panel-border bg-panel',
    checked: 'border-silver bg-silver',
  },
  thumb: {
    base: 'absolute left-[3px] top-1/2 -translate-y-1/2 h-[18px] w-[18px] rounded-pill transition-[left,background-color] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]',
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
  warnPtShape('SkToggle', pt)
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
    base: 'flex min-h-10 w-full items-center gap-1.5 rounded-control border px-4 text-sm transition-colors duration-200 focus:outline-none',
    idle: 'border-panel-border bg-panel text-ivory focus:border-silver',
    open: 'border-silver bg-panel text-ivory',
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
    base: 'inline-flex items-center gap-1 rounded-pill bg-wash-strong py-0.5 pl-3 pr-2 text-xs text-ivory',
    clear: 'flex cursor-pointer items-center text-slate-warm transition-colors duration-150 hover:text-ivory',
  },
  panel: 'fixed z-[110] rounded-control border border-panel-border bg-panel-overlay py-1 max-h-60 overflow-auto shadow-[0_8px_30px_var(--color-shadow)]',
  option: {
    base: 'flex w-full items-center gap-2 px-4 py-2 text-left text-sm transition-colors duration-150 cursor-pointer focus:outline-none',
    check: 'flex h-4 w-4 shrink-0 items-center justify-center text-xs',
    text: 'min-w-0 flex-1 truncate',
    idle: 'text-ivory hover:bg-wash focus:bg-wash-strong',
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
        theme?.wrapper,
        pt?.wrapper?.class,
      ),
      style: pt?.wrapper?.style,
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
}

/**
 * Пресет таблицы: нативный &lt;table&gt; в обёртке overflow-x-auto, липкая
 * шапка опционально (stickyHeader), липкие колонки (stickyColumns) и липкие
 * строки (stickyRows). Таблица собрана на border-separate: при collapse
 * Chrome игнорирует position: sticky на ячейках, а границы на tr в
 * separated-модели не рисуются — разделители переехали на ячейки (border-b
 * в headCell и cell). Сортировка — стрелка-индикатор в заголовке (состояние
 * держит сам SkTable: активная колонка + направление). Строка — отдельный
 * компонент SkTableItem (паттерн 05: table.vue + item.vue).
 */
export const tablePreset = {
  root: {
    base: 'overflow-x-auto',
    sticky: 'overflow-y-auto',
  },
  table: 'w-full text-left border-separate border-spacing-0',
  head: 'bg-panel-raised',
  headRow: '',
  headCell: {
    base: 'py-3 px-4 text-xs font-semibold uppercase tracking-wider text-slate-warm select-none border-b border-panel-border',
    sortable: 'cursor-pointer hover:text-ivory',
    sortedAsc: 'text-ivory',
    sortedDesc: 'text-ivory',
    sticky: 'sticky top-0 z-20 bg-base-deep',
    stickyCorner: 'z-30',
    edge: 'border-r border-panel-border',
  },
  body: '',
  row: 'hover:bg-wash-soft transition-colors duration-150',
  cell: {
    base: 'py-3 px-4 text-sm text-ivory align-top border-b border-panel-border/50',
    stickyColumn: 'sticky z-10 bg-base-deep',
    stickyRow: 'sticky z-10 bg-base-deep',
    stickyCorner: 'z-15',
    edge: 'border-r border-panel-border',
  },
  empty: 'py-8 text-center text-sm text-slate-warm',
}

/**
 * Таблица: композиция пресета (обёртка + нативная таблица + липкая шапка +
 * состояние сортировки колонки + sticky-состояния ячеек) + тема уровня 2 +
 * pt-секции. headCell и cell резолвятся per-ячейка: корень вызывает resolve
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
} {
  warnPtShape('SkTable', pt)
  const preset = tablePreset
  const theme = skTheme().table
  const sorted = state.sorted ?? ''
  const isSorted = sorted !== ''
  return {
    root: {
      class: twMerge(
        [preset.root.base, state.stickyHeader ? preset.root.sticky : ''].filter(Boolean).join(' '),
        theme?.root,
        pt?.root?.class,
      ),
      style: pt?.root?.style,
    },
    table: {
      class: twMerge(preset.table, theme?.table, pt?.table?.class),
      style: pt?.table?.style,
    },
    head: {
      class: twMerge(preset.head, theme?.head, pt?.head?.class),
      style: pt?.head?.style,
    },
    headRow: {
      class: twMerge(preset.headRow, theme?.headRow, pt?.headRow?.class),
      style: pt?.headRow?.style,
    },
    headCell: {
      class: twMerge(
        [
          preset.headCell.base,
          state.sortable ? preset.headCell.sortable : '',
          isSorted ? (sorted === 'asc' ? preset.headCell.sortedAsc : preset.headCell.sortedDesc) : '',
          (state.stickyHeader || state.stickyColumn) ? preset.headCell.sticky : '',
          state.stickyHeader && state.stickyColumn ? preset.headCell.stickyCorner : '',
          state.stickyEdge ? preset.headCell.edge : '',
        ].filter(Boolean).join(' '),
        theme?.headCell,
        pt?.headCell?.class,
      ),
      style: pt?.headCell?.style,
    },
    body: {
      class: twMerge(preset.body, theme?.body, pt?.body?.class),
      style: pt?.body?.style,
    },
    row: {
      class: twMerge(preset.row, theme?.row, pt?.row?.class),
      style: pt?.row?.style,
    },
    cell: {
      class: twMerge(
        [
          preset.cell.base,
          state.stickyColumn ? preset.cell.stickyColumn : '',
          state.stickyRow ? preset.cell.stickyRow : '',
          state.stickyColumn && state.stickyRow ? preset.cell.stickyCorner : '',
          state.stickyEdge ? preset.cell.edge : '',
        ].filter(Boolean).join(' '),
        theme?.cell,
        pt?.cell?.class,
      ),
      style: pt?.cell?.style,
    },
    empty: {
      class: twMerge(preset.empty, theme?.empty, pt?.empty?.class),
      style: pt?.empty?.style,
    },
    pagination: {
      class: twMerge(theme?.pagination, pt?.pagination?.class),
      style: pt?.pagination?.style,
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
 * Пресет карточки: стеклянная панель-контейнер (НЕ диалог, НЕ телепорт —
 * потоковый блок, как секция док-страницы). Заголовок и колонтитул —
 * опциональные слоты (header/footer), тело — слот по умолчанию. Активного
 * состояния нет: классы собираются одинаково при каждом вызове.
 */
export const cardPreset = {
  root: 'rounded-panel border border-panel-border bg-panel-raised p-6 shadow-[0_8px_30px_var(--color-shadow)]',
  header: 'flex items-center justify-between gap-3 mb-4 pb-4 border-b border-panel-border/60',
  headerTitle: 'text-base font-semibold text-ivory',
  headerAction: 'shrink-0',
  body: 'min-w-0 text-sm text-ivory',
  footer: 'mt-6 flex items-center justify-end gap-3 pt-4 border-t border-panel-border/60',
}

/**
 * Карточка: композиция пресета (корень + опциональные header/body/footer) +
 * тема уровня 2 + pt-секции. Состояния нет — секции собираются одинаково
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
  const preset = cardPreset
  const theme = skTheme().card
  return {
    root: { class: twMerge(preset.root, theme?.root, pt?.root?.class), style: pt?.root?.style },
    header: { class: twMerge(preset.header, theme?.header, pt?.header?.class), style: pt?.header?.style },
    headerTitle: { class: twMerge(preset.headerTitle, theme?.headerTitle, pt?.headerTitle?.class), style: pt?.headerTitle?.style },
    headerAction: { class: twMerge(preset.headerAction, theme?.headerAction, pt?.headerAction?.class), style: pt?.headerAction?.style },
    body: { class: twMerge(preset.body, theme?.body, pt?.body?.class), style: pt?.body?.style },
    footer: { class: twMerge(preset.footer, theme?.footer, pt?.footer?.class), style: pt?.footer?.style },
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
 * Пресет алерта: inline-панель (не диалог, не телепорт) с цветовой схемой
 * severity. Фон — заливная ипостась severitySchemes (градиент silver для
 * default), рамка panel-border, иконка слева по умолчанию (смысловая иконка
 * severity из реестра SkIcon), текст — text-ivory-muted. Крестик закрытия —
 * опциональный (проп closable): маленький button в правом углу, emit
 * 'dismiss', не закрывает сам — решение о снятии за вызывающим кодом (как
 * confirm у SkConfirmDialog).
 */
export const alertPreset = {
  root: [
    'flex items-start gap-3 rounded-control border p-4',
    'bg-[linear-gradient(135deg,var(--color-silver),var(--color-slate-light))]',
    'text-base-deep',
  ].join(' '),
  icon: 'shrink-0 text-base-deep mt-0.5',
  message: 'min-w-0 flex-1 text-sm leading-snug text-base-deep',
  close: 'shrink-0 flex h-6 w-6 cursor-pointer items-center justify-center text-base-deep transition-colors duration-150 hover:text-ivory',
  severities: severitySchemes,
}

/**
 * Алерт: композиция пресета (база severity из severitySchemes + рамка +
 * иконка + текст + крестик) + тема уровня 2 + pt-секции. Состояния нет —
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
  const preset = alertPreset
  const theme = skTheme().alert
  const scheme = severitySchemes[severity]
  const bg = scheme.filled.bg ?? ''
  return {
    root: {
      class: twMerge(
        ['flex items-start gap-3 rounded-control border p-4', bg, 'text-base-deep'].filter(Boolean).join(' '),
        theme?.root,
        pt?.root?.class,
      ),
      style: pt?.root?.style,
    },
    icon: { class: twMerge(preset.icon, theme?.icon, pt?.icon?.class), style: pt?.icon?.style },
    message: { class: twMerge(preset.message, theme?.message, pt?.message?.class), style: pt?.message?.style },
    close: { class: twMerge(preset.close, theme?.close, pt?.close?.class), style: pt?.close?.style },
  }
}

/* ─────────────── SkBadge ─────────────── */

export interface SkBadgePt {
  /** Сам бейдж &lt;span&gt; */
  root?: SkPtSection
}

/**
 * Пресет бейджа: маленький inline-span с цветовыми схемами severity.
 * Геометрия одна (px-2 py-0.5, rounded-pill, text-[11px], font-semibold,
 * uppercase, tracking-wide), цвет — из severitySchemes (та же шкала, что у
 * кнопки: заливная ипостась — фон-градиент + text-base-deep, text — только
 * цвет текста без заливки). У бейджа variant нет — только severity.
 */
export const badgePreset = {
  base: [
    'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-pill',
    'text-[11px] font-semibold uppercase tracking-[0.1em]',
    'select-none whitespace-nowrap',
  ].join(' '),
  severities: severitySchemes,
}

/**
 * Бейдж: композиция пресета (база + цветовая схема severity) + тема уровня 2
 * + pt-секция root. Активного состояния нет — классы собираются одинаково
 * при каждом вызове (состояние severity передаётся в resolve, не в DOM).
 */
export function resolveBadgePt(severity: SkSeverity, pt?: SkBadgePt): {
  root: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkBadge', pt)
  const preset = badgePreset
  const theme = skTheme().badge
  const scheme = severitySchemes[severity]
  const colors = [scheme.filled.bg, scheme.filled.text, scheme.filled.hoverShadow].filter(Boolean)
  return {
    root: {
      class: twMerge([preset.base, ...colors].filter(Boolean).join(' '), theme?.root, pt?.root?.class),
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
 * Пресет пагинации: корневой flex-ряд, нативные кнопки-страницы с видимым
 * фокусом, disabled-состояния у стрелок на краях, многоточие между крайними
 * страницами и текущей. Логику (offset/limit, какие страницы показывать)
 * держит SkPagination — пресет только красит.
 */
export const paginationPreset = {
  root: 'flex items-center justify-between gap-3',
  info: 'text-xs text-slate-warm',
  prev: 'inline-flex items-center gap-1.5 px-3 py-2 rounded-item border text-sm font-medium transition-[color,background-color,border-color] duration-150 border-panel-border bg-panel text-ivory-muted cursor-pointer hover:bg-wash hover:text-ivory',
  next: 'inline-flex items-center gap-1.5 px-3 py-2 rounded-item border text-sm font-medium transition-[color,background-color,border-color] duration-150 border-panel-border bg-panel text-ivory-muted cursor-pointer hover:bg-wash hover:text-ivory',
  page: [
    'inline-flex items-center justify-center h-9 w-9 rounded-item border text-sm font-medium transition-[color,background-color,border-color] duration-150',
    'border-panel-border bg-panel text-ivory-muted cursor-pointer',
    'hover:bg-wash hover:text-ivory hover:border-panel-border-strong',
  ].join(' '),
  current: 'border-silver bg-silver text-base-deep hover:bg-silver hover:text-base-deep',
  dots: 'inline-flex items-center justify-center h-9 w-9 text-sm text-slate-warm select-none',
  disabledPrev: 'opacity-45 cursor-not-allowed pointer-events-none',
  disabledNext: 'opacity-45 cursor-not-allowed pointer-events-none',
}

/**
 * Пагинация: композиция пресета (корень + кнопки + текущая + многоточие +
 * счётчик) + тема уровня 2 + pt-секции. Состояния disabled применяются в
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
  const preset = paginationPreset
  const theme = skTheme().pagination
  return {
    root: { class: twMerge(preset.root, theme?.root, pt?.root?.class), style: pt?.root?.style },
    prev: { class: twMerge(preset.prev, theme?.prev, pt?.prev?.class), style: pt?.prev?.style },
    next: { class: twMerge(preset.next, theme?.next, pt?.next?.class), style: pt?.next?.style },
    page: { class: twMerge(preset.page, theme?.page, pt?.page?.class), style: pt?.page?.style },
    current: { class: twMerge(preset.page, preset.current, theme?.current, pt?.current?.class), style: pt?.current?.style },
    dots: { class: twMerge(preset.dots, theme?.dots, pt?.dots?.class), style: pt?.dots?.style },
    info: { class: twMerge(preset.info, theme?.info, pt?.info?.class), style: pt?.info?.style },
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
}

/**
 * Пресет табов: горизонтальный бар с кнопками-вкладками, нижняя граница бара,
 * активная вкладка выделена (нижняя линия-индикатор не нужен — цвет текста +
 * жирность, как в существующих пресетах). Автоскролл к активному табу и стрелки
 * переполнения — поведение SkTabs, не пресет. Панели — стек под баром.
 */
export const tabsPreset = {
  root: 'flex flex-col',
  bar: 'relative border-b border-panel-border',
  tabList: 'flex items-center gap-1 overflow-x-auto overflow-y-hidden scrollbar-none',
  tab: [
    'flex-shrink-0 px-4 py-2.5 text-sm font-medium transition-colors duration-150',
    'border-b-2 -mb-px whitespace-nowrap select-none cursor-pointer',
    'text-slate-warm border-transparent hover:text-ivory',
  ].join(' '),
  tabActive: 'text-ivory border-silver',
  indicator: 'absolute bottom-0 left-0 h-px w-full bg-silver',
  panels: 'mt-4 min-h-0',
  panel: 'outline-none',
  disabled: 'opacity-45 cursor-not-allowed pointer-events-none',
}

/**
 * Табы: композиция пресета (корень + бар + список + вкладка + активная +
 * индикатор + панели + панель) + тема уровня 2 + pt-секции.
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
  disabled: { class: string }
} {
  warnPtShape('SkTabs', pt)
  const preset = tabsPreset
  const theme = skTheme().tabs
  return {
    root: { class: twMerge(preset.root, theme?.root, pt?.root?.class), style: pt?.root?.style },
    bar: { class: twMerge(preset.bar, theme?.bar, pt?.bar?.class), style: pt?.bar?.style },
    tabList: { class: twMerge(preset.tabList, theme?.tabList, pt?.tabList?.class), style: pt?.tabList?.style },
    tab: { class: twMerge(preset.tab, theme?.tab, pt?.tab?.class), style: pt?.tab?.style },
    tabActive: { class: twMerge(preset.tabActive, theme?.tabActive, pt?.tabActive?.class), style: pt?.tabActive?.style },
    indicator: { class: twMerge(preset.indicator, theme?.indicator, pt?.indicator?.class), style: pt?.indicator?.style },
    panels: { class: twMerge(preset.panels, theme?.panels, pt?.panels?.class), style: pt?.panels?.style },
    panel: { class: twMerge(preset.panel, theme?.panel, pt?.panel?.class), style: pt?.panel?.style },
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
 * Пресет поповера: панель телепортируется в body, позиционируется fixed у
 * триггера — не обрезается overflow родителя. В отличие от тултипа панель
 * интерактивная (pointer-events-auto): содержимое слота можно читать и
 * кликать. Фон панели сплошной (base-deep), стрелка его повторяет. Анимация
 * только transform (translate + scale), без opacity — текст читаем в любой
 * момент. Слой z-[9985]: выше тултипа (9980), ниже тостера (9990).
 */
export const popoverPreset = {
  root: 'relative inline-flex max-w-full',
  panel: 'fixed z-[9985] flex w-fit min-w-[200px] max-w-[360px] flex-col rounded-control border border-panel-border bg-base-deep p-4 pointer-events-auto shadow-[0_8px_30px_var(--color-shadow)]',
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
  warnPtShape('SkPopover', pt)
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
  toast: 'pointer-events-auto flex items-start gap-3 rounded-control border border-panel-border bg-base-deep p-3.5 shadow-[0_8px_30px_var(--color-shadow)]',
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
  warnPtShape('SkToaster', pt)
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
  backdrop: 'fixed inset-0 z-[7990] bg-backdrop backdrop-blur-[2px]',
  panelWrapper: 'pointer-events-none fixed inset-0 z-[8000] flex items-center justify-center p-4',
  panel: 'pointer-events-auto relative w-full max-w-md rounded-panel border border-panel-border bg-panel-overlay p-6 shadow-[0_24px_80px_var(--color-shadow-strong)]',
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
  warnPtShape('SkConfirmDialog', pt)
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
}

/**
 * Пресет диалога: та же пара слоёв, что у подтверждения — затемнение 7990,
 * обёртка-центровщик 8000, выше шапки сайта (600), ниже тостера (9990).
 * Панель — колонка: шапка (заголовок и крестик) закреплена сверху, область
 * контента скроллится по вертикали, если содержимое не влезает во вьюпорт;
 * по горизонтали контент подрезается (clip) — кнопки при наведении растут
 * на 2% и без подрезки создавали бы горизонтальную прокрутку у правого
 * края. Анимации: панель — transform (scale), затемнение — фейд.
 * Обёртка-центровщик — служебная, вне pt. Ширины в пресете нет: её задаёт
 * проп maxWidth (по умолчанию max-w-2xl), а перебивает секция panel.
 */
export const dialogPreset = {
  backdrop: 'fixed inset-0 z-[7990] bg-backdrop backdrop-blur-[2px]',
  panelWrapper: 'pointer-events-none fixed inset-0 z-[8000] flex items-center justify-center p-4',
  panel: 'pointer-events-auto relative flex max-h-full w-full flex-col rounded-panel border border-panel-border bg-panel-overlay p-6 shadow-[0_24px_80px_var(--color-shadow-strong)]',
  title: 'pr-10 mb-4 text-lg font-semibold text-ivory',
  close: 'absolute top-4 right-4 flex h-6 w-6 cursor-pointer items-center justify-center text-slate-warm transition-colors duration-200 hover:text-ivory',
  content: 'min-h-0 flex-1 overflow-y-auto overflow-x-clip',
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
 * Диалог: пресет + ширина из пропа maxWidth + тема уровня 2 + pt-секции.
 * Ширина подставляется в панель после пресета и до темы с pt — поэтому
 * maxWidth заменяет пресетную ширину, а тема и pt перебивают maxWidth.
 * Динамических состояний нет — секции собираются одинаково при каждом вызове.
 */
export function resolveDialogPt(pt?: SkDialogPt, maxWidth = 'max-w-2xl'): {
  backdrop: { class: string; style?: Record<string, string> }
  wrapper: { class: string }
  panel: { class: string; style?: Record<string, string> }
  title: { class: string; style?: Record<string, string> }
  close: { class: string; style?: Record<string, string> }
  content: { class: string; style?: Record<string, string> }
  transition: {
    backdrop: { enterActive: string; enterFrom: string; enterTo: string; leaveActive: string; leaveFrom: string; leaveTo: string }
    panel: { enterActive: string; enterFrom: string; enterTo: string; leaveActive: string; leaveFrom: string; leaveTo: string }
  }
} {
  warnPtShape('SkDialog', pt)
  const preset = dialogPreset
  const theme = skTheme().dialog
  return {
    backdrop: {
      class: twMerge(preset.backdrop, theme?.backdrop, pt?.backdrop?.class),
      style: pt?.backdrop?.style,
    },
    wrapper: {
      class: twMerge(preset.panelWrapper),
    },
    panel: {
      class: twMerge(preset.panel, maxWidth, theme?.panel, pt?.panel?.class),
      style: pt?.panel?.style,
    },
    title: {
      class: twMerge(preset.title, theme?.title, pt?.title?.class),
      style: pt?.title?.style,
    },
    close: {
      class: twMerge(preset.close, theme?.close, pt?.close?.class),
      style: pt?.close?.style,
    },
    content: {
      class: twMerge(preset.content, theme?.content, pt?.content?.class),
      style: pt?.content?.style,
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
  panel: 'fixed z-[9980] flex max-w-[240px] items-center gap-2 rounded-item border border-panel-border bg-base-deep px-3 py-1.5 text-xs pointer-events-none shadow-[0_8px_30px_var(--color-shadow)]',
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
  warnPtShape('SkTooltip', pt)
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
  warnPtShape('SkButton', pt)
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

/* ─────────────── SkLabel ─────────────── */

export interface SkLabelPt {
  /** Сама метка &lt;label&gt; */
  root?: SkPtSection
}

/**
 * Пресет метки поля: нативный &lt;label&gt;, мелкий приглушённый текст над
 * полем (block + mb-1.5 — метка живёт в потоке формы, поле идёт следующей
 * строкой). Состояний нет: текст приходит слотом, атрибут for и прочие
 * нативные атрибуты проходят через $attrs на &lt;label&gt;.
 */
export const labelPreset = {
  root: 'block text-xs font-medium text-slate-warm mb-1.5',
}

/**
 * Метка: композиция пресета + тема уровня 2 + pt-секция root. Состояния
 * нет — классы собираются одинаково при каждом вызове.
 */
export function resolveLabelPt(pt?: SkLabelPt): {
  root: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkLabel', pt)
  const preset = labelPreset
  const theme = skTheme().label
  return {
    root: {
      class: twMerge(preset.root, theme?.root, pt?.root?.class),
      style: pt?.root?.style,
    },
  }
}

/* ─────────────── SkColorPicker ─────────────── */

export interface SkColorPickerPt {
  /** Внешний корень: держит позицию подписи и растяжение */
  root?: SkPtSection
  /** Строка: свотч + значение */
  wrapper?: SkPtSection
  /** Нативный input[type=color] (свотч) */
  swatch?: SkPtSection
  /** Текст hex-значения справа */
  value?: SkPtSection
  /** Подпись поля */
  label?: SkPtSection
}

/**
 * Пресет поля выбора цвета: нативный input[type=color] в обводке поля
 * ввода (та же геометрия: rounded-control, border-panel-border, тёмный
 * полупрозрачный фон) + текст hex-значения справа. Цвет — данные: для
 * настроек, где цвет — значение, а не интерьер. Состояний нет.
 * Корень держит подпись (позиции) и растяжение, wrapper — саму строку
 * «свотч + значение»; без подписи вид прежний.
 */
export const colorPickerPreset = {
  root: 'flex items-center gap-2 select-none',
  wrapper: 'flex items-center gap-2',
  swatch: 'h-9 w-16 rounded-control border border-panel-border bg-panel p-1 cursor-pointer',
  value: 'min-w-0 font-mono text-xs text-slate-warm',
  label: 'text-sm text-ivory',
  stretchRoot: 'w-full',
  positions: {
    right: 'flex-row',
    left: 'flex-row-reverse',
    top: 'flex-col-reverse items-start',
    bottom: 'flex-col items-start',
  },
}

/**
 * Поле выбора цвета: композиция пресета + тема уровня 2 + pt-секции.
 * Состояний нет — секции собираются одинаково при каждом вызове.
 */
export function resolveColorPickerPt(
  state: { labelPosition?: SkLabelPosition; stretch?: boolean } = {},
  pt?: SkColorPickerPt,
): {
  root: { class: string; style?: Record<string, string> }
  wrapper: { class: string; style?: Record<string, string> }
  swatch: { class: string; style?: Record<string, string> }
  value: { class: string; style?: Record<string, string> }
  label: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkColorPicker', pt)
  const preset = colorPickerPreset
  const theme = skTheme().colorPicker
  const position = state.labelPosition ?? 'right'
  return {
    root: {
      class: twMerge(
        [preset.root, preset.positions[position], state.stretch ? preset.stretchRoot : ''].filter(Boolean).join(' '),
        theme?.root,
        pt?.root?.class,
      ),
      style: pt?.root?.style,
    },
    wrapper: {
      class: twMerge(preset.wrapper, theme?.wrapper, pt?.wrapper?.class),
      style: pt?.wrapper?.style,
    },
    swatch: {
      class: twMerge(preset.swatch, theme?.swatch, pt?.swatch?.class),
      style: pt?.swatch?.style,
    },
    value: {
      class: twMerge(preset.value, theme?.value, pt?.value?.class),
      style: pt?.value?.style,
    },
    label: {
      class: twMerge(preset.label, theme?.label, pt?.label?.class),
      style: pt?.label?.style,
    },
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
 * Пресет календаря: поле в геометрии inputPreset (та же рамка и высота),
 * панель телепортируется в body и рисуется как стеклянная карточка —
 * тот же слой z-[110], что у панели select. Сетка — всегда 6 строк:
 * высота панели не прыгает при перелистывании месяцев. Выбранный день —
 * серебром (как выбранная опция select), сегодня — приглушённая подложка,
 * дни соседних месяцев — блёклые.
 */
export const datePickerPreset = {
  root: 'relative inline-flex items-center gap-2 select-none',
  wrapper: {
    base: 'relative inline-flex min-w-[200px]',
    stretchRow: 'flex-1 min-w-0',
    stretchCol: 'w-full',
  },
  field: {
    base: 'relative flex w-full items-center gap-2 rounded-control border bg-panel px-3.5 py-2.5 transition-colors duration-200',
    normal: 'border-panel-border focus-within:border-silver',
    disabled: 'opacity-45 cursor-not-allowed',
  },
  input: 'min-w-0 flex-1 cursor-pointer bg-transparent text-sm text-ivory placeholder:text-slate-warm focus:outline-none',
  panel: 'fixed z-[110] w-[264px] rounded-control border border-panel-border bg-panel-overlay p-3 shadow-[0_8px_30px_var(--color-shadow)] select-none',
  nav: 'mb-2 flex items-center gap-1',
  navButton: 'flex h-6 w-6 cursor-pointer items-center justify-center rounded-item text-slate-warm transition-colors duration-150 hover:bg-wash hover:text-ivory',
  monthLabel: 'flex-1 text-center text-sm font-medium text-ivory',
  weekDay: 'py-1 text-center text-xs text-slate-warm',
  grid: 'grid grid-cols-7 gap-1',
  day: {
    base: 'mx-auto flex h-7 w-7 cursor-pointer items-center justify-center rounded-item text-sm transition-colors duration-150',
    idle: 'text-ivory hover:bg-wash',
    muted: 'text-ivory-faint hover:bg-wash',
    today: 'bg-wash-strong text-ivory hover:bg-wash-heavy',
    selected: 'bg-silver text-base-deep hover:bg-silver',
  },
  label: 'text-sm text-ivory',
  stretchRoot: 'w-full',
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
 * Календарь: композиция пресета (корень с подписью + обёртка ширины + поле +
 * активное состояние) + тема уровня 2 + pt-секции. Панель и дни собирают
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
  const preset = datePickerPreset
  const theme = skTheme().datePicker
  const position = state.labelPosition ?? 'right'
  const inColumn = position === 'top' || position === 'bottom'
  // Полная ширина — поведение по умолчанию; боковая подпись сжимает поле
  // до естественной, stretch возвращает полную ширину (в строке — flex-1)
  const wide = !state.hasLabel || inColumn
  return {
    root: {
      class: twMerge(
        [preset.root, preset.positions[position], wide || state.stretch ? preset.stretchRoot : ''].filter(Boolean).join(' '),
        theme?.root,
        pt?.root?.class,
      ),
      style: pt?.root?.style,
    },
    wrapper: {
      class: twMerge(
        [
          preset.wrapper.base,
          wide ? preset.wrapper.stretchCol : state.stretch ? preset.wrapper.stretchRow : '',
        ].filter(Boolean).join(' '),
        theme?.wrapper,
        pt?.wrapper?.class,
      ),
      style: pt?.wrapper?.style,
    },
    field: {
      class: twMerge(
        [preset.field.base, state.disabled ? preset.field.disabled : preset.field.normal].filter(Boolean).join(' '),
        theme?.field,
        pt?.field?.class,
      ),
      style: pt?.field?.style,
    },
    input: {
      class: twMerge(preset.input, theme?.input, pt?.input?.class),
      style: pt?.input?.style,
    },
    panel: {
      class: twMerge(preset.panel, theme?.panel, pt?.panel?.class),
      style: pt?.panel?.style,
    },
    navButton: {
      class: twMerge(preset.navButton, theme?.navButton, pt?.navButton?.class),
      style: pt?.navButton?.style,
    },
    monthLabel: {
      class: twMerge(preset.monthLabel, theme?.monthLabel, pt?.monthLabel?.class),
      style: pt?.monthLabel?.style,
    },
    weekDay: {
      class: twMerge(preset.weekDay, theme?.weekDay, pt?.weekDay?.class),
      style: pt?.weekDay?.style,
    },
    label: {
      class: twMerge(preset.label, theme?.label, pt?.label?.class),
      style: pt?.label?.style,
    },
    transition: preset.transition,
  }
}

/**
 * День календаря: база + одно из состояний (selected сильнее today, оба
 * сильнее muted) + тема уровня 2 (секция day) + pt-секция day.
 */
export function resolveDatePickerDay(
  state: { selected?: boolean; today?: boolean; muted?: boolean },
  pt?: SkDatePickerPt,
): { class: string; style?: Record<string, string> } {
  const preset = datePickerPreset.day
  const theme = skTheme().datePicker
  const tone = state.selected ? preset.selected : state.today ? preset.today : state.muted ? preset.muted : preset.idle
  return {
    class: twMerge(preset.base, tone, theme?.day, pt?.day?.class),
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
 * Пресет выбора времени: поле в геометрии inputPreset, панель телепортируется
 * в body — тот же слой z-[110], что у панели select и календаря. Два колеса:
 * строка значения — 36px (константа ITEM_HEIGHT в компоненте обязана совпадать
 * с высотой строки, снап считает по ней), центральная полоса выделяет
 * выбранный слот, края колеса гасят градиентом в цвет панели. Активная строка
 * — серебром, соседние — приглушённо.
 */
export const timePickerPreset = {
  root: 'relative inline-flex items-center gap-2 select-none',
  wrapper: {
    base: 'relative inline-flex min-w-[200px]',
    stretchRow: 'flex-1 min-w-0',
    stretchCol: 'w-full',
  },
  field: {
    base: 'relative flex w-full items-center gap-2 rounded-control border bg-panel px-3.5 py-2.5 transition-colors duration-200',
    normal: 'border-panel-border focus-within:border-silver',
    disabled: 'opacity-45 cursor-not-allowed',
  },
  input: 'min-w-0 flex-1 cursor-pointer bg-transparent text-sm text-ivory placeholder:text-slate-warm focus:outline-none',
  panel: 'fixed z-[110] flex gap-2 rounded-control border border-panel-border bg-panel-overlay p-2 shadow-[0_8px_30px_var(--color-shadow)] select-none',
  wheel: 'relative w-14',
  band: 'pointer-events-none absolute inset-x-0 z-10 border-y border-panel-border bg-wash',
  fadeTop: 'pointer-events-none absolute inset-x-0 top-0 z-20 h-1/4 bg-gradient-to-b from-base-deep to-transparent',
  fadeBottom: 'pointer-events-none absolute inset-x-0 bottom-0 z-20 h-1/4 bg-gradient-to-t from-base-deep to-transparent',
  scroll: 'scrollbar-hide h-full snap-y snap-mandatory overflow-y-auto',
  separator: 'flex items-center text-sm text-slate-warm',
  row: {
    base: 'flex h-9 snap-center cursor-pointer items-center justify-center text-sm transition-colors duration-150',
    idle: 'text-ivory-muted hover:text-ivory',
    active: 'font-semibold text-silver',
  },
  label: 'text-sm text-ivory',
  stretchRoot: 'w-full',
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
 * Время: композиция пресета (корень с подписью + обёртка ширины + поле +
 * активное состояние) + тема уровня 2 + pt-секции. Строки колёс собирает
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
  const preset = timePickerPreset
  const theme = skTheme().timePicker
  const position = state.labelPosition ?? 'right'
  const inColumn = position === 'top' || position === 'bottom'
  // Полная ширина — поведение по умолчанию; боковая подпись сжимает поле
  // до естественной, stretch возвращает полную ширину (в строке — flex-1)
  const wide = !state.hasLabel || inColumn
  return {
    root: {
      class: twMerge(
        [preset.root, preset.positions[position], wide || state.stretch ? preset.stretchRoot : ''].filter(Boolean).join(' '),
        theme?.root,
        pt?.root?.class,
      ),
      style: pt?.root?.style,
    },
    wrapper: {
      class: twMerge(
        [
          preset.wrapper.base,
          wide ? preset.wrapper.stretchCol : state.stretch ? preset.wrapper.stretchRow : '',
        ].filter(Boolean).join(' '),
        theme?.wrapper,
        pt?.wrapper?.class,
      ),
      style: pt?.wrapper?.style,
    },
    field: {
      class: twMerge(
        [preset.field.base, state.disabled ? preset.field.disabled : preset.field.normal].filter(Boolean).join(' '),
        theme?.field,
        pt?.field?.class,
      ),
      style: pt?.field?.style,
    },
    input: {
      class: twMerge(preset.input, theme?.input, pt?.input?.class),
      style: pt?.input?.style,
    },
    panel: {
      class: twMerge(preset.panel, theme?.panel, pt?.panel?.class),
      style: pt?.panel?.style,
    },
    wheel: {
      class: twMerge(preset.wheel, theme?.wheel, pt?.wheel?.class),
      style: pt?.wheel?.style,
    },
    band: {
      class: twMerge(preset.band, theme?.band, pt?.band?.class),
      style: pt?.band?.style,
    },
    separator: {
      class: twMerge(preset.separator, theme?.separator, pt?.separator?.class),
      style: pt?.separator?.style,
    },
    label: {
      class: twMerge(preset.label, theme?.label, pt?.label?.class),
      style: pt?.label?.style,
    },
    transition: preset.transition,
  }
}

/**
 * Строка колеса: база + активный или обычный тон + тема уровня 2 (секция row)
 * + pt-секция row.
 */
export function resolveTimePickerRow(
  state: { active?: boolean },
  pt?: SkTimePickerPt,
): { class: string; style?: Record<string, string> } {
  const preset = timePickerPreset.row
  const theme = skTheme().timePicker
  return {
    class: twMerge(preset.base, state.active ? preset.active : preset.idle, theme?.row, pt?.row?.class),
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
 * Пресет рабочего календаря: сетка месяца с точками на рабочих днях.
 * Выбранный день — серебром (как выбранная опция select), сегодня —
 * приглушённая подложка, дни соседних месяцев — блёклые и не кликабельные.
 * Точка рабочего дня — серебряная под числом; на выбранном дне она
 * перекрашивается в тёмный (bg-silver под ней), чтобы не потерялась.
 */
export const workCalendarPreset = {
  root: 'select-none',
  title: 'mb-2 text-sm font-medium text-ivory-muted',
  header: 'mb-2 flex items-center justify-between',
  navButton: 'flex h-8 w-8 cursor-pointer items-center justify-center rounded-item text-slate-warm transition-colors duration-150 hover:bg-wash hover:text-ivory',
  label: 'text-sm font-medium text-ivory',
  weekDay: 'py-1 text-center text-xs text-slate-warm',
  grid: 'grid grid-cols-7 gap-1',
  day: {
    base: 'relative mx-auto flex h-8 w-8 cursor-pointer items-center justify-center rounded-item text-sm transition-colors duration-150',
    idle: 'text-ivory hover:bg-wash',
    muted: 'cursor-default text-ivory-faint',
    today: 'bg-wash-strong text-ivory hover:bg-wash-heavy',
    selected: 'bg-silver text-base-deep hover:bg-silver',
  },
  dot: {
    base: 'absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-silver',
    onSelected: 'bg-base-deep',
  },
}

/**
 * Рабочий календарь: композиция пресета + тема уровня 2 + pt-секции.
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
  const preset = workCalendarPreset
  const theme = skTheme().workCalendar
  return {
    root: {
      class: twMerge(preset.root, theme?.root, pt?.root?.class),
      style: pt?.root?.style,
    },
    title: {
      class: twMerge(preset.title, theme?.title, pt?.title?.class),
      style: pt?.title?.style,
    },
    navButton: {
      class: twMerge(preset.navButton, theme?.navButton, pt?.navButton?.class),
      style: pt?.navButton?.style,
    },
    label: {
      class: twMerge(preset.label, theme?.label, pt?.label?.class),
      style: pt?.label?.style,
    },
    weekDay: {
      class: twMerge(preset.weekDay, theme?.weekDay, pt?.weekDay?.class),
      style: pt?.weekDay?.style,
    },
  }
}

/**
 * День рабочего календаря: база + одно из состояний (selected сильнее
 * today, оба сильнее muted) + тема уровня 2 (секция day) + pt-секция day.
 * Точка рабочего дня возвращается рядом: на выбранном дне она тёмная,
 * чтобы читалась на серебряной подложке.
 */
export function resolveWorkCalendarDay(
  state: { selected?: boolean; today?: boolean; muted?: boolean; working?: boolean },
  pt?: SkWorkCalendarPt,
): { class: string; style?: Record<string, string>; dot: { class: string; style?: Record<string, string> } } {
  const preset = workCalendarPreset.day
  const dotPreset = workCalendarPreset.dot
  const theme = skTheme().workCalendar
  const tone = state.selected ? preset.selected : state.today ? preset.today : state.muted ? preset.muted : preset.idle
  return {
    class: twMerge(preset.base, tone, theme?.day, pt?.day?.class),
    style: pt?.day?.style,
    dot: {
      class: twMerge(dotPreset.base, state.selected ? dotPreset.onSelected : '', theme?.dot, pt?.dot?.class),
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
 * Пресет навбара: одна строка «бренд — пункты — действия» (justify-between),
 * пункты — компактные элементы с подложкой wash на hover и активности.
 * Позиционирование и шкурка полосы (sticky/fixed, фон, блюр, рамка) — за
 * потребителем через pt root: у сайта и админки они разные. Наполнение зон —
 * слоты start/end, пункты — items.
 */
export const navbarPreset = {
  root: 'flex w-full items-center justify-between gap-6',
  start: 'flex min-w-0 items-center gap-3',
  list: 'flex items-center gap-1',
  item: [
    'flex items-center gap-2 whitespace-nowrap rounded-control px-3 py-2',
    'text-sm font-medium text-slate-warm select-none cursor-pointer',
    'transition-colors duration-150 hover:bg-wash-soft hover:text-ivory',
  ].join(' '),
  itemActive: 'bg-wash text-ivory',
  itemIcon: 'text-[14px] shrink-0',
  end: 'flex items-center gap-3',
  disabled: 'opacity-45 cursor-not-allowed pointer-events-none',
}

/**
 * Пресет бокового меню: вертикальные группы с заголовками-капсом, пункты —
 * строки с подложкой wash на hover и активности. Ширина и позиционирование
 * (sticky, своя прокрутка) — за потребителем через pt root.
 */
export const sideNavPreset = {
  root: 'flex flex-col gap-6',
  group: 'flex flex-col',
  groupTitle: 'mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-warm opacity-60 select-none',
  list: 'flex flex-col gap-0.5',
  item: [
    'flex items-center gap-2.5 whitespace-nowrap rounded-item px-3 py-2',
    'text-sm text-slate-warm select-none cursor-pointer',
    'transition-colors duration-150 hover:bg-wash-soft hover:text-ivory',
  ].join(' '),
  itemActive: 'bg-wash text-ivory',
  itemIcon: 'text-[14px] shrink-0',
  disabled: 'opacity-45 cursor-not-allowed pointer-events-none',
}

/**
 * Пресет крошек: строка «предок / … / текущая». Разделитель — шеврон
 * chevronRight из реестра SkIcon (замена — слот separator). Последний пункт —
 * текущая страница: не ссылка, читается ярче предков. Свёрнутая середина
 * (maxItems) — кнопка «…», клик разворачивает: поведение SkBreadcrumbs,
 * не пресет.
 */
export const breadcrumbsPreset = {
  root: 'flex items-center text-sm',
  list: 'flex flex-wrap items-center gap-1',
  item: 'rounded-item px-1.5 py-0.5 text-slate-warm transition-colors duration-150 select-none',
  itemLink: 'cursor-pointer hover:text-ivory hover:underline underline-offset-2',
  current: 'text-ivory-muted cursor-default',
  separator: 'text-slate-warm opacity-60 shrink-0',
  overflow: 'rounded-item px-1.5 py-0.5 text-slate-warm select-none cursor-pointer transition-colors duration-150 hover:bg-wash-soft hover:text-ivory',
}

/**
 * Навбар: композиция пресета (корень + зоны + пункт + активный + иконка)
 * + тема уровня 2 + pt-секции. Динамических состояний нет — активность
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
  const preset = navbarPreset
  const theme = skTheme().navbar
  return {
    root: { class: twMerge(preset.root, theme?.root, pt?.root?.class), style: pt?.root?.style },
    start: { class: twMerge(preset.start, theme?.start, pt?.start?.class), style: pt?.start?.style },
    list: { class: twMerge(preset.list, theme?.list, pt?.list?.class), style: pt?.list?.style },
    item: { class: twMerge(preset.item, theme?.item, pt?.item?.class), style: pt?.item?.style },
    itemActive: { class: twMerge(preset.itemActive, theme?.itemActive, pt?.itemActive?.class), style: pt?.itemActive?.style },
    itemIcon: { class: twMerge(preset.itemIcon, theme?.itemIcon, pt?.itemIcon?.class), style: pt?.itemIcon?.style },
    end: { class: twMerge(preset.end, theme?.end, pt?.end?.class), style: pt?.end?.style },
    disabled: { class: preset.disabled },
  }
}

/**
 * Боковое меню: композиция пресета (корень + группа + заголовок + пункт +
 * активный + иконка) + тема уровня 2 + pt-секции. Динамических состояний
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
  const preset = sideNavPreset
  const theme = skTheme().sideNav
  return {
    root: { class: twMerge(preset.root, theme?.root, pt?.root?.class), style: pt?.root?.style },
    group: { class: twMerge(preset.group, theme?.group, pt?.group?.class), style: pt?.group?.style },
    groupTitle: { class: twMerge(preset.groupTitle, theme?.groupTitle, pt?.groupTitle?.class), style: pt?.groupTitle?.style },
    list: { class: twMerge(preset.list, theme?.list, pt?.list?.class), style: pt?.list?.style },
    item: { class: twMerge(preset.item, theme?.item, pt?.item?.class), style: pt?.item?.style },
    itemActive: { class: twMerge(preset.itemActive, theme?.itemActive, pt?.itemActive?.class), style: pt?.itemActive?.style },
    itemIcon: { class: twMerge(preset.itemIcon, theme?.itemIcon, pt?.itemIcon?.class), style: pt?.itemIcon?.style },
    disabled: { class: preset.disabled },
  }
}

/**
 * Крошки: композиция пресета (корень + список + пункт + ссылка + текущий +
 * разделитель + «…») + тема уровня 2 + pt-секции. Динамических состояний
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
  const preset = breadcrumbsPreset
  const theme = skTheme().breadcrumbs
  return {
    root: { class: twMerge(preset.root, theme?.root, pt?.root?.class), style: pt?.root?.style },
    list: { class: twMerge(preset.list, theme?.list, pt?.list?.class), style: pt?.list?.style },
    item: { class: twMerge(preset.item, theme?.item, pt?.item?.class), style: pt?.item?.style },
    itemLink: { class: twMerge(preset.itemLink, theme?.itemLink, pt?.itemLink?.class), style: pt?.itemLink?.style },
    current: { class: twMerge(preset.current, theme?.current, pt?.current?.class), style: pt?.current?.style },
    separator: { class: twMerge(preset.separator, theme?.separator, pt?.separator?.class), style: pt?.separator?.style },
    overflow: { class: twMerge(preset.overflow, theme?.overflow, pt?.overflow?.class), style: pt?.overflow?.style },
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
 * Пресет шагов: горизонтальная лента «круг — линия — круг». Состояния
 * (завершён / текущий / предстоящий) считает SkSteps по индексам
 * относительно modelValue: завершённому рисует галочку check, текущему —
 * aria-current, предстоящему — номер. Активные секции применяются
 * в шаблоне по условию. Вертикальную ленту делает pt root (flex-col).
 */
export const stepsPreset = {
  root: 'flex w-full items-center',
  item: [
    'flex min-w-0 items-center gap-2.5 rounded-item px-2 py-1.5 text-left',
    'text-sm text-slate-warm select-none cursor-pointer',
    'transition-colors duration-150 hover:bg-wash-soft hover:text-ivory',
  ].join(' '),
  itemActive: 'text-ivory',
  marker: 'flex h-7 w-7 shrink-0 items-center justify-center rounded-pill border border-panel-border bg-panel text-[12px] font-medium',
  markerActive: 'border-silver bg-wash text-ivory',
  markerCompleted: 'border-panel-border-strong text-silver',
  label: 'truncate font-medium',
  description: 'truncate text-xs font-light text-slate-warm',
  connector: 'h-px min-w-4 flex-1 bg-panel-border',
  disabled: 'opacity-45 cursor-not-allowed pointer-events-none',
}

/**
 * Шаги: композиция пресета (корень + шаг + маркер + его состояния + тексты +
 * линия) + тема уровня 2 + pt-секции. Состояния — не данные шага: их считает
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
  const preset = stepsPreset
  const theme = skTheme().steps
  return {
    root: { class: twMerge(preset.root, theme?.root, pt?.root?.class), style: pt?.root?.style },
    item: { class: twMerge(preset.item, theme?.item, pt?.item?.class), style: pt?.item?.style },
    itemActive: { class: twMerge(preset.itemActive, theme?.itemActive, pt?.itemActive?.class), style: pt?.itemActive?.style },
    marker: { class: twMerge(preset.marker, theme?.marker, pt?.marker?.class), style: pt?.marker?.style },
    markerActive: { class: twMerge(preset.markerActive, theme?.markerActive, pt?.markerActive?.class), style: pt?.markerActive?.style },
    markerCompleted: { class: twMerge(preset.markerCompleted, theme?.markerCompleted, pt?.markerCompleted?.class), style: pt?.markerCompleted?.style },
    label: { class: twMerge(preset.label, theme?.label, pt?.label?.class), style: pt?.label?.style },
    description: { class: twMerge(preset.description, theme?.description, pt?.description?.class), style: pt?.description?.style },
    connector: { class: twMerge(preset.connector, theme?.connector, pt?.connector?.class), style: pt?.connector?.style },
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
 * Пресет dropdown-меню: обёртка триггера, встроенная икон-кнопка с
 * многоточием, панель семейства select-панелей (телепорт в body, слой
 * popover 9985 — выше диалогов, ниже тостера) и пункты. Состояния пункта
 * (danger/disabled) — тоны внутри resolveDropdownMenuItem, отдельной
 * секции для них нет.
 */
export const dropdownMenuPreset = {
  root: 'relative inline-flex select-none',
  trigger:
    'flex h-9 w-9 items-center justify-center rounded-control text-slate-warm transition-colors duration-150 hover:bg-wash hover:text-ivory focus:outline-none',
  panel:
    'fixed z-[9985] min-w-[180px] rounded-control border border-panel-border bg-panel-overlay py-1 shadow-[0_8px_30px_var(--color-shadow)]',
  item: {
    base: 'flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors duration-150 cursor-pointer focus:outline-none',
    idle: 'text-ivory hover:bg-wash focus:bg-wash-strong',
    danger: 'text-error hover:bg-wash focus:bg-wash-strong',
  },
  itemIcon: 'text-[14px] shrink-0',
  itemLabel: 'min-w-0 flex-1 truncate',
  separator: 'my-1 h-px bg-panel-border',
  disabled: 'opacity-45 cursor-not-allowed',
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
 * Пункт меню: база + тон (danger красит текстом error) + тема уровня 2
 * (секция item) + pt-секция item; disabled приглушает поверх всего.
 */
export function resolveDropdownMenuItem(
  state: { danger?: boolean; disabled?: boolean },
  pt?: SkDropdownMenuPt,
): { class: string; style?: Record<string, string> } {
  const preset = dropdownMenuPreset.item
  const theme = skTheme().dropdownMenu
  const tone = state.danger ? preset.danger : preset.idle
  return {
    class: twMerge(preset.base, tone, theme?.item, pt?.item?.class, state.disabled ? dropdownMenuPreset.disabled : ''),
    style: pt?.item?.style,
  }
}

/**
 * DropdownMenu: композиция пресета (обёртка + встроенный триггер + панель +
 * иконка и текст пункта + разделитель) + тема уровня 2 + pt-секции.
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
  const preset = dropdownMenuPreset
  const theme = skTheme().dropdownMenu
  return {
    root: { class: twMerge(preset.root, theme?.root, pt?.root?.class), style: pt?.root?.style },
    trigger: { class: twMerge(preset.trigger, theme?.trigger, pt?.trigger?.class), style: pt?.trigger?.style },
    panel: { class: twMerge(preset.panel, theme?.panel, pt?.panel?.class), style: pt?.panel?.style },
    itemIcon: { class: twMerge(preset.itemIcon, theme?.itemIcon, pt?.itemIcon?.class), style: pt?.itemIcon?.style },
    itemLabel: { class: twMerge(preset.itemLabel, theme?.itemLabel, pt?.itemLabel?.class), style: pt?.itemLabel?.style },
    separator: { class: twMerge(preset.separator, theme?.separator, pt?.separator?.class), style: pt?.separator?.style },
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
 * Пресет оглавления: вертикальный список пунктов семейства sideNav —
 * строки с подложкой wash на hover и активности. Активный раздел считает
 * SkAnchor при прокрутке (scroll-spy) и на клике, itemActive применяется
 * в шаблоне по условию. Ширину и позиционирование (sticky-колонка) —
 * за потребителем через pt root.
 */
export const anchorPreset = {
  root: 'flex flex-col select-none',
  list: 'flex flex-col gap-0.5',
  item: [
    'flex items-center gap-2.5 whitespace-nowrap rounded-item px-3 py-1.5',
    'text-sm text-slate-warm cursor-pointer',
    'transition-colors duration-150 hover:bg-wash-soft hover:text-ivory',
  ].join(' '),
  itemActive: 'bg-wash text-ivory',
  itemIcon: 'text-[14px] shrink-0',
}

/**
 * Оглавление: композиция пресета (корень + список + пункт + активный +
 * иконка) + тема уровня 2 + pt-секции. Динамических состояний нет —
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
  const preset = anchorPreset
  const theme = skTheme().anchor
  return {
    root: { class: twMerge(preset.root, theme?.root, pt?.root?.class), style: pt?.root?.style },
    list: { class: twMerge(preset.list, theme?.list, pt?.list?.class), style: pt?.list?.style },
    item: { class: twMerge(preset.item, theme?.item, pt?.item?.class), style: pt?.item?.style },
    itemActive: { class: twMerge(preset.itemActive, theme?.itemActive, pt?.itemActive?.class), style: pt?.itemActive?.style },
    itemIcon: { class: twMerge(preset.itemIcon, theme?.itemIcon, pt?.itemIcon?.class), style: pt?.itemIcon?.style },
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
 * Пресет нижней навигационной полосы: сетка равных ячеек (auto-cols-fr),
 * в ячейке иконка над подписью. Полоса — панель с верхней рамкой и отступом
 * под жестовую полосу смартфона (safe-area-inset-bottom); позиционирование
 * (fixed, слой) — за потребителем через pt root. Активность держит
 * SkBottomNav (modelValue), itemActive применяется в шаблоне по условию.
 */
export const bottomNavPreset = {
  root: 'flex w-full select-none border-t border-panel-border bg-panel px-2 pt-1.5 pb-[env(safe-area-inset-bottom)]',
  list: 'grid w-full grid-flow-col auto-cols-fr gap-1',
  item: [
    'flex w-full flex-col items-center gap-1 rounded-control px-2 py-2',
    'text-[11px] font-medium text-slate-warm select-none cursor-pointer',
    'transition-colors duration-150 hover:bg-wash-soft hover:text-ivory',
  ].join(' '),
  itemActive: 'bg-wash text-ivory',
  itemIcon: 'text-[20px] shrink-0',
  disabled: 'opacity-45 cursor-not-allowed pointer-events-none',
}

/**
 * Нижняя полоса: композиция пресета (корень + сетка + пункт + активный +
 * иконка) + тема уровня 2 + pt-секции. Динамических состояний нет —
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
  const preset = bottomNavPreset
  const theme = skTheme().bottomNav
  return {
    root: { class: twMerge(preset.root, theme?.root, pt?.root?.class), style: pt?.root?.style },
    list: { class: twMerge(preset.list, theme?.list, pt?.list?.class), style: pt?.list?.style },
    item: { class: twMerge(preset.item, theme?.item, pt?.item?.class), style: pt?.item?.style },
    itemActive: { class: twMerge(preset.itemActive, theme?.itemActive, pt?.itemActive?.class), style: pt?.itemActive?.style },
    itemIcon: { class: twMerge(preset.itemIcon, theme?.itemIcon, pt?.itemIcon?.class), style: pt?.itemIcon?.style },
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
 * Пресет панели с оглавлением: оглавление слева фиксированной ширины,
 * справа блок со своей прокруткой — высоту блока ограничивает max-h-96,
 * поэтому панель крутится сама, а страница стоит на месте. Фокус с
 * клавиатуры подсвечивает блок кольцом внутрь — наружное срезалось бы
 * прокруткой. Свои ширину и высоту потребитель задаёт через pt anchor /
 * pt viewport.
 */
export const anchorPanelPreset = {
  root: 'flex items-start gap-4',
  anchor: 'w-56 shrink-0',
  viewport:
    'min-w-0 flex-1 max-h-96 overflow-y-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-silver',
}

/**
 * Панель с оглавлением: композиция пресета (корень + колонка оглавления +
 * прокручиваемый блок) + тема уровня 2 + pt-секции. Прокрутку, подсветку
 * и клик держит встроенный SkAnchor.
 */
export function resolveAnchorPanelPt(pt?: SkAnchorPanelPt): {
  root: { class: string; style?: Record<string, string> }
  anchor: { class: string; style?: Record<string, string> }
  viewport: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkAnchorPanel', pt)
  const preset = anchorPanelPreset
  const theme = skTheme().anchorPanel
  return {
    root: { class: twMerge(preset.root, theme?.root, pt?.root?.class), style: pt?.root?.style },
    anchor: { class: twMerge(preset.anchor, theme?.anchor, pt?.anchor?.class), style: pt?.anchor?.style },
    viewport: { class: twMerge(preset.viewport, theme?.viewport, pt?.viewport?.class), style: pt?.viewport?.style },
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
 * Пресет пейджера: две карточки-цели по краям ряда (justify-between),
 * prev прижата влево, next вправо с зеркальным выравниванием текста.
 * Карточка — панель с рамкой и wash-подложкой на hover. Активного пункта
 * нет — обе цели «не здесь», поэтому состояние в resolve не собирается.
 */
export const pagerPreset = {
  root: 'flex items-stretch justify-between gap-3',
  prev: [
    'inline-flex min-w-0 flex-col items-start gap-1 rounded-control border px-4 py-3 text-left',
    'border-panel-border bg-panel cursor-pointer',
    'transition-colors duration-150 hover:bg-wash',
  ].join(' '),
  next: [
    'inline-flex min-w-0 flex-col items-end gap-1 rounded-control border px-4 py-3 text-right',
    'border-panel-border bg-panel cursor-pointer',
    'transition-colors duration-150 hover:bg-wash',
  ].join(' '),
  hint: 'inline-flex items-center gap-1 text-xs text-slate-warm',
  label: 'text-sm font-medium text-ivory',
  arrow: 'text-[14px] shrink-0',
  disabled: 'opacity-45 cursor-not-allowed pointer-events-none',
}

/**
 * Пейджер: композиция пресета (корень + карточки + подписи + шеврон)
 * + тема уровня 2 + pt-секции. Динамических состояний нет — активного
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
  const preset = pagerPreset
  const theme = skTheme().pager
  return {
    root: { class: twMerge(preset.root, theme?.root, pt?.root?.class), style: pt?.root?.style },
    prev: { class: twMerge(preset.prev, theme?.prev, pt?.prev?.class), style: pt?.prev?.style },
    next: { class: twMerge(preset.next, theme?.next, pt?.next?.class), style: pt?.next?.style },
    hint: { class: twMerge(preset.hint, theme?.hint, pt?.hint?.class), style: pt?.hint?.style },
    label: { class: twMerge(preset.label, theme?.label, pt?.label?.class), style: pt?.label?.style },
    arrow: { class: twMerge(preset.arrow, theme?.arrow, pt?.arrow?.class), style: pt?.arrow?.style },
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
 * Пресет группы полей: рамка без заливки (внутри — свои поля с bg-panel),
 * legend перекрывает верхнюю рамку — «вырез» в линии под заголовок.
 * Динамических состояний нет: недоступность группы — нативный disabled
 * на fieldset, браузер гасит вложенные контролы сам.
 */
export const fieldsetPreset = {
  root: 'rounded-panel border border-panel-border p-5',
  legend: 'px-2 text-sm font-medium text-ivory',
  description: 'mt-1 mb-4 text-xs text-slate-warm',
  content: 'flex flex-col gap-4',
}

/**
 * Группа полей: композиция пресета (рамка + legend + описание + стек)
 * + тема уровня 2 + pt-секции. Состояний нет — disabled нативный.
 */
export function resolveFieldsetPt(pt?: SkFieldsetPt): {
  root: { class: string; style?: Record<string, string> }
  legend: { class: string; style?: Record<string, string> }
  description: { class: string; style?: Record<string, string> }
  content: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkFieldset', pt)
  const preset = fieldsetPreset
  const theme = skTheme().fieldset
  return {
    root: { class: twMerge(preset.root, theme?.root, pt?.root?.class), style: pt?.root?.style },
    legend: { class: twMerge(preset.legend, theme?.legend, pt?.legend?.class), style: pt?.legend?.style },
    description: { class: twMerge(preset.description, theme?.description, pt?.description?.class), style: pt?.description?.style },
    content: { class: twMerge(preset.content, theme?.content, pt?.content?.class), style: pt?.content?.style },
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
 * Пресет рейтинга: ряд звёзд-кнопок (radiogroup), пустая звезда приглушена,
 * выбранная — серебро с заливкой. Режим показа (readonly/disabled) — спаны
 * без интерактивных классов; недоступность — глушение из пресета.
 */
export const ratingPreset = {
  root: 'inline-flex items-center gap-0.5',
  item: [
    'inline-flex items-center justify-center rounded-item p-1 text-slate-warm cursor-pointer',
    'transition-colors duration-150 hover:text-silver',
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-silver',
  ].join(' '),
  itemActive: 'text-silver',
  static: 'inline-flex items-center justify-center rounded-item p-1 text-slate-warm',
  icon: 'text-[18px]',
  iconActive: 'fill-current',
  disabled: 'opacity-45 pointer-events-none',
}

/**
 * Рейтинг: композиция пресета (ряд + звезда + заливка) + тема уровня 2 +
 * pt-секции. Состояния выбора собирает шаблон (itemActive/iconActive по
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
  const preset = ratingPreset
  const theme = skTheme().rating
  return {
    root: { class: twMerge(preset.root, theme?.root, pt?.root?.class), style: pt?.root?.style },
    item: { class: twMerge(preset.item, theme?.item, pt?.item?.class), style: pt?.item?.style },
    itemActive: { class: twMerge(preset.itemActive, theme?.itemActive, pt?.itemActive?.class), style: pt?.itemActive?.style },
    static: { class: twMerge(preset.static, theme?.static, pt?.static?.class), style: pt?.static?.style },
    icon: { class: twMerge(preset.icon, theme?.icon, pt?.icon?.class), style: pt?.icon?.style },
    iconActive: { class: twMerge(preset.iconActive, theme?.iconActive, pt?.iconActive?.class), style: pt?.iconActive?.style },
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
 * Пресет аккордеона: пункты-карточки с рамкой, заголовок-кнопка на всю
 * ширину, шеврон с поворотом на открытом. Содержимое сворачивается
 * grid-строкой (0fr/1fr) без JS-замеров высоты. Состояния выбора
 * (itemActive/triggerActive/iconActive/contentOpen/contentClosed/disabled)
 * применяет шаблон панелей — в пресете они рядом.
 */
export const accordionPreset = {
  root: 'flex flex-col gap-2',
  item: 'rounded-control border border-panel-border bg-panel',
  itemActive: '',
  trigger: [
    'flex w-full items-center justify-between gap-3 rounded-control px-4 py-3 text-left text-sm font-medium text-ivory cursor-pointer',
    'transition-colors duration-150 hover:bg-wash',
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-silver',
  ].join(' '),
  triggerActive: '',
  icon: 'text-[14px] shrink-0 text-slate-warm transition-transform duration-200',
  iconActive: 'rotate-180',
  content: 'grid transition-[grid-template-rows] duration-200 ease-silk',
  contentInner: 'min-h-0 overflow-hidden px-4 pb-4 text-sm text-ivory-muted',
  contentOpen: 'grid-rows-[1fr]',
  contentClosed: 'grid-rows-[0fr]',
  disabled: 'opacity-45 cursor-not-allowed',
}

/**
 * Аккордеон: композиция пресета (список + пункт + заголовок + шеврон +
 * содержимое) + тема уровня 2 + pt-секции. Один resolve на оба компонента:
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
  const preset = accordionPreset
  const theme = skTheme().accordion
  return {
    root: { class: twMerge(preset.root, theme?.root, pt?.root?.class), style: pt?.root?.style },
    item: { class: twMerge(preset.item, theme?.item, pt?.item?.class), style: pt?.item?.style },
    itemActive: { class: twMerge(preset.itemActive, theme?.itemActive, pt?.itemActive?.class), style: pt?.itemActive?.style },
    trigger: { class: twMerge(preset.trigger, theme?.trigger, pt?.trigger?.class), style: pt?.trigger?.style },
    triggerActive: { class: twMerge(preset.triggerActive, theme?.triggerActive, pt?.triggerActive?.class), style: pt?.triggerActive?.style },
    icon: { class: twMerge(preset.icon, theme?.icon, pt?.icon?.class), style: pt?.icon?.style },
    iconActive: { class: twMerge(preset.iconActive, theme?.iconActive, pt?.iconActive?.class), style: pt?.iconActive?.style },
    content: { class: twMerge(preset.content, theme?.content, pt?.content?.class), style: pt?.content?.style },
    contentInner: { class: twMerge(preset.contentInner, theme?.contentInner, pt?.contentInner?.class), style: pt?.contentInner?.style },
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
 * Пресет ссылки пропуска: sr-only до фокуса, по Tab — фиксированная
 * панель в левом верхнем углу поверх всех слоёв сайта (z-9995 — выше
 * тостера). Секция одна; «not-sr-only» в том же конфликте twMerge, что
 * и «sr-only», — pt может раскрыть ссылку постоянно.
 */
export const skipLinkPreset = {
  root: [
    'sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[9995]',
    'focus:inline-flex focus:items-center focus:rounded-control focus:border focus:border-panel-border',
    'focus:bg-panel-overlay focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-ivory',
    'focus:shadow-[0_8px_30px_var(--color-shadow)] focus:cursor-pointer',
  ].join(' '),
}

/**
 * Ссылка пропуска: композиция пресета + тема уровня 2 + pt-секция.
 * Состояний нет — видимость управляет фокус самой ссылки.
 */
export function resolveSkipLinkPt(pt?: SkSkipLinkPt): {
  root: { class: string; style?: Record<string, string> }
} {
  warnPtShape('SkSkipLink', pt)
  const preset = skipLinkPreset
  const theme = skTheme().skipLink
  return {
    root: { class: twMerge(preset.root, theme?.root, pt?.root?.class), style: pt?.root?.style },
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

/**
 * Пресет контекстного меню: панель и пункты повторяют язык DropdownMenu
 * (панель-overlay, ширина по содержимому, wash-подложка активного пункта).
 * Позиция — точка курсора: fixed-координаты считает компонент при открытии,
 * прижимая панель к краям экрана. Анимация — пресет-only, вне pt.
 */
export const contextMenuPreset = {
  root: 'contents',
  panel:
    'fixed z-[9985] min-w-[180px] rounded-control border border-panel-border bg-panel-overlay py-1 shadow-[0_8px_30px_var(--color-shadow)]',
  item: {
    base: 'flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors duration-150 cursor-pointer focus:outline-none',
    idle: 'text-ivory hover:bg-wash focus:bg-wash-strong',
    danger: 'text-error hover:bg-wash focus:bg-wash-strong',
  },
  itemIcon: 'text-[14px] shrink-0',
  itemLabel: 'min-w-0 flex-1 truncate',
  separator: 'my-1 h-px bg-panel-border',
  disabled: 'opacity-45 cursor-not-allowed',
  transition: {
    enterActive: 'transition-[opacity,transform] duration-200 ease-out',
    enterFrom: 'opacity-0 scale-95',
    enterTo: 'opacity-100 scale-100',
    leaveActive: 'transition-[opacity,transform] duration-150 ease-in',
    leaveFrom: 'opacity-100 scale-100',
    leaveTo: 'opacity-0 scale-95',
  },
}

/** Состояния пункта контекстного меню: base + тон (обычный/разрушительный) + глушение */
export function resolveContextMenuItem(
  state: { danger?: boolean; disabled?: boolean },
  pt?: SkContextMenuPt,
): { class: string; style?: Record<string, string> } {
  const preset = contextMenuPreset.item
  const theme = skTheme().contextMenu
  const tone = state.danger ? preset.danger : preset.idle
  return {
    class: twMerge(preset.base, tone, theme?.item, pt?.item?.class, state.disabled ? contextMenuPreset.disabled : ''),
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
  const preset = contextMenuPreset
  const theme = skTheme().contextMenu
  return {
    root: { class: twMerge(preset.root, theme?.root, pt?.root?.class), style: pt?.root?.style },
    panel: { class: twMerge(preset.panel, theme?.panel, pt?.panel?.class), style: pt?.panel?.style },
    itemIcon: { class: twMerge(preset.itemIcon, theme?.itemIcon, pt?.itemIcon?.class), style: pt?.itemIcon?.style },
    itemLabel: { class: twMerge(preset.itemLabel, theme?.itemLabel, pt?.itemLabel?.class), style: pt?.itemLabel?.style },
    separator: { class: twMerge(preset.separator, theme?.separator, pt?.separator?.class), style: pt?.separator?.style },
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
 * Пресет палитры команд: модальная панель сверху по центру (язык Dialog:
 * слой затемнения 7990, панель 8000), поле поиска с линией снизу, список
 * с группами и wash-подложкой активного пункта. Обёртка-центровщик и
 * анимация — пресет-only, вне pt.
 */
export const commandPalettePreset = {
  backdrop: 'fixed inset-0 z-[7990] bg-backdrop backdrop-blur-[2px]',
  panelWrapper: 'pointer-events-none fixed inset-0 z-[8000] flex items-start justify-center p-4 pt-[14vh]',
  panel: 'pointer-events-auto relative flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-panel border border-panel-border bg-panel-raised shadow-[0_24px_80px_var(--color-shadow-strong)]',
  search: 'w-full border-b border-panel-border bg-transparent px-4 py-3.5 text-sm text-ivory placeholder:text-ivory-faint focus:outline-none',
  list: 'min-h-0 flex-1 overflow-y-auto overflow-x-clip p-2',
  group: 'px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-warm',
  item: [
    'flex w-full items-center gap-2.5 rounded-item px-3 py-2 text-left text-sm text-ivory cursor-pointer',
    'transition-colors duration-150',
    'focus:outline-none',
  ].join(' '),
  itemActive: 'bg-wash',
  itemIcon: 'text-[14px] shrink-0 text-slate-warm',
  itemLabel: 'min-w-0 flex-1 truncate',
  itemHint: 'shrink-0 text-xs text-slate-warm',
  empty: 'px-3 py-8 text-center text-sm text-ivory-muted',
  disabled: 'opacity-45 cursor-not-allowed',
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
 * Палитра команд: композиция пресета (затемнение + панель + поиск +
 * список + пункты) + тема уровня 2 + pt-секции. Состояния (активный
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
  const preset = commandPalettePreset
  const theme = skTheme().commandPalette
  return {
    backdrop: { class: twMerge(preset.backdrop, theme?.backdrop, pt?.backdrop?.class), style: pt?.backdrop?.style },
    panel: { class: twMerge(preset.panel, theme?.panel, pt?.panel?.class), style: pt?.panel?.style },
    search: { class: twMerge(preset.search, theme?.search, pt?.search?.class), style: pt?.search?.style },
    list: { class: twMerge(preset.list, theme?.list, pt?.list?.class), style: pt?.list?.style },
    group: { class: twMerge(preset.group, theme?.group, pt?.group?.class), style: pt?.group?.style },
    item: { class: twMerge(preset.item, theme?.item, pt?.item?.class), style: pt?.item?.style },
    itemActive: { class: twMerge(preset.itemActive, theme?.itemActive, pt?.itemActive?.class), style: pt?.itemActive?.style },
    itemIcon: { class: twMerge(preset.itemIcon, theme?.itemIcon, pt?.itemIcon?.class), style: pt?.itemIcon?.style },
    itemLabel: { class: twMerge(preset.itemLabel, theme?.itemLabel, pt?.itemLabel?.class), style: pt?.itemLabel?.style },
    itemHint: { class: twMerge(preset.itemHint, theme?.itemHint, pt?.itemHint?.class), style: pt?.itemHint?.style },
    empty: { class: twMerge(preset.empty, theme?.empty, pt?.empty?.class), style: pt?.empty?.style },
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
 * Пресет autocomplete: поле в стиле SkInput (рамку держит обёртка, поле
 * прозрачное), панель телепортируется в body и рисуется как список Select.
 * Активная опция — wash-подложка, выбранная — серебром с галочкой.
 */
export const autocompletePreset = {
  root: 'inline-flex items-center gap-2 select-none',
  wrapper: {
    base: 'relative inline-flex min-w-[200px]',
    stretchRow: 'flex-1 min-w-0',
    stretchCol: 'w-full',
  },
  field: {
    base: 'flex min-h-10 w-full items-center gap-1.5 rounded-control border px-3.5 text-sm transition-colors duration-200',
    idle: 'border-panel-border bg-panel text-ivory focus-within:border-silver',
    open: 'border-silver bg-panel text-ivory',
  },
  input: 'min-w-0 flex-1 bg-transparent text-sm text-ivory placeholder:text-slate-warm focus:outline-none',
  arrow: 'text-base text-slate-warm transition-transform duration-200',
  arrowOpen: 'rotate-180',
  clear: 'flex h-6 w-6 cursor-pointer items-center justify-center text-base text-slate-warm transition-colors duration-200 hover:text-ivory',
  loader: 'h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-slate-warm border-t-transparent',
  panel: 'fixed z-[110] rounded-control border border-panel-border bg-panel-overlay shadow-[0_8px_30px_var(--color-shadow)]',
  list: 'max-h-60 overflow-auto py-1',
  option: {
    base: 'flex w-full items-center gap-2 px-4 py-2 text-left text-sm transition-colors duration-150 cursor-pointer focus:outline-none',
    check: 'flex h-4 w-4 shrink-0 items-center justify-center text-xs',
    text: 'min-w-0 flex-1 truncate',
    idle: 'text-ivory hover:bg-wash',
    selected: 'bg-silver text-base-deep',
  },
  optionActive: 'bg-wash-strong',
  empty: 'px-4 py-6 text-center text-sm text-ivory-muted',
  label: 'text-sm text-ivory',
  disabled: 'opacity-45 cursor-not-allowed',
  stretchRoot: 'w-full',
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
 * Autocomplete: композиция пресета (обёртка + рамка поля + открытое
 * состояние + крестик + позиция подписи + растяжение) + тема уровня 2 +
 * pt-секции. Опцию собирает отдельно resolveAutocompleteOption.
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
  const preset = autocompletePreset
  const theme = skTheme().autocomplete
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
        theme?.wrapper,
        pt?.wrapper?.class,
      ),
      style: pt?.wrapper?.style,
    },
    field: {
      class: twMerge(
        [
          preset.field.base,
          state.open ? preset.field.open : preset.field.idle,
        ].filter(Boolean).join(' '),
        theme?.field,
        pt?.field?.class,
      ),
      style: pt?.field?.style,
    },
    input: {
      class: twMerge(preset.input, theme?.input, pt?.input?.class),
      style: pt?.input?.style,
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
    loader: {
      class: twMerge(preset.loader, theme?.loader, pt?.loader?.class),
      style: pt?.loader?.style,
    },
    panel: {
      class: twMerge(preset.panel, theme?.panel, pt?.panel?.class),
      style: pt?.panel?.style,
    },
    list: {
      class: twMerge(preset.list, theme?.list, pt?.list?.class),
      style: pt?.list?.style,
    },
    empty: {
      class: twMerge(preset.empty, theme?.empty, pt?.empty?.class),
      style: pt?.empty?.style,
    },
    label: {
      class: twMerge(preset.label, theme?.label, pt?.label?.class),
      style: pt?.label?.style,
    },
  }
}

/**
 * Опция autocomplete: база + выбранное состояние + активная подложка
 * (поверх выбора — активная побеждает) + тема уровня 2 + pt-секции
 * option и optionActive. Возвращает также колонку галочки и текст.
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
  const preset = autocompletePreset.option
  const theme = skTheme().autocomplete
  return {
    class: twMerge(
      [
        preset.base,
        state.selected ? preset.selected : preset.idle,
        state.active ? autocompletePreset.optionActive : '',
        theme?.option,
        pt?.option?.class,
        state.active ? theme?.optionActive : '',
        state.active ? pt?.optionActive?.class : '',
      ].filter(Boolean).join(' '),
    ),
    style: state.active
      ? { ...pt?.option?.style, ...pt?.optionActive?.style }
      : pt?.option?.style,
    check: { class: twMerge(preset.check) },
    text: { class: twMerge(preset.text) },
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
 * Пресет suggestInput: поле в стиле SkInput (рамку держит обёртка, поле
 * прозрачное), панель телепортируется в body и рисуется как список Select.
 * Обёртка подсказки — курсор и wash-подложка активности; содержимое
 * подсказки рисует потребитель слотом, поэтому колонок галочки и текста
 * у пресета нет (у Autocomplete они собирают строку опции).
 */
export const suggestInputPreset = {
  root: 'inline-flex items-center gap-2 select-none',
  wrapper: {
    base: 'relative inline-flex min-w-[200px]',
    stretchRow: 'flex-1 min-w-0',
    stretchCol: 'w-full',
  },
  field: {
    base: 'flex min-h-10 w-full items-center gap-1.5 rounded-control border px-3.5 text-sm transition-colors duration-200',
    idle: 'border-panel-border bg-panel text-ivory focus-within:border-silver',
    open: 'border-silver bg-panel text-ivory',
  },
  input: 'min-w-0 flex-1 bg-transparent text-sm text-ivory placeholder:text-slate-warm focus:outline-none',
  arrow: 'text-base text-slate-warm transition-transform duration-200',
  arrowOpen: 'rotate-180',
  clear: 'flex h-6 w-6 cursor-pointer items-center justify-center text-base text-slate-warm transition-colors duration-200 hover:text-ivory',
  loader: 'h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-slate-warm border-t-transparent',
  panel: 'fixed z-[110] rounded-control border border-panel-border bg-panel-overlay shadow-[0_8px_30px_var(--color-shadow)]',
  list: 'max-h-60 overflow-auto py-1',
  option: {
    base: 'flex w-full items-center gap-2 px-4 py-2 text-left text-sm transition-colors duration-150 cursor-pointer focus:outline-none',
    idle: 'text-ivory hover:bg-wash',
  },
  optionActive: 'bg-wash-strong',
  empty: 'px-4 py-6 text-center text-sm text-ivory-muted',
  label: 'text-sm text-ivory',
  disabled: 'opacity-45 cursor-not-allowed',
  stretchRoot: 'w-full',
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
 * SuggestInput: композиция пресета (обёртка + рамка поля + открытое
 * состояние + крестик + позиция подписи + растяжение) + тема уровня 2 +
 * pt-секции. Обёртку подсказки собирает отдельно resolveSuggestInputOption.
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
  const preset = suggestInputPreset
  const theme = skTheme().suggestInput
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
        theme?.wrapper,
        pt?.wrapper?.class,
      ),
      style: pt?.wrapper?.style,
    },
    field: {
      class: twMerge(
        [
          preset.field.base,
          state.open ? preset.field.open : preset.field.idle,
        ].filter(Boolean).join(' '),
        theme?.field,
        pt?.field?.class,
      ),
      style: pt?.field?.style,
    },
    input: {
      class: twMerge(preset.input, theme?.input, pt?.input?.class),
      style: pt?.input?.style,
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
    loader: {
      class: twMerge(preset.loader, theme?.loader, pt?.loader?.class),
      style: pt?.loader?.style,
    },
    panel: {
      class: twMerge(preset.panel, theme?.panel, pt?.panel?.class),
      style: pt?.panel?.style,
    },
    list: {
      class: twMerge(preset.list, theme?.list, pt?.list?.class),
      style: pt?.list?.style,
    },
    empty: {
      class: twMerge(preset.empty, theme?.empty, pt?.empty?.class),
      style: pt?.empty?.style,
    },
    label: {
      class: twMerge(preset.label, theme?.label, pt?.label?.class),
      style: pt?.label?.style,
    },
  }
}

/**
 * Обёртка подсказки suggestInput: база + активная подложка
 * + тема уровня 2 + pt-секции option и optionActive. Содержимое
 * подсказки рисует слот option — пресет красит только обёртку.
 */
export function resolveSuggestInputOption(
  state: { active?: boolean },
  pt?: SkSuggestInputPt,
): {
  class: string
  style?: Record<string, string>
} {
  const preset = suggestInputPreset.option
  const theme = skTheme().suggestInput
  return {
    class: twMerge(
      [
        preset.base,
        preset.idle,
        state.active ? suggestInputPreset.optionActive : '',
        theme?.option,
        pt?.option?.class,
        state.active ? theme?.optionActive : '',
        state.active ? pt?.optionActive?.class : '',
      ].filter(Boolean).join(' '),
    ),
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
 * Пресет ввода одноразового кода: строку ячеек держит wrapper, каждая ячейка —
 * самостоятельный input в геометрии SkInput. Символ центрируется, фокус
 * подсвечивает рамку серебром, ошибка — красным. Корень держит подпись
 * (позиции); растяжения нет — ячейки фиксированной ширины.
 */
export const otpInputPreset = {
  root: 'inline-flex items-center gap-2 select-none',
  wrapper: 'inline-flex items-center gap-2 select-none',
  cell: {
    base: 'h-12 w-10 rounded-control border bg-panel text-center text-lg text-ivory transition-colors duration-200 focus:outline-none',
    normal: 'border-panel-border focus:border-silver',
    error: 'border-error focus:border-error',
    disabled: 'opacity-45 cursor-not-allowed',
  },
  label: 'text-sm text-ivory',
  positions: {
    right: 'flex-row',
    left: 'flex-row-reverse',
    top: 'flex-col-reverse items-start',
    bottom: 'flex-col items-start',
  },
}

/**
 * Ввод одноразового кода: композиция пресета (корень с подписью + строка
 * ячеек + ячейка) + состояния error/disabled + тема уровня 2 + pt-секции.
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
  const preset = otpInputPreset
  const cell = preset.cell
  const theme = skTheme().otpInput
  const position = state.labelPosition ?? 'right'
  return {
    root: {
      class: twMerge([preset.root, preset.positions[position]].filter(Boolean).join(' '), theme?.root, pt?.root?.class),
      style: pt?.root?.style,
    },
    wrapper: {
      class: twMerge(preset.wrapper, theme?.wrapper, pt?.wrapper?.class),
      style: pt?.wrapper?.style,
    },
    cell: {
      class: twMerge(
        [
          cell.base,
          state.error ? cell.error : cell.normal,
          state.disabled ? cell.disabled : '',
        ].filter(Boolean).join(' '),
        theme?.cell,
        pt?.cell?.class,
      ),
      style: pt?.cell?.style,
    },
    label: {
      class: twMerge(preset.label, theme?.label, pt?.label?.class),
      style: pt?.label?.style,
    },
  }
}

/**
 * Пресет всего бандла: компонент → пресет.
 * Растёт вместе с паком: каждый новый компонент добавляет свою секцию.
 */
export const bundlePreset = { button: buttonPreset, input: inputPreset, label: labelPreset, colorPicker: colorPickerPreset, datePicker: datePickerPreset, timePicker: timePickerPreset, workCalendar: workCalendarPreset, checkbox: checkboxPreset, toggle: togglePreset, select: selectPreset, toaster: toasterPreset, confirmDialog: confirmDialogPreset, dialog: dialogPreset, tooltip: tooltipPreset, popover: popoverPreset, table: tablePreset, tabs: tabsPreset, pagination: paginationPreset, badge: badgePreset, alert: alertPreset, card: cardPreset, navbar: navbarPreset, sideNav: sideNavPreset, breadcrumbs: breadcrumbsPreset, steps: stepsPreset, dropdownMenu: dropdownMenuPreset, anchor: anchorPreset, bottomNav: bottomNavPreset, anchorPanel: anchorPanelPreset, pager: pagerPreset, fieldset: fieldsetPreset, rating: ratingPreset, accordion: accordionPreset, skipLink: skipLinkPreset, contextMenu: contextMenuPreset, commandPalette: commandPalettePreset, autocomplete: autocompletePreset, suggestInput: suggestInputPreset, otpInput: otpInputPreset }
