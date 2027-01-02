/**
 * Юнит-тесты чистых функций денежного поля (src/runtime/utils/skCurrency.ts):
 * пересчёт текста рублей ↔ целые копейки строго без плавающей точки (ловушки
 * float вроде 0.29*100 и 19.99*100, дополнение «249,9» → 24990, обрезка третьего
 * знака «1,005» → 100, лимит целой части и Number.MAX_SAFE_INTEGER, форматирование
 * ровно с двумя знаками без «-0» и экспоненты) и фильтр ввода/каретки поверх
 * skFilterNumberInput. Окружение — node (без DOM).
 */
import { describe, expect, it } from 'vitest'
import {
  skClampCurrencyKopecks,
  skCurrencyTextToKopecks,
  skFilterCurrencyInput,
  skKopecksToCurrencyText,
} from '../src/runtime/utils/skCurrency'

describe('skCurrencyTextToKopecks — текст рублей в целые копейки без float', () => {
  it('разбирает известные ловушки плавающей точки точно в целые копейки', () => {
    // float: 0.29 * 100 === 28.999999999999996, 19.99 * 100 === 1998.9999999999998
    expect(skCurrencyTextToKopecks('0,01')).toBe(1)
    expect(skCurrencyTextToKopecks('0.01')).toBe(1)
    expect(skCurrencyTextToKopecks('0,29')).toBe(29)
    expect(skCurrencyTextToKopecks('0.29')).toBe(29)
    expect(skCurrencyTextToKopecks('19,99')).toBe(1999)
    expect(skCurrencyTextToKopecks('19.99')).toBe(1999)
    expect(skCurrencyTextToKopecks('1.05')).toBe(105)
    expect(skCurrencyTextToKopecks('1,05')).toBe(105)
    expect(skCurrencyTextToKopecks('0,07')).toBe(7)
    expect(skCurrencyTextToKopecks('0,14')).toBe(14)
  })

  it('дополняет один знак дроби или пустой хвост нулями справа и целое переводит в копейки', () => {
    expect(skCurrencyTextToKopecks('249,9')).toBe(24990)
    expect(skCurrencyTextToKopecks('249.9')).toBe(24990)
    expect(skCurrencyTextToKopecks('249,90')).toBe(24990)
    expect(skCurrencyTextToKopecks('5')).toBe(500)
    expect(skCurrencyTextToKopecks('5,')).toBe(500)
    expect(skCurrencyTextToKopecks('5.')).toBe(500)
    expect(skCurrencyTextToKopecks(',5')).toBe(50)
    expect(skCurrencyTextToKopecks('.05')).toBe(5)
    expect(skCurrencyTextToKopecks('0')).toBe(0)
    expect(skCurrencyTextToKopecks('0,00')).toBe(0)
  })

  it('обрезает третий знак дробной части без округления (1,005 → 100)', () => {
    expect(skCurrencyTextToKopecks('1,005')).toBe(100)
    expect(skCurrencyTextToKopecks('1.009')).toBe(100)
    expect(skCurrencyTextToKopecks('1,999')).toBe(199)
    expect(skCurrencyTextToKopecks('0,999')).toBe(99)
  })

  it('пустая строка, пробелы, одиночный разделитель и текст без цифр дают null, а не 0', () => {
    expect(skCurrencyTextToKopecks('')).toBeNull()
    expect(skCurrencyTextToKopecks('   ')).toBeNull()
    expect(skCurrencyTextToKopecks(',')).toBeNull()
    expect(skCurrencyTextToKopecks('.')).toBeNull()
    expect(skCurrencyTextToKopecks('abc')).toBeNull()
    expect(skCurrencyTextToKopecks('₽')).toBeNull()
  })

  it('игнорирует мусорные символы и второй разделитель так же, как фильтр поля', () => {
    expect(skCurrencyTextToKopecks('1 250,5 ₽')).toBe(125050)
    expect(skCurrencyTextToKopecks('-42,50')).toBe(4250)
    expect(skCurrencyTextToKopecks('12,3,4')).toBe(1234)
  })

  it('не выдаёт сверхлимитные суммы за пределом Number.MAX_SAFE_INTEGER и никогда не даёт NaN/Infinity', () => {
    // 13 знаков целой части — максимум допустимого фильтра: 999 999 999 999,99 ₽
    const maxFiltered = skCurrencyTextToKopecks('9999999999999,99')
    expect(maxFiltered).toBe(999999999999999)
    expect(Number.isSafeInteger(maxFiltered)).toBe(true)

    // 14+ знаков целой части уже могут превысить MAX_SAFE_INTEGER — сверхлимит отклоняется
    expect(skCurrencyTextToKopecks('99999999999999,99')).toBeNull()
    expect(skCurrencyTextToKopecks('99999999999999999999999')).toBeNull()
    expect(skCurrencyTextToKopecks('90071992547409,92')).toBeNull() // 9007199254740992 > MAX_SAFE_INTEGER
    expect(skCurrencyTextToKopecks('90071992547409,91')).toBe(9007199254740991) // ровно MAX_SAFE_INTEGER
  })

  it('всегда возвращает целое число (Number.isInteger) и никогда строку', () => {
    for (const sample of ['0,01', '19,99', '249,9', '5', '1.05', '1000,10', '1234567890123,45']) {
      const k = skCurrencyTextToKopecks(sample)
      expect(typeof k).toBe('number')
      expect(Number.isInteger(k)).toBe(true)
      expect(k).not.toBe(-0)
    }
  })
})

describe('skKopecksToCurrencyText — целые копейки в текст рублей с двумя знаками', () => {
  it('форматирует ровно двумя знаками с запятой по умолчанию и точкой по параметру', () => {
    expect(skKopecksToCurrencyText(1)).toBe('0,01')
    expect(skKopecksToCurrencyText(1, '.')).toBe('0.01')
    expect(skKopecksToCurrencyText(29)).toBe('0,29')
    expect(skKopecksToCurrencyText(100)).toBe('1,00')
    expect(skKopecksToCurrencyText(100, '.')).toBe('1.00')
    expect(skKopecksToCurrencyText(24990)).toBe('249,90')
    expect(skKopecksToCurrencyText(24999)).toBe('249,99')
    expect(skKopecksToCurrencyText(500)).toBe('5,00')
    expect(skKopecksToCurrencyText(100000)).toBe('1000,00')
    expect(skKopecksToCurrencyText(100000, '.')).toBe('1000.00')
  })

  it('ноль — «0,00» без минуса и «-0», null/undefined — пустая строка, большие суммы — без экспоненты', () => {
    const zero = skKopecksToCurrencyText(0)
    expect(zero).toBe('0,00')
    expect(zero).not.toContain('-')
    expect(skKopecksToCurrencyText(null)).toBe('')
    expect(skKopecksToCurrencyText(undefined)).toBe('')
    expect(skKopecksToCurrencyText(NaN)).toBe('')
    const big = skKopecksToCurrencyText(999999999999999)
    expect(big).toBe('9999999999999,99')
    expect(big).not.toMatch(/e/i)
  })

  it('обратимость: копейки → текст → копейки даёт ровно исходное целое', () => {
    for (const k of [0, 1, 5, 10, 29, 99, 100, 105, 1999, 24990, 24999, 100000, 999999999999999]) {
      expect(skCurrencyTextToKopecks(skKopecksToCurrencyText(k))).toBe(k)
      expect(skCurrencyTextToKopecks(skKopecksToCurrencyText(k, '.'))).toBe(k)
    }
  })
})

describe('skFilterCurrencyInput — фильтр и каретка (переиспользует skFilterNumberInput)', () => {
  it('оставляет 2 знака дроби максимум, не более 13 знаков целой части, один разделитель', () => {
    expect(skFilterCurrencyInput('1 250,5678 ₽', 12, 12)).toEqual({ value: '1250,56', caret: 7 })
    expect(skFilterCurrencyInput('1,005', 5, 5)).toEqual({ value: '1,00', caret: 4 })
    expect(skFilterCurrencyInput('12.5,7', 6, 6)).toEqual({ value: '12.57', caret: 5 })
    expect(skFilterCurrencyInput('1234567890123456,7', 18, 18)).toEqual({ value: '1234567890123,7', caret: 15 })
  })

  it('каретка при правке середины не прыгает в конец, сырой мусор отбрасывается', () => {
    expect(skFilterCurrencyInput('12a34', 3, 3)).toEqual({ value: '1234', caret: 2 })
    expect(skFilterCurrencyInput('12,345', 4, 4)).toEqual({ value: '12,34', caret: 4 })
  })
})

describe('skClampCurrencyKopecks — границы min/max в копейках', () => {
  it('сравнивает копейки целочисленно (min=100 — 1 ₽, max=100000 — 1000 ₽)', () => {
    expect(skClampCurrencyKopecks(50, 100, 100000)).toBe(100)
    expect(skClampCurrencyKopecks(150000, 100, 100000)).toBe(100000)
    expect(skClampCurrencyKopecks(24999, 100, 100000)).toBe(24999)
    expect(skClampCurrencyKopecks(0, 0, 1000)).toBe(0)
  })

  it('без границ оставляет значение целым и неотрицательным, -0 → 0', () => {
    expect(skClampCurrencyKopecks(24990)).toBe(24990)
    expect(skClampCurrencyKopecks(-5)).toBe(0)
    expect(Object.is(skClampCurrencyKopecks(-0), -0)).toBe(false)
  })
})
