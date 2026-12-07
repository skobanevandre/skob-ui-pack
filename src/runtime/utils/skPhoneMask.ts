/**
 * @file src/runtime/utils/skPhoneMask.ts
 * Телефонная маска SkPhoneInput: строка-шаблон, где # — позиция цифры,
 * остальные знаки — шапка и разделители. Маска — единственный источник
 * правды: из неё выводится, сколько цифр ждать, какая шапка снимается
 * при вводе и что попадает в модель без разделителей. Фабрика собирает
 * набор чистых операций под конкретную строку — состояния нет, поэтому
 * маска легко покрывается юнит-тестами (как skDateMask).
 */

/** Маска по умолчанию — российский номер: пак родом из России, и это честно. */
export const SK_PHONE_DEFAULT_MASK = '+7 (###) ###-##-##'

/** Набор операций телефонной маски, собранный под строку-шаблон. */
export interface SkPhoneMaskApi {
  /** Шапка до первой позиции цифры («+7 (»). */
  prefix: string
  /** Цифры шапки (код страны): снимаются при вводе, попадают в normalized. */
  prefixDigits: string
  /** Сколько цифр вмещает маска — лимит набора и проверка полноты. */
  slots: number
  /** Локальные цифры → отображаемая строка; пустой набор — пустая строка. */
  format(digits: string): string
  /**
   * Введённый текст → локальные цифры: нецифры выбрасываются, шапочный код
   * страны в начале снимается; у маски по умолчанию ещё и восьмёрка-межгород.
   */
  parseDigits(value: string): string
  /** Полный ли номер: непустой набор добран до slots (пустое поле не ошибка). */
  isComplete(digits: string): boolean
  /** Сколько локальных цифр стоит левее позиции в отображаемой строке. */
  digitsBefore(display: string, pos: number): number
  /** Позиция каретки в отображаемой строке, когда слева от неё стоит count цифр. */
  caretPos(display: string, count: number): number
}

/** Телефонная маска: набор чистых операций под строку-шаблон (# — позиция цифры). */
export function createSkPhoneMask(mask: string): SkPhoneMaskApi {
  const firstSlot = mask.indexOf('#')
  const prefix = firstSlot === -1 ? mask : mask.slice(0, firstSlot)
  const slots = (mask.match(/#/g) ?? []).length
  const prefixDigits = prefix.replace(/\D/g, '')
  // Восьмёрка-выход в межгород — русская привычка набора: 8912… и 8800…
  // начинаются с 8, а городские 812, 800, 843 набираются как есть. У чужой
  // маски съедать ведущую восьмёрку — порча номера, поэтому только дефолт.
  const ruHabits = mask === SK_PHONE_DEFAULT_MASK

  const format = (digits: string): string => {
    if (!digits || firstSlot === -1) return ''
    let out = prefix
    let di = 0
    let i = firstSlot
    while (i < mask.length && di < digits.length) {
      if (mask.charAt(i) === '#') {
        out += digits.charAt(di++)
        i++
        continue
      }
      // Разделитель печатаем, только если за ним есть незаполненная позиция:
      // строка всегда кончается цифрой, как при наборе по одной
      let j = i
      while (j < mask.length && mask.charAt(j) !== '#') j++
      if (j >= mask.length) break
      out += mask.slice(i, j)
      i = j
    }
    return out
  }

  const parseDigits = (value: string): string => {
    let d = value.replace(/\D/g, '')
    // Код страны из шапки в начале снимается: 7912… — семёрка уже стоит
    // в маске; правило общее, работает и для +1, и для +44, и для +380
    if (prefixDigits && d.startsWith(prefixDigits) && d.length > prefixDigits.length) {
      d = d.slice(prefixDigits.length)
    } else if (ruHabits && d.length > 1 && d.charAt(0) === '8' && (d.charAt(1) === '9' || d.charAt(1) === '8')) {
      d = d.slice(1) // 8912…, 8800… — межгород; 812, 800, 843 не трогаем
    }
    return d.slice(0, slots)
  }

  const isComplete = (digits: string): boolean => digits.length > 0 && digits.length < slots

  const digitsBefore = (display: string, pos: number): number => {
    let count = 0
    for (let i = 0; i < pos && i < display.length; i++) {
      // Цифры шапки — не номер: у «+7 (912» семёрка в счёт локальных не идёт
      if (/\d/.test(display.charAt(i)) && i >= prefix.length) count++
    }
    return count
  }

  const caretPos = (display: string, count: number): number => {
    if (count <= 0) return display ? prefix.length : 0
    let seen = 0
    for (let i = 0; i < display.length; i++) {
      if (/\d/.test(display.charAt(i)) && i >= prefix.length) {
        seen++
        if (seen === count) return i + 1
      }
    }
    return display.length
  }

  return { prefix, prefixDigits, slots, format, parseDigits, isComplete, digitsBefore, caretPos }
}
