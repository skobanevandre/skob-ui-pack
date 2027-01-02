/**
 * @file src/skin/types.ts
 * Типы шкурки skob-ui.
 *
 * Шкурка — чистый JSON из двух разделов, единственный источник внешнего вида
 * пака (CSS-переменных и токенов нет, канон ролей 2026-12-11):
 * - defaults — 37 слотов-ролей: имя ключа — роль (место в дизайне), значение —
 *   литеральный Tailwind-класс. Enum ролей фиксирован (skSkinRoles); полная
 *   шкурка несёт все слоты (NOT NULL). Производные роли (on-*, *-subtle) и
 *   legacy-алиасы слотами не являются — в defaults их нет, в карту подстановки
 *   их добавляет expandSkinDefaults;
 * - components — pt-строки по компонентам, ссылающиеся на роли (и литералы).
 *
 * Каскад темизации — четыре слоя, побеждает вышележащий:
 * 1. шкурка — JSON пака, вид по умолчанию;
 * 2. композиция — контейнер доописывает классы вложенных детей
 *    (многоклеточные компоненты передают секции внутренним);
 * 3. патч потребителя (опция модуля `skin` / файл `skinFile`) — дельта;
 * 4. pt на инстансе в коде — дельта.
 * Слои 3–4 — только дельты; голый компонент — нулевая точка, не слой.
 * Роли подставляет resolveSkin после смешения слоёв 1+3; после подстановки
 * все строки — ванильный Tailwind. Никакого CSS шкурка не содержит.
 */

/** Патч шкурки (слой 3 каскада): оба раздела необязательны, значения — дельта поверх нижележащего. */
export interface SkSkinPatch {
  /** Роли: ключи из skSkinRoles → литеральный класс; перекрываются только перечисленные роли. */
  defaults?: Record<string, string>
  /** Переопределения pt-строк по компонентам: структура повторяет defaultSkin.components; формы патча проверяет validateSkinComponents. */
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
  'fileUpload',
] as const
