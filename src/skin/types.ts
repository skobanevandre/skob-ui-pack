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
