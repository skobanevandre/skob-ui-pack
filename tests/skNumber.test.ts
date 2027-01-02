/**
 * Юнит-тесты чистых функций числового поля (src/runtime/utils/skNumber.ts):
 * фильтр ввода и вставки с позицией каретки, разбор текста в number | null
 * и округление/клэмп на blur и Enter. Окружение — node (без DOM).
 */
import { describe, expect, it } from 'vitest'
import { skClampNumber, skFilterNumberInput, skNumberDecimals, skParseNumberInput } from '../src/runtime/utils/skNumber'

describe('skNumberDecimals — нормализация числа знаков', () => {
  it('undefined, 0, отрицательные, NaN и Infinity дают 0', () => {
    expect(skNumberDecimals(undefined)).toBe(0)
    expect(skNumberDecimals(0)).toBe(0)
    expect(skNumberDecimals(-2)).toBe(0)
    expect(skNumberDecimals(-0.5)).toBe(0)
    expect(skNumberDecimals(NaN)).toBe(0)
    expect(skNumberDecimals(Infinity)).toBe(0)
  })

  it('положительные целые сохраняются, дробные округляются вниз', () => {
    expect(skNumberDecimals(2)).toBe(2)
    expect(skNumberDecimals(3)).toBe(3)
    expect(skNumberDecimals(1.9)).toBe(1)
    expect(skNumberDecimals(0.5)).toBe(0)
  })
})

describe('skFilterNumberInput — целые (decimals = 0)', () => {
  it('оставляет только цифры, разделители отбрасываются', () => {
    expect(skFilterNumberInput('12345', 5, 5, 0).value).toBe('12345')
    expect(skFilterNumberInput('12,34', 5, 5, 0).value).toBe('1234')
    expect(skFilterNumberInput('12.34', 5, 5, 0).value).toBe('1234')
  })

  it('отбрасывает минус, плюс, пробелы, валюту, буквы и e', () => {
    expect(skFilterNumberInput('-42', 3, 3, 0).value).toBe('42')
    expect(skFilterNumberInput('+7', 2, 2, 0).value).toBe('7')
    expect(skFilterNumberInput('1e5', 3, 3, 0).value).toBe('15')
    expect(skFilterNumberInput('1E-3', 4, 4, 0).value).toBe('13')
    expect(skFilterNumberInput('abc', 3, 3, 0).value).toBe('')
    expect(skFilterNumberInput('   ', 3, 3, 0).value).toBe('')
    expect(skFilterNumberInput('1 250 ₽', 8, 8, 0).value).toBe('1250')
  })

  it('пустая строка остаётся пустой с кареткой 0 (очистка до пусто)', () => {
    expect(skFilterNumberInput('', 0, 0, 0)).toEqual({ value: '', caret: 0 })
    expect(skFilterNumberInput('abc', 3, 3, 0)).toEqual({ value: '', caret: 0 })
    expect(skFilterNumberInput('', 10, 10, 0)).toEqual({ value: '', caret: 0 })
  })

  it('отрицательный decimals ведёт себя как 0', () => {
    expect(skFilterNumberInput('12,5', 4, 4, -2)).toEqual({ value: '125', caret: 3 })
  })
})

describe('skFilterNumberInput — дробные (decimals > 0)', () => {
  it('принимает и русскую запятую, и точку, сохраняя введённый символ в тексте', () => {
    expect(skFilterNumberInput('12,5', 4, 4, 2).value).toBe('12,5')
    expect(skFilterNumberInput('12.5', 4, 4, 2).value).toBe('12.5')
    expect(skFilterNumberInput(',5', 2, 2, 2).value).toBe(',5')
    expect(skFilterNumberInput('12,', 3, 3, 2).value).toBe('12,')
  })

  it('оставляет не более одного разделителя', () => {
    expect(skFilterNumberInput('12,5.7', 6, 6, 2).value).toBe('12,57')
    expect(skFilterNumberInput('12,5.7', 6, 6, 1).value).toBe('12,5')
    expect(skFilterNumberInput('12.5,7', 6, 6, 2).value).toBe('12.57')
    expect(skFilterNumberInput(',.', 2, 2, 2).value).toBe(',')
  })

  it('ограничивает дробную часть decimals знаками И при наборе, И при вставке', () => {
    expect(skFilterNumberInput('12,3456', 7, 7, 2).value).toBe('12,34')
    expect(skFilterNumberInput('12.3456', 7, 7, 3).value).toBe('12.345')
    expect(skFilterNumberInput('1 250,5678 ₽', 12, 12, 2)).toEqual({ value: '1250,56', caret: 7 })
  })

  it('при вставке «1 250,5 ₽» остаётся «1250,5», мусор исчезает целиком', () => {
    expect(skFilterNumberInput('1 250,5 ₽', 9, 9, 2)).toEqual({ value: '1250,5', caret: 6 })
    expect(skFilterNumberInput('1\u00A0000,25', 8, 8, 2)).toEqual({ value: '1000,25', caret: 7 })
    const messy = '(123) abc-45'
    expect(skFilterNumberInput(messy, messy.length, messy.length, 2)).toEqual({ value: '12345', caret: 5 })
  })

  it('позиция каретки при правке середины: отброшенные знаки до курсора не сдвигают её', () => {
    // Пользователь напечатал «a» после «12» в «1234»: raw = «12a34», курсор после «a» (3)
    expect(skFilterNumberInput('12a34', 3, 3, 0)).toEqual({ value: '1234', caret: 2 })
    // Два мусорных символа до курсора
    expect(skFilterNumberInput('ab12cd3', 6, 6, 0)).toEqual({ value: '123', caret: 2 })
    // Мусор строго после курсора — позиция курсора не меняется
    expect(skFilterNumberInput('12a34', 2, 2, 0)).toEqual({ value: '1234', caret: 2 })
    // Второй разделитель слева от курсора: каретка остаётся после «2», а не прыгает в конец
    expect(skFilterNumberInput('1,2,3', 4, 4, 2)).toEqual({ value: '1,23', caret: 3 })
    expect(skFilterNumberInput('1,2,3', 5, 5, 2)).toEqual({ value: '1,23', caret: 4 })
  })

  it('вставка в середину: каретка сразу за уцелевшей частью вставленного диапазона', () => {
    // Поле «100», курсор после «1» (1), вставлено «x25,» (длина 4) → raw = «1x25,00»
    // Оставлено «125,00»; исходные «00» после курсора ушли в дробную часть, каретка — перед ними
    expect(skFilterNumberInput('1x25,00', 1, 5, 2)).toEqual({ value: '125,00', caret: 4 })
    // Замена выделенного диапазона «2345» (индексы 1..5) в «123456» на «99 ₽» (длина 4)
    const pasted = '99 ₽'
    const start = 1
    const raw = '1' + pasted + '6'
    expect(skFilterNumberInput(raw, start, start + pasted.length, 0)).toEqual({ value: '1996', caret: 3 })
  })

  it('вставка отрицательного числа снимает минус и фильтрует знаки', () => {
    expect(skFilterNumberInput('-12,5', 5, 5, 2)).toEqual({ value: '12,5', caret: 4 })
    expect(skFilterNumberInput('-0,05', 5, 5, 2)).toEqual({ value: '0,05', caret: 4 })
  })

  it('при null-позициях каретка ставится в конец отфильтрованной строки', () => {
    expect(skFilterNumberInput('12a3', null, null, 0)).toEqual({ value: '123', caret: 3 })
    expect(skFilterNumberInput('12a3', 2, null, 0)).toEqual({ value: '123', caret: 2 })
  })
})

describe('skParseNumberInput — разбор текста в number | null', () => {
  it('запятая и точка одинаково распознаются как десятичный разделитель', () => {
    expect(skParseNumberInput('12,5')).toBe(12.5)
    expect(skParseNumberInput('12.5')).toBe(12.5)
    expect(skParseNumberInput(' 12,5 ')).toBe(12.5)
    expect(skParseNumberInput('1,250')).toBe(1.25)
    expect(skParseNumberInput('1250,5')).toBe(1250.5)
  })

  it('0 — число 0, а не null; дробный хвост «12,» — 12; ведущий разделитель — 0.x', () => {
    expect(skParseNumberInput('0')).toBe(0)
    expect(skParseNumberInput('0,0')).toBe(0)
    expect(skParseNumberInput('12,')).toBe(12)
    expect(skParseNumberInput('12.')).toBe(12)
    expect(skParseNumberInput(',5')).toBe(0.5)
    expect(skParseNumberInput('.5')).toBe(0.5)
  })

  it('пусто, пробелы, одиночный разделитель и нечисловой текст дают null', () => {
    expect(skParseNumberInput('')).toBeNull()
    expect(skParseNumberInput('   ')).toBeNull()
    expect(skParseNumberInput(',')).toBeNull()
    expect(skParseNumberInput('.')).toBeNull()
    expect(skParseNumberInput('abc')).toBeNull()
    expect(skParseNumberInput('1,2,3')).toBeNull()
    expect(skParseNumberInput('1.2.3')).toBeNull()
    expect(skParseNumberInput('1e')).toBeNull()
    expect(skParseNumberInput('NaN')).toBeNull()
    expect(skParseNumberInput('Infinity')).toBeNull()
    expect(skParseNumberInput('-Infinity')).toBeNull()
  })
})

describe('skClampNumber — округление и границы на blur / Enter', () => {
  it('округляет до decimals знаков, отрицательный decimals — как 0', () => {
    expect(skClampNumber(12.345, undefined, undefined, 2)).toBe(12.35)
    expect(skClampNumber(12.344, undefined, undefined, 2)).toBe(12.34)
    expect(skClampNumber(1.23456, undefined, undefined, 3)).toBe(1.235)
    expect(skClampNumber(5.6, undefined, undefined, 0)).toBe(6)
    expect(skClampNumber(5.4, undefined, undefined, -3)).toBe(5)
    expect(skClampNumber(12.5, undefined, undefined, 0)).toBe(13)
  })

  it('клэмпит в min и max, если они заданы', () => {
    expect(skClampNumber(0, 1, 100, 0)).toBe(1)
    expect(skClampNumber(0.5, 1, 100, 2)).toBe(1)
    expect(skClampNumber(150, 1, 100, 0)).toBe(100)
    expect(skClampNumber(50, 1, 100, 0)).toBe(50)
    expect(skClampNumber(3, 10, undefined, 0)).toBe(10)
    expect(skClampNumber(500, undefined, 100, 0)).toBe(100)
    // Сначала округление, затем точные границы
    expect(skClampNumber(0.1, 0.5, undefined, 2)).toBe(0.5)
    expect(skClampNumber(12.4, 12.45, undefined, 0)).toBe(12.45)
  })

  it('нормализует -0 в 0 и переживает нечисловые значения', () => {
    const zero = skClampNumber(-0, undefined, undefined, 2)
    expect(zero).toBe(0)
    expect(Object.is(zero, -0)).toBe(false)
    expect(skClampNumber(NaN, 5, 10, 0)).toBe(0)
    expect(skClampNumber(Infinity, undefined, 10, 0)).toBe(0)
  })
})
