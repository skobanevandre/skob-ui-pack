import { describe, expect, it } from 'vitest'
import { SK_PHONE_DEFAULT_MASK, createSkPhoneMask } from '../src/runtime/utils/skPhoneMask'

const ru = createSkPhoneMask(SK_PHONE_DEFAULT_MASK)
const us = createSkPhoneMask('+1 (###) ###-####')
const ua = createSkPhoneMask('+380 ## ###-##-##')
const bare = createSkPhoneMask('(###) ###-####') // шапка без кода страны

describe('разбор маски (шапка, код страны, число цифр)', () => {
  it('дефолт: шапка «+7 (», код 7, десять цифр', () => {
    expect(ru.prefix).toBe('+7 (')
    expect(ru.prefixDigits).toBe('7')
    expect(ru.slots).toBe(10)
  })

  it('своя маска: код и число цифр из строки', () => {
    expect(us.prefix).toBe('+1 (')
    expect(us.prefixDigits).toBe('1')
    expect(us.slots).toBe(10)
    expect(ua.prefixDigits).toBe('380')
    expect(ua.slots).toBe(9)
  })

  it('маска без кода страны: normalized без префикса', () => {
    expect(bare.prefixDigits).toBe('')
    expect(bare.slots).toBe(10)
  })
})

describe('format (печать цифр в маску)', () => {
  it('разделители появляются по мере ввода, строка кончается цифрой', () => {
    expect(ru.format('')).toBe('')
    expect(ru.format('9')).toBe('+7 (9')
    expect(ru.format('912')).toBe('+7 (912')
    expect(ru.format('9123')).toBe('+7 (912) 3')
    expect(ru.format('9123456789')).toBe('+7 (912) 345-67-89')
  })

  it('своя маска печатается по своим разделителям', () => {
    expect(us.format('8001234567')).toBe('+1 (800) 123-4567')
    expect(ua.format('912345678')).toBe('+380 91 234-56-78')
  })

  it('лишние цифры сверх мест маски не печатаются', () => {
    expect(ru.format('91234567890')).toBe('+7 (912) 345-67-89')
  })
})

describe('parseDigits (введённый текст → локальные цифры)', () => {
  it('нецифры выбрасываются, лишние цифры обрезаются до мест маски', () => {
    expect(ru.parseDigits('+7 (912) 345-67-89')).toBe('9123456789')
    expect(ru.parseDigits('8 800 123-45-67')).toBe('8001234567')
    expect(ru.parseDigits('abc')).toBe('')
    expect(ru.parseDigits('91234567890')).toBe('9123456789')
  })

  it('шапочный код страны снимается: 7912… — семёрка уже в маске', () => {
    expect(ru.parseDigits('79123456789')).toBe('9123456789')
    expect(us.parseDigits('18001234567')).toBe('8001234567')
    expect(ua.parseDigits('380912345678')).toBe('912345678')
  })

  it('одиночная цифра кода страны не снимается — это может быть начало номера', () => {
    expect(ru.parseDigits('7')).toBe('7')
    expect(us.parseDigits('1')).toBe('1')
  })

  it('восьмёрка-межгород только у дефолтной маски: 8912… и 8800…, но не 812/843', () => {
    expect(ru.parseDigits('89123456789')).toBe('9123456789')
    expect(ru.parseDigits('88001234567')).toBe('8001234567')
    expect(ru.parseDigits('8121234567')).toBe('8121234567') // городской код как есть
  })

  it('у своей маски ведущая восьмёрка — часть номера и не трогается', () => {
    expect(us.parseDigits('8801234567')).toBe('8801234567')
    expect(us.parseDigits('8121234567')).toBe('8121234567')
  })
})

describe('isComplete (полнота по числу мест маски)', () => {
  it('пустое поле не ошибка, недобор — ошибка, полное — нет', () => {
    expect(ru.isComplete('')).toBe(false)
    expect(ru.isComplete('912345678')).toBe(true) // 9 из 10
    expect(ru.isComplete('9123456789')).toBe(false)
    expect(ua.isComplete('912345678')).toBe(false)
    expect(ua.isComplete('91234567')).toBe(true) // 8 из 9
  })
})

describe('каретка (шапочные цифры — не номер)', () => {
  it('digitsBefore не считает семёрку из шапки «+7»', () => {
    expect(ru.digitsBefore('+7 (912) 3', 9)).toBe(3)
    expect(ru.digitsBefore('+7 (912', 6)).toBe(2)
    expect(us.digitsBefore('+1 (800', 6)).toBe(2)
  })

  it('caretPos: ноль цифр — сразу за шапкой, дальше — за n-й цифрой номера', () => {
    expect(ru.caretPos('', 0)).toBe(0)
    expect(ru.caretPos('+7 (9', 0)).toBe(4)
    expect(ru.caretPos('+7 (912) 3', 4)).toBe(10)
    expect(ru.caretPos('+7 (912) 345-67-89', 10)).toBe(18)
  })
})
