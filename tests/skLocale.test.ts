import { describe, expect, it, beforeEach } from 'vitest'
import { resolveSkLocale } from '../src/runtime/locales'
import { pluralRu, skLocaleRu } from '../src/runtime/locales/ru'
import { skLocaleEn } from '../src/runtime/locales/en'
import { __resetStates, __setSkobUiLocale } from './stubs/imports'
import { useSkLocale } from '../src/runtime/composables/useSkLocale'

/** Рекурсивная форма значения: 'string' | 'function' | 'array:<длина>' */
function shapeOf(value: unknown): string | Record<string, unknown> {
  if (typeof value === 'function') return 'function'
  if (Array.isArray(value)) return `array:${value.length}`
  if (typeof value === 'object' && value !== null) {
    const out: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(value)) out[key] = shapeOf(item)
    return out
  }
  return 'string'
}

describe('словари локалей', () => {
  it('ru и en — одинаковая форма: ключи, типы значений, длины массивов', () => {
    expect(shapeOf(skLocaleEn)).toEqual(shapeOf(skLocaleRu))
  })

  it('в обоих словарях 12 месяцев и 7 дней недели', () => {
    for (const dict of [skLocaleRu, skLocaleEn]) {
      expect(dict.datePicker.months).toHaveLength(12)
      expect(dict.datePicker.weekdays).toHaveLength(7)
      expect(dict.workCalendar.months).toHaveLength(12)
      expect(dict.workCalendar.weekdays).toHaveLength(7)
    }
  })

  it('конвенции: ru — неделя с понедельника и DMY, en — с воскресенья и MDY', () => {
    expect(skLocaleRu.datePicker.firstDayOfWeek).toBe(1)
    expect(skLocaleRu.datePicker.mask).toEqual({ order: 'dmy', separator: '.' })
    expect(skLocaleEn.datePicker.firstDayOfWeek).toBe(0)
    expect(skLocaleEn.datePicker.mask).toEqual({ order: 'mdy', separator: '/' })
  })

  it('дни недели начинаются с первого дня недели', () => {
    expect(skLocaleRu.workCalendar.weekdays[0]).toBe('Пн')
    expect(skLocaleEn.workCalendar.weekdays[0]).toBe('Su')
  })
})

describe('pluralRu', () => {
  it('классические формы: 1 строка, 2 строки, 5 строк', () => {
    const forms: [string, string, string] = ['строка', 'строки', 'строк']
    expect(pluralRu(1, forms)).toBe('строка')
    expect(pluralRu(2, forms)).toBe('строки')
    expect(pluralRu(5, forms)).toBe('строк')
  })

  it('исключения на 11–14 и обратно на 21, 101', () => {
    const forms: [string, string, string] = ['строка', 'строки', 'строк']
    expect(pluralRu(11, forms)).toBe('строк')
    expect(pluralRu(12, forms)).toBe('строк')
    expect(pluralRu(14, forms)).toBe('строк')
    expect(pluralRu(21, forms)).toBe('строка')
    expect(pluralRu(101, forms)).toBe('строка')
    expect(pluralRu(111, forms)).toBe('строк')
  })
})

describe('resolveSkLocale', () => {
  it('известная локаль — её словарь', () => {
    expect(resolveSkLocale('ru')).toBe(skLocaleRu)
    expect(resolveSkLocale('en')).toBe(skLocaleEn)
  })

  it('неизвестная локаль — базовый русский', () => {
    expect(resolveSkLocale('de')).toBe(skLocaleRu)
    expect(resolveSkLocale('')).toBe(skLocaleRu)
  })
})

describe('useSkLocale (на стабе #imports)', () => {
  beforeEach(() => {
    __resetStates()
    __setSkobUiLocale(undefined)
  })

  it('без опции модуля — базовый ru', () => {
    const { locale, dict } = useSkLocale()
    expect(locale.value).toBe('ru')
    expect(dict.value).toBe(skLocaleRu)
  })

  it('дефолт берётся из опции модуля (runtimeConfig)', () => {
    __setSkobUiLocale('en')
    const { locale, dict } = useSkLocale()
    expect(locale.value).toBe('en')
    expect(dict.value).toBe(skLocaleEn)
  })

  it('переключение locale на лету меняет словарь', () => {
    const { locale, dict } = useSkLocale()
    locale.value = 'en'
    expect(dict.value.table.empty).toBe('No data')
    locale.value = 'ru'
    expect(dict.value.table.empty).toBe('Нет данных')
  })

  it('инфо-строка пагинации: русская плюрализация', () => {
    const { dict } = useSkLocale()
    expect(dict.value.pagination.info(1, 5, 1)).toBe('1 / 5 · 1 строка')
    expect(dict.value.pagination.info(2, 5, 3)).toBe('2 / 5 · 3 строки')
    expect(dict.value.pagination.info(3, 5, 11)).toBe('3 / 5 · 11 строк')
  })

  it('инфо-строка пагинации на en: row/rows', () => {
    __setSkobUiLocale('en')
    const { dict } = useSkLocale()
    expect(dict.value.pagination.info(1, 5, 1)).toBe('1 / 5 · 1 row')
    expect(dict.value.pagination.info(2, 5, 5)).toBe('2 / 5 · 5 rows')
  })
})
