/**
 * @file src/skin/types.ts
 * Типы шкурки skob-ui.
 *
 * Шкурка — чистый JSON из двух разделов:
 * - defaults — алиасы: имя → литеральный Tailwind-класс («panel»: «bg-[#0d1117]»,
 *   «control-round»: «rounded-xl»). Единое место правки палитры/радиусов/теней;
 * - components — pt-строки по компонентам, ссылающиеся на алиасы (и на литералы).
 *
 * Каскад слоёв, каждый следующий побеждает (секция заменяется целиком):
 * 1. дефолтная шкурка пака (defaultSkin);
 * 2. патч потребителя (опция модуля `skin` / файл `skinFile`) — дельта;
 * 3. pt на инстансе в коде — дельта.
 * Алиасы подставляет resolveSkin после смешения слоёв 1+2; после подстановки
 * все строки — ванильный Tailwind. Никакого CSS шкурка не содержит.
 */

/** Патч шкурки: оба раздела необязательны, значения — дельта поверх нижнего слоя. */
export interface SkSkinPatch {
  /** Алиасы: имя → литеральный класс. Ключи добавляются/перекрывают дефолтные. */
  defaults?: Record<string, string>
  /** Переопределения pt-строк по компонентам: структура повторяет defaultSkin.components. */
  components?: Record<string, Record<string, unknown>>
}

/**
 * Слоты шкурки — фиксированный enum ролей (канон 2026-12-11, роли 2026-12-11).
 * Имя ключа = роль, роль не меняется между темами; значение может быть любым.
 * NOT NULL: полная шкурка (defaultSkin, темы) несёт все 37 слотов; патч
 * потребителя — дельту. Производные (on-*, *-subtle, text-on-accent) и
 * legacy-алиасы слотами не являются и в defaults шкурки не хранятся.
 *
 * Головы хранения: цвета статусов/акцентов/поверхностей/оверлеев — bg-,
 * текстовые роли — text-, рамочные — border-, focus-ring — ring-
 * (ring- в теме допустим только как ring-[…]).
 */
export const skSkinRoles = [
  // Акцент и статусы
  'accent',
  'accent-gradient',
  'accent-contrast',
  'success',
  'warning',
  'danger',
  'info',
  // Поверхности
  'surface-base',
  'surface-sunken',
  'surface-raised',
  'surface-overlay',
  'surface-backdrop',
  'surface-inverse',
  // Текст
  'text-primary',
  'text-secondary',
  'text-muted',
  'text-disabled',
  'text-inverse',
  // Типографика
  'text-size-caption',
  'text-size-body',
  'text-size-title',
  // Рамки
  'border-subtle',
  'border-default',
  'border-strong',
  // Состояния
  'focus-ring',
  'hover-overlay',
  'pressed-overlay',
  'disabled-bg',
  'disabled-text',
  // Глубина и форма
  'shadow-1',
  'shadow-2',
  'shadow-overlay',
  // Радиусы
  'radius-xs',
  'radius-s',
  'radius-m',
  'radius-l',
  'radius-pill',
] as const

/** Имя роли шкурки. */
export type SkSkinRole = (typeof skSkinRoles)[number]

/** Полный набор слотов шкурки (defaultSkin, готовые темы). */
export type SkSkinDefaults = Record<SkSkinRole, string>

/**
 * Компоненты, темизируемые через шкурку. Загрузчик патча проверяет ключи
 * components по этому списку: опечатка в имени должна кричать, а не молча
 * ничего не делать.
 */
export const skSkinComponents = [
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
] as const
