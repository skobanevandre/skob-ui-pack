/**
 * @file src/theme/types.ts
 * Типы системы тем skob-ui.
 *
 * Тема трёх уровней:
 * 1. дефолтный пресет пака (runtime/utils/passThrough.ts) — то, как выглядит сайт-дока;
 * 2. глобальная тема потребителя — опция модуля `theme` (см. SkThemeConfig):
 *    классы секций поверх пресета, конфликты решает tailwind-merge;
 * 3. проп `pt` при вызове компонента — то же самое точечно, в месте вызова.
 */

import type {
  SkAlertPt,
  SkBadgePt,
  SkButtonPt,
  SkCardPt,
  SkCheckboxPt,
  SkConfirmDialogPt,
  SkInputPt,
  SkPaginationPt,
  SkPopoverPt,
  SkSelectPt,
  SkTablePt,
  SkTabsPt,
  SkToasterPt,
  SkTooltipPt,
  SkTogglePt,
} from '../runtime/utils/passThrough'

/** Переопределение секций одного компонента: имя секции (как в pt) → строка классов. */
export type SkComponentTheme<Pt> = { [K in keyof Pt]?: string }

/**
 * Глобальная тема потребителя (уровень 2): переопределения по компонентам.
 * EmailInput и PhoneInput — обёртки над полем: своей секции у них нет,
 * оба темизируются секцией `input`.
 */
export interface SkThemeConfig {
  /** Кнопка: секции root, icon */
  button?: SkComponentTheme<SkButtonPt>
  /** Поле ввода: секции root, input, icon, clear (включая EmailInput и PhoneInput) */
  input?: SkComponentTheme<SkInputPt>
  /** Чекбокс: секции root, box, check, label */
  checkbox?: SkComponentTheme<SkCheckboxPt>
  /** Toggle: секции root, track, thumb, label */
  toggle?: SkComponentTheme<SkTogglePt>
  /** Select: секции root, trigger, arrow, clear, panel, option, label, tag */
  select?: SkComponentTheme<SkSelectPt>
  /** Toaster: секции root, toast, icon, message, close */
  toaster?: SkComponentTheme<SkToasterPt>
  /** ConfirmDialog: секции backdrop, panel, title, message, footer, close, cancelButton, confirmButton */
  confirmDialog?: SkComponentTheme<SkConfirmDialogPt>
  /** Tooltip: секции root, panel, arrow, message */
  tooltip?: SkComponentTheme<SkTooltipPt>
  /** Popover: секции root, panel, content, arrow */
  popover?: SkComponentTheme<SkPopoverPt>
  /** Table: секции root, table, head, headRow, headCell, body, row, cell, empty, pagination */
  table?: SkComponentTheme<SkTablePt>
  /** Tabs: секции root, bar, tabList, tab, tabActive, indicator, panels, panel */
  tabs?: SkComponentTheme<SkTabsPt>
  /** Pagination: секции root, prev, next, page, current, dots, info */
  pagination?: SkComponentTheme<SkPaginationPt>
  /** Badge: секция root (цвет — severitySchemes, не pt) */
  badge?: SkComponentTheme<SkBadgePt>
  /** Alert: секции root, icon, message, close */
  alert?: SkComponentTheme<SkAlertPt>
  /** Card: секции root, header, headerTitle, headerAction, body, footer */
  card?: SkComponentTheme<SkCardPt>
}

/**
 * Компоненты, темизируемые через SkThemeConfig. Модуль проверяет ключи
 * глобальной темы (инлайн и themeFile) по этому списку: опечатка в файле
 * темы должна кричать предупреждением, а не молча ничего не делать.
 */
export const skThemeComponents = [
  'button',
  'input',
  'checkbox',
  'toggle',
  'select',
  'toaster',
  'confirmDialog',
  'tooltip',
  'popover',
  'table',
  'tabs',
  'pagination',
  'badge',
  'alert',
  'card',
] as const satisfies readonly (keyof SkThemeConfig)[]
