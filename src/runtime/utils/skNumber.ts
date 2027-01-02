/**
 * @file src/runtime/utils/skNumber.ts
 * Чистые операции числового поля SkNumberInput: фильтр ввода и вставки с
 * сохранением позиции каретки, разбор текста в number | null и приведение
 * значения к decimals и границам [min, max]. Без DOM и состояния — легко
 * покрываются юнит-тестами (как skPhoneMask и skDateMask).
 */

/** Результат фильтрации текста поля: очищенная строка и позиция каретки в ней. */
export interface SkNumberFilterResult {
  /** Только цифры и не более одного десятичного разделителя */
  value: string
  /** Позиция каретки в строке value */
  caret: number
}

/** Нормализация пропа decimals: отрицательное и нечисловое — 0 (целые), дробное округляется вниз. */
export function skNumberDecimals(decimals?: number): number {
  if (typeof decimals !== 'number' || !Number.isFinite(decimals) || decimals <= 0) return 0
  return Math.floor(decimals)
}

/**
 * Фильтр числового ввода и вставки.
 * Оставляет только цифры и (при decimals > 0) не более одного разделителя
 * (запятую или точку — какой встретила первым, тот и сохраняется в тексте),
 * после разделителя — не более decimals знаков. Минус, плюс, пробелы, буквы,
 * «e», валюту и второй разделитель отбрасывает; цифры после второго
 * разделителя остаются частью дробной части (в пределах лимита decimals).
 * Необязательный maxIntegerDigits — предел цифр целой части (0 или отрицательное —
 * без ограничения; SkNumberInput этот параметр не передаёт и работает как прежде,
 * а денежный фильтр skFilterCurrencyInput ограничивает целую часть 13 знаками,
 * чтобы сумма в копейках не выходила за Number.MAX_SAFE_INTEGER).
 * Каретка: selectionStart/selectionEnd — позиции в исходной строке raw
 * (после действия браузера; при вставке сюда передают диапазон вставленного
 * куска [start, start + pasted.length]). Новая позиция каретки — после
 * стольких отфильтрованных символов, сколько уцелело в raw левее конца
 * диапазона (selectionEnd, либо selectionStart): отброшенные знаки до
 * курсора не сдвигают его вправо, а правка середины не прыгает в конец.
 */
export function skFilterNumberInput(
  raw: string,
  selectionStart: number | null = null,
  selectionEnd: number | null = null,
  decimals = 0,
  maxIntegerDigits = 0,
): SkNumberFilterResult {
  const maxDecimals = skNumberDecimals(decimals)
  const maxInt = skNumberDecimals(maxIntegerDigits)
  const fallbackStart = typeof selectionStart === 'number' && Number.isFinite(selectionStart)
    ? selectionStart
    : raw.length
  const rawCaretEnd = typeof selectionEnd === 'number' && Number.isFinite(selectionEnd)
    ? selectionEnd
    : fallbackStart
  const caretRawPos = Math.min(raw.length, Math.max(0, Math.trunc(rawCaretEnd)))

  let value = ''
  let caret = 0
  let seenSeparator = false
  let integerDigits = 0
  let fractionDigits = 0

  for (let i = 0; i < raw.length; i++) {
    const ch = raw.charAt(i)
    const isDigit = ch >= '0' && ch <= '9'
    let keep = false
    if (isDigit) {
      if (!seenSeparator) {
        if (maxInt === 0 || integerDigits < maxInt) {
          integerDigits++
          keep = true
        }
      } else if (fractionDigits < maxDecimals) {
        fractionDigits++
        keep = true
      }
    } else if (maxDecimals > 0 && (ch === '.' || ch === ',')) {
      if (!seenSeparator) {
        seenSeparator = true
        keep = true
      }
    }
    if (keep) {
      if (i < caretRawPos) caret++
      value += ch
    }
  }

  return { value, caret }
}

/**
 * Текст поля → конечное число или null.
 * Запятая и точка равнозначны. Пустая строка, пробелы, одиночный разделитель
 * («,» или «.») и нечисловой текст дают null (не 0). Дробный хвост вроде
 * «12,» — это 12 (число уже введено), точку в поле на лету это не стирает:
 * синхронизация по модели сравнивает числа, а не строки.
 */
export function skParseNumberInput(text: string): number | null {
  const normalized = text.trim().replace(/,/g, '.')
  if (!normalized) return null
  const value = Number(normalized)
  return Number.isFinite(value) ? value : null
}

/**
 * Приведение числа к decimals знакам и границам [min, max] (для blur и Enter).
 * Сначала округление до decimals, затем клэмп в границы: заданные min/max
 * соблюдаются точно, -0 нормализуется в 0.
 */
export function skClampNumber(value: number, min?: number, max?: number, decimals?: number): number {
  if (!Number.isFinite(value)) return 0
  const factor = 10 ** skNumberDecimals(decimals)
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor
  let result = Number.isFinite(rounded) ? rounded : value
  if (min !== undefined && Number.isFinite(min) && result < min) result = min
  if (max !== undefined && Number.isFinite(max) && result > max) result = max
  return result === 0 ? 0 : result
}
