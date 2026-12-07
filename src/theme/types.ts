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
  SkAccordionPt,
  SkAlertPt,
  SkAnchorPanelPt,
  SkAnchorPt,
  SkAutocompletePt,
  SkBadgePt,
  SkBottomNavPt,
  SkBreadcrumbsPt,
  SkButtonPt,
  SkCardPt,
  SkCheckboxPt,
  SkColorPickerPt,
  SkConfirmDialogPt,
  SkDatePickerPt,
  SkDialogPt,
  SkDropdownMenuPt,
  SkFieldsetPt,
  SkInputPt,
  SkRatingPt,
  SkLabelPt,
  SkNavbarPt,
  SkOtpInputPt,
  SkPagerPt,
  SkPaginationPt,
  SkPopoverPt,
  SkSelectPt,
  SkSideNavPt,
  SkSkipLinkPt,
  SkStepsPt,
  SkSuggestInputPt,
  SkCommandPalettePt,
  SkContextMenuPt,
  SkTimePickerPt,
  SkToasterPt,
  SkTooltipPt,
  SkTogglePt,
  SkTablePt,
  SkTabsPt,
  SkWorkCalendarPt,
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
  /** Поле ввода: секции root, wrapper, field, input, icon, clear, label (включая EmailInput и PhoneInput) */
  input?: SkComponentTheme<SkInputPt>
  /** Метка поля: секция root */
  label?: SkComponentTheme<SkLabelPt>
  /** Чекбокс: секции root, box, check, label */
  checkbox?: SkComponentTheme<SkCheckboxPt>
  /** Toggle: секции root, track, thumb, label */
  toggle?: SkComponentTheme<SkTogglePt>
  /** Select: секции root, trigger, arrow, clear, panel, option, label, tag */
  select?: SkComponentTheme<SkSelectPt>
  /** Поле выбора цвета: секции root, wrapper, swatch, value, label */
  colorPicker?: SkComponentTheme<SkColorPickerPt>
  /** Календарь: секции root, wrapper, field, input, panel, navButton, monthLabel, weekDay, day, label */
  datePicker?: SkComponentTheme<SkDatePickerPt>
  /** Выбор времени: секции root, wrapper, field, input, panel, wheel, band, separator, row, label */
  timePicker?: SkComponentTheme<SkTimePickerPt>
  /** Рабочий календарь: секции root, title, navButton, label, weekDay, day, dot */
  workCalendar?: SkComponentTheme<SkWorkCalendarPt>
  /** Toaster: секции root, toast, icon, message, close */
  toaster?: SkComponentTheme<SkToasterPt>
  /** ConfirmDialog: секции backdrop, panel, title, message, footer, close, cancelButton, confirmButton */
  confirmDialog?: SkComponentTheme<SkConfirmDialogPt>
  /** Dialog: секции backdrop, panel, title, close, content */
  dialog?: SkComponentTheme<SkDialogPt>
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
  /** Navbar: секции root, start, list, item, itemActive, itemIcon, end */
  navbar?: SkComponentTheme<SkNavbarPt>
  /** SideNav: секции root, group, groupTitle, list, item, itemActive, itemIcon */
  sideNav?: SkComponentTheme<SkSideNavPt>
  /** Breadcrumbs: секции root, list, item, itemLink, current, separator, overflow */
  breadcrumbs?: SkComponentTheme<SkBreadcrumbsPt>
  /** Steps: секции root, item, itemActive, marker, markerActive, markerCompleted, label, description, connector */
  steps?: SkComponentTheme<SkStepsPt>
  /** DropdownMenu: секции root, trigger, panel, item, itemIcon, itemLabel, separator */
  dropdownMenu?: SkComponentTheme<SkDropdownMenuPt>
  /** Anchor: секции root, list, item, itemActive, itemIcon */
  anchor?: SkComponentTheme<SkAnchorPt>
  /** BottomNav: секции root, list, item, itemActive, itemIcon */
  bottomNav?: SkComponentTheme<SkBottomNavPt>
  /** AnchorPanel: секции root, anchor, viewport */
  anchorPanel?: SkComponentTheme<SkAnchorPanelPt>
  /** Pager: секции root, prev, next, hint, label, arrow */
  pager?: SkComponentTheme<SkPagerPt>
  /** Fieldset: секции root, legend, description, content */
  fieldset?: SkComponentTheme<SkFieldsetPt>
  /** Rating: секции root, item, itemActive, static, icon, iconActive */
  rating?: SkComponentTheme<SkRatingPt>
  /** Accordion: секции root, item, itemActive, trigger, triggerActive, icon, iconActive, content, contentInner */
  accordion?: SkComponentTheme<SkAccordionPt>
  /** SkipLink: секция root */
  skipLink?: SkComponentTheme<SkSkipLinkPt>
  /** ContextMenu: секции root, panel, item, itemIcon, itemLabel, separator */
  contextMenu?: SkComponentTheme<SkContextMenuPt>
  /** CommandPalette: секции backdrop, panel, search, list, group, item, itemActive, itemIcon, itemLabel, itemHint, empty */
  commandPalette?: SkComponentTheme<SkCommandPalettePt>
  /** Autocomplete: секции root, wrapper, field, input, arrow, clear, loader, panel, list, option, optionActive, empty, label */
  autocomplete?: SkComponentTheme<SkAutocompletePt>
  /** OTP-код: секции root, wrapper, cell, label */
  otpInput?: SkComponentTheme<SkOtpInputPt>
  /** Поле с подсказками (свободный ввод): секции root, wrapper, field, input, arrow, clear, loader, panel, list, option, optionActive, empty, label */
  suggestInput?: SkComponentTheme<SkSuggestInputPt>
}

/**
 * Компоненты, темизируемые через SkThemeConfig. Модуль проверяет ключи
 * глобальной темы (инлайн и themeFile) по этому списку: опечатка в файле
 * темы должна кричать предупреждением, а не молча ничего не делать.
 */
export const skThemeComponents = [
  'button',
  'input',
  'label',
  'checkbox',
  'toggle',
  'select',
  'colorPicker',
  'datePicker',
  'timePicker',
  'workCalendar',
  'toaster',
  'confirmDialog',
  'dialog',
  'tooltip',
  'popover',
  'table',
  'tabs',
  'pagination',
  'badge',
  'alert',
  'card',
  'navbar',
  'sideNav',
  'breadcrumbs',
  'steps',
  'dropdownMenu',
  'anchor',
  'bottomNav',
  'anchorPanel',
  'pager',
  'fieldset',
  'rating',
  'accordion',
  'skipLink',
  'contextMenu',
  'commandPalette',
  'autocomplete',
  'suggestInput',
  'otpInput',
] as const satisfies readonly (keyof SkThemeConfig)[]
