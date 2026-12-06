/**
 * @file src/runtime/utils/skDateMask.ts
 * Маска ввода даты календаря (SkDatePicker): порядок частей и разделитель
 * приходят из словаря локали (ru — ДД.ММ.ГГГГ, en — MM/DD/YYYY), утилита
 * по дескриптору считает формат печати, валидацию слотов, сборку/разбор
 * даты и позицию каретки. Все функции чистые — состояния нет, поэтому
 * маска легко покрывается юнит-тестами.
 */
import type { SkDateMask } from '../locales/types'

/** Цифр в полной маске: две части по две цифры и год из четырёх. */
export const SK_DATE_MASK_DIGITS = 8

/** Набор операций маски, собранный под конкретный дескриптор. */
export interface SkDateMaskApi {
  /** Цифры печати в отображаемую строку с разделителями («0120» → «01.20»). */
  format(digits: string): string
  /** Цифры по ограничениям слотов (день ≤31, месяц ≤12, год не с нуля). */
  isValid(digits: string): boolean
  /** Полные цифры → строка YYYY-MM-DD или null, если даты не существует (31.02). */
  digitsToIso(digits: string): string | null
  /** Значение поля из даты YYYY-MM-DD; пустое значение — пустая строка. */
  isoToDisplay(iso: string | null): string
  /**
   * Вставленный текст → цифры маски. Текст с годом в начале распознаётся
   * как ISO-дата и раскладывается по частям локальной маски; остальное
   * берётся по цифрам как есть.
   */
  parsePasted(text: string): string
  /** Сколько цифр маски стоит левее позиции в отображаемой строке. */
  digitsBefore(display: string, pos: number): number
  /** Позиция каретки в отображаемой строке, когда слева от неё стоит count цифр. */
  caretPos(display: string, count: number): number
}

/** Первая и вторая часть маски с пределом значения (год — без предела). */
interface MaskPart {
  kind: 'day' | 'month'
  max: number
}

const partsByOrder: Record<SkDateMask['order'], [MaskPart, MaskPart]> = {
  dmy: [{ kind: 'day', max: 31 }, { kind: 'month', max: 12 }],
  mdy: [{ kind: 'month', max: 12 }, { kind: 'day', max: 31 }],
}

const pad2 = (n: number) => String(n).padStart(2, '0')

/** Маска ввода даты: набор чистых операций под дескриптор { order, separator }. */
export function createSkDateMask(mask: SkDateMask): SkDateMaskApi {
  const sep = mask.separator
  const [first, second] = partsByOrder[mask.order]

  /** Две цифры части → значение части (день или месяц в порядке маски). */
  const partValue = (digits: string, partIndex: 0 | 1): number =>
    Number(digits.slice(partIndex * 2, partIndex * 2 + 2))

  const format = (digits: string): string => {
    if (digits.length <= 2) return digits
    if (digits.length <= 4) return digits.slice(0, 2) + sep + digits.slice(2)
    return digits.slice(0, 2) + sep + digits.slice(2, 4) + sep + digits.slice(4)
  }

  const isValid = (digits: string): boolean => {
    const partSlots = [first, second]
    for (let i = 0; i < digits.length; i++) {
      const ch = digits[i]
      if (i < 4) {
        const part = partSlots[Math.floor(i / 2)]
        if (i % 2 === 0) {
          // десятки части: у дня 0–3, у месяца 0–1
          if (ch > String(Math.floor(part.max / 10))) return false
        } else {
          const tens = digits[i - 1]
          // при максимальных десятках единицы не выше предела части (…1 у 31, …2 у 12)
          if (tens === String(Math.floor(part.max / 10)) && ch > String(part.max % 10)) return false
          // «00» — нет ни нулевого дня, ни нулевого месяца
          if (tens === '0' && ch === '0') return false
        }
      } else if (i === 4 && ch === '0') {
        // первая цифра года не ноль
        return false
      }
    }
    return true
  }

  const digitsToIso = (digits: string): string | null => {
    if (digits.length < SK_DATE_MASK_DIGITS) return null
    const a = partValue(digits, 0)
    const b = partValue(digits, 1)
    const day = mask.order === 'dmy' ? a : b
    const month = mask.order === 'dmy' ? b : a
    const year = Number(digits.slice(4))
    // new Date перелистывает переполнения (31.02 → 03.03), поэтому сверяем компоненты
    const candidate = new Date(year, month - 1, day)
    if (candidate.getFullYear() !== year || candidate.getMonth() !== month - 1 || candidate.getDate() !== day) return null
    return `${year}-${pad2(month)}-${pad2(day)}`
  }

  /** Дата YYYY-MM-DD → цифры в порядке маски; кривая строка — null. */
  const isoToDigits = (iso: string): string | null => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
    if (!m) return null
    const [, year, month, day] = m
    return mask.order === 'dmy' ? `${day}${month}${year}` : `${month}${day}${year}`
  }

  const isoToDisplay = (iso: string | null): string => {
    if (!iso) return ''
    const digits = isoToDigits(iso)
    return digits ? format(digits) : ''
  }

  const parsePasted = (text: string): string => {
    const clean = text.replace(/\D/g, '').slice(0, SK_DATE_MASK_DIGITS)
    if (!/^\s*\d{4}[-/.]/.test(text)) return clean
    const m = /^(\d{4})[-/.](\d{2})[-/.](\d{2})/.exec(text.trim().slice(0, 10))
    if (!m) return clean
    // год в начале — ISO: раскладываем на части в порядке маски и отдаём
    // цифры маски (не сырой YYYYMMDD — он не прошёл бы валидацию слотов)
    const digits = mask.order === 'dmy' ? `${m[3]}${m[2]}${m[1]}` : `${m[2]}${m[3]}${m[1]}`
    return digitsToIso(digits) !== null ? digits : clean
  }

  const digitsBefore = (display: string, pos: number): number =>
    [...display.slice(0, Math.max(0, pos))].filter((c) => c !== sep).length

  const caretPos = (display: string, count: number): number => {
    let pos = count
    if (count >= 2) pos++
    if (count >= 4) pos++
    return Math.min(pos, display.length)
  }

  return { format, isValid, digitsToIso, isoToDisplay, parsePasted, digitsBefore, caretPos }
}
