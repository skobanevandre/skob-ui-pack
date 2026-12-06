import { describe, expect, it } from 'vitest'
import { createSkDateMask } from '../src/runtime/utils/skDateMask'

const ru = createSkDateMask({ order: 'dmy', separator: '.' })
const en = createSkDateMask({ order: 'mdy', separator: '/' })

describe('format (печать цифр в маску)', () => {
  it('ru: разделители после второй и четвёртой цифры', () => {
    expect(ru.format('')).toBe('')
    expect(ru.format('01')).toBe('01')
    expect(ru.format('0102')).toBe('01.02')
    expect(ru.format('01022')).toBe('01.02.2')
    expect(ru.format('01022026')).toBe('01.02.2026')
  })

  it('en: тот же принцип с другим разделителем', () => {
    expect(en.format('12252026')).toBe('12/25/2026')
  })
})

describe('isValid (ограничения слотов)', () => {
  it('ru: день ≤31, месяц ≤12, год не с нуля', () => {
    expect(ru.isValid('31012026')).toBe(true)
    expect(ru.isValid('01012026')).toBe(true)
    expect(ru.isValid('32012026')).toBe(false) // день 32
    expect(ru.isValid('31262026')).toBe(false) // месяц 26: десятки > 1
    expect(ru.isValid('00122026')).toBe(false) // день 00
    expect(ru.isValid('01002026')).toBe(false) // месяц 00
    expect(ru.isValid('01122026')).toBe(true)
    expect(ru.isValid('10122026')).toBe(true)
    expect(ru.isValid('')).toBe(true) // пустая строка валидна — печать с нуля
  })

  it('ru: при максимальных десятках единицы ограничены', () => {
    expect(ru.isValid('31012026')).toBe(true)
    expect(ru.isValid('32012026')).toBe(false) // при «3…» день только 30–31
    expect(ru.isValid('13012026')).toBe(true)
    expect(ru.isValid('15012026')).toBe(true)
    expect(ru.isValid('01132026')).toBe(false) // при «1…» месяц только 10–12
  })

  it('en: месяц ≤12 в начале, день ≤31 вторым', () => {
    expect(en.isValid('12252026')).toBe(true) // 25 декабря
    expect(en.isValid('25122026')).toBe(false) // «месяц 25» — нет
    expect(en.isValid('13122026')).toBe(false) // месяц 13
    expect(en.isValid('01312026')).toBe(true) // 31 января
  })

  it('частичный набор валиден, пока цифры не нарушают слоты', () => {
    expect(ru.isValid('3')).toBe(true)
    expect(ru.isValid('4')).toBe(false)
    expect(ru.isValid('31')).toBe(true)
    expect(en.isValid('1')).toBe(true)
    expect(en.isValid('2')).toBe(false)
  })
})

describe('digitsToIso (реальность даты)', () => {
  it('ru: реальная дата собирается, 31.02 — null', () => {
    expect(ru.digitsToIso('01022026')).toBe('2026-02-01')
    expect(ru.digitsToIso('31022026')).toBe(null)
  })

  it('en: части читаются в порядке месяц-день', () => {
    expect(en.digitsToIso('12252026')).toBe('2026-12-25')
    expect(en.digitsToIso('01312026')).toBe('2026-01-31')
    expect(en.digitsToIso('02312026')).toBe(null) // 31 февраля
  })

  it('неполный набор — null', () => {
    expect(ru.digitsToIso('0102202')).toBe(null)
  })
})

describe('isoToDisplay (значение поля)', () => {
  it('ru: DD.MM.YYYY', () => {
    expect(ru.isoToDisplay('2026-02-01')).toBe('01.02.2026')
  })

  it('en: MM/DD/YYYY', () => {
    expect(en.isoToDisplay('2026-12-25')).toBe('12/25/2026')
  })

  it('пустое значение — пустая строка', () => {
    expect(ru.isoToDisplay(null)).toBe('')
    expect(ru.isoToDisplay('')).toBe('')
  })
})

describe('parsePasted (вставка из буфера)', () => {
  it('локальный формат берётся по цифрам: ru «ДД.ММ.ГГГГ»', () => {
    expect(ru.parsePasted('25.12.2026')).toBe('25122026')
    expect(ru.parsePasted('25/12/2026')).toBe('25122026')
  })

  it('локальный формат на en: «MM/DD/YYYY»', () => {
    expect(en.parsePasted('12/25/2026')).toBe('12252026')
  })

  it('ISO «ГГГГ-ММ-ДД» раскладывается по частям локальной маски', () => {
    expect(ru.parsePasted('2026-12-25')).toBe('25122026')
    expect(en.parsePasted('2026-12-25')).toBe('12252026')
  })

  it('ISO-дата, которой не существует, — по сырым цифрам (валидация слотов отсечёт при применении)', () => {
    // 31.02 не существует: ISO-ветка не срабатывает, остаётся чистый набор цифр
    expect(ru.parsePasted('2026-02-31')).toBe('20260231')
  })

  it('текст без цифр вообще — пустые цифры', () => {
    expect(ru.parsePasted('abc')).toBe('')
  })
})

describe('digitsBefore / caretPos (каретка)', () => {
  it('ru: цифры левее позиции, разделители не считаются', () => {
    expect(ru.digitsBefore('01.02.2026', 3)).toBe(2)
    expect(ru.digitsBefore('01.02.2026', 6)).toBe(4)
    expect(ru.digitsBefore('01.02.2026', 0)).toBe(0)
    expect(ru.digitsBefore('01.02.2026', 99)).toBe(8)
  })

  it('позиция каретки по числу цифр слева', () => {
    expect(ru.caretPos('01.02.2026', 0)).toBe(0)
    expect(ru.caretPos('01.02.2026', 2)).toBe(3) // после первой точки
    expect(ru.caretPos('01.02.2026', 4)).toBe(6) // после второй точки
    expect(ru.caretPos('01.02.2026', 8)).toBe(10)
    expect(ru.caretPos('01', 2)).toBe(2) // не дальше конца строки
  })
})
