/**
 * @file src/utils.ts
 * Публичный барель утилит (экспорт сабпаса `skob-ui/utils`).
 * Файл лежит ВНЕ runtime/utils, чтобы автоимпорт Nuxt не видел его
 * вместе с файлами-источниками (иначе имена импортируются дважды).
 * Пресеты (строки классов) живут в шкурке — `skob-ui/skin`; здесь —
 * resolve-функции и типы pt.
 */
export {
  skSeverities,
  skVariants,
  resolveButtonPt,
  resolveCheckboxPt,
  resolveInputPt,
  resolveTextareaPt,
  resolveFileUploadPt,
  resolveSelectOption,
  resolveSelectPt,
  resolveTogglePt,
} from './runtime/utils/passThrough'
export type {
  SkButtonPt,
  SkCheckboxPt,
  SkInputPt,
  SkTextareaPt,
  SkFileUploadPt,
  SkLabelPosition,
  SkPtSection,
  SkSelectOption,
  SkSelectPt,
  SkSeverity,
  SkSeverityScheme,
  SkTogglePt,
  SkVariant,
} from './runtime/utils/passThrough'
