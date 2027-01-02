/**
 * @file src/runtime/utils/skCurrency.ts
 * Чистые операции денежного поля SkCurrencyInput: фильтр ввода с фиксированными
 * 2 знаками дроби, пересчёт текста рублей («249,9» / «249.99» / «5») в целые
 * копейки модели и обратно, целочисленный клэмп min/max (в копейках).
 * Без DOM и без плавающей точки в деньгах: суммы считаются только целыми
 * числами и BigInt. Фильтр ввода и расчёт каретки НЕ дублируются — вызывается
 * общий skFilterNumberInput из skNumber.ts.
 */
import { skFilterNumberInput } from './skNumber'
import type { SkNumberFilterResult } from './skNumber'

/** Знаков после разделителя у денег — всегда 2 (копейки), пропом не настраивается. */
const CURRENCY_FRACTION_DIGITS = 2

/**
 * Предел цифр целой части рублей — 13 знаков (до 9 999 999 999 999 ₽).
 * Максимальная сумма в копейках при такой целой части — 999 999 999 999 999,
 * что заведомо меньше Number.MAX_SAFE_INTEGER (9 007 199 254 740 991), поэтому
 * целое число копеек всегда представимо точно.
 */
const CURRENCY_MAX_INTEGER_DIGITS = 13

/** Разделитель при нормализации текста (blur/Enter и внешняя запись модели) — запятая «,». */
const CURRENCY_SEPARATOR = ','

/**
 * Фильтр денежного ввода и вставки поверх skFilterNumberInput из skNumber.ts:
 * только цифры и один разделитель (запятая или точка — в тексте остаётся тот,
 * что ввёл пользователь), не более 2 цифр после разделителя и не более 13 цифр
 * в целой части. Минус, плюс, пробелы, буквы, «e» и валюта отбрасываются.
 * Каретка считается общим алгоритмом по числу уцелевших символов левее конца
 * исходного диапазона — при правке середины в конец строки не прыгает.
 */
export function skFilterCurrencyInput(
  raw: string,
  selectionStart: number | null = null,
  selectionEnd: number | null = null,
): SkNumberFilterResult {
  return skFilterNumberInput(
    raw,
    selectionStart,
    selectionEnd,
    CURRENCY_FRACTION_DIGITS,
    CURRENCY_MAX_INTEGER_DIGITS,
  )
}

/**
 * Текст поля в рублях → целое число копеек (number, целое ≥ 0) или null.
 * Строка разбивается по первому разделителю («,» или «.»): берутся только цифры
 * целой части и первые 2 цифры дробной части (третий и следующие знаки
 * отбрасываются без округления), дробная дополняется нулями справа до 2 знаков:
 * «0,01» → 1, «0,29» → 29, «19,99» → 1999, «249,9» → 24990, «1,005» → 100,
 * «5» → 500, «,5» → 50, «12,» → 1200. Пустой текст и текст без единой цифры
 * («», «,», «.», «abc») дают null (не 0).
 * Копейки собираются BigInt'ом из цифровых строк (без parseFloat и без
 * умножения float на 100) и проверяются против Number.MAX_SAFE_INTEGER:
 * сверхлимитный ввод отклоняется (null) — NaN и Infinity не возникают никогда.
 */
export function skCurrencyTextToKopecks(text: string): number | null {
  if (typeof text !== 'string') return null
  const trimmed = text.trim()
  if (!trimmed) return null
  const sepMatch = /[.,]/.exec(trimmed)
  const sepIndex = sepMatch ? sepMatch.index : -1
  const intRaw = sepIndex === -1 ? trimmed : trimmed.slice(0, sepIndex)
  const fracRaw = sepIndex === -1 ? '' : trimmed.slice(sepIndex + 1)
  const intDigits = intRaw.replace(/\D/g, '')
  const fracDigits = fracRaw.replace(/\D/g, '').slice(0, CURRENCY_FRACTION_DIGITS)
  if (!intDigits && !fracDigits) return null
  const whole = BigInt(intDigits || '0')
  const fraction = BigInt(fracDigits.padEnd(CURRENCY_FRACTION_DIGITS, '0'))
  const kopecks = whole * 100n + fraction
  if (kopecks > BigInt(Number.MAX_SAFE_INTEGER)) return null
  return Number(kopecks)
}

/**
 * Целое число копеек (number, целое ≥ 0) → строка рублей с ровно двумя знаками
 * дробной части: 1 → «0,01», 100 → «1,00», 24990 → «249,90», 100000 → «1000,00».
 * Только целочисленное деление и остаток BigInt (без (k / 100).toFixed(2) и без
 * float): -0, экспоненциальной записи и погрешности плавающей точки нет.
 * Разделитель по умолчанию — запятая «,» (единый формат на blur/Enter и при
 * внешней записи модели); можно передать «.» вторым аргументом.
 * null / undefined / нечисловое значение → пустая строка; нецелое усекается до
 * целого копейки, отрицательное приводится к 0 («0,00»).
 */
export function skKopecksToCurrencyText(
  kopecks: number | null | undefined,
  separator: string = CURRENCY_SEPARATOR,
): string {
  if (typeof kopecks !== 'number' || !Number.isFinite(kopecks)) return ''
  const safe = BigInt(Math.max(0, Math.trunc(kopecks)))
  const rubles = safe / 100n
  const rest = (safe % 100n).toString().padStart(CURRENCY_FRACTION_DIGITS, '0')
  return `${rubles}${separator}${rest}`
}

/**
 * Целочисленное ограничение суммы в копейках отрезком [min, max], где min и max
 * ЗАДАНЫ В КОПЕЙКАХ (min = 100 — это 1 ₽, max = 100000 — это 1000 ₽). Только
 * сравнение и целые границы (без float-округления): вызывается на blur/Enter
 * после разбора текста в копейки. -0 нормализуется в 0.
 */
export function skClampCurrencyKopecks(kopecks: number, min?: number, max?: number): number {
  let result = typeof kopecks === 'number' && Number.isFinite(kopecks) ? Math.max(0, Math.trunc(kopecks)) : 0
  if (typeof min === 'number' && Number.isFinite(min) && result < min) result = Math.ceil(min)
  if (typeof max === 'number' && Number.isFinite(max) && result > max) result = Math.floor(max)
  if (result < 0) result = 0
  return result === 0 ? 0 : result
}
