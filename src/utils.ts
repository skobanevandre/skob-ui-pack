/**
 * @file src/utils.ts
 * Публичный барель утилит (экспорт сабпаса `skob-ui/utils`).
 * Файл лежит ВНЕ runtime/utils, чтобы автоимпорт Nuxt не видел его
 * вместе с файлами-источниками (иначе имена импортируются дважды).
 */
export {
  bundlePreset,
  buttonPreset,
  checkboxPreset,
  inputPreset,
  selectPreset,
  severitySchemes,
  skSeverities,
  skVariants,
  resolveButtonPt,
  resolveCheckboxPt,
  resolveInputPt,
  resolveSelectOption,
  resolveSelectPt,
  resolveTogglePt,
} from './runtime/utils/passThrough'
export type {
  SkButtonPt,
  SkCheckboxPt,
  SkInputPt,
  SkLabelPosition,
  SkPtSection,
  SkSelectOption,
  SkSelectPt,
  SkSeverity,
  SkSeverityScheme,
  SkTogglePt,
  SkVariant,
} from './runtime/utils/passThrough'
export type { SkComponentTheme, SkThemeConfig } from './theme/types'
