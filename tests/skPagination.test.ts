import { describe, expect, it } from 'vitest'
import { skPaginationPages } from '../src/runtime/utils/skPagination'

describe('skPaginationPages — классическое окно (990 страниц)', () => {
  it('середина: 1 … 10 11 12 … 990', () => {
    expect(skPaginationPages(990, 11)).toEqual([1, '…', 10, 11, 12, '…', 990])
  })
  it('первая страница: окно добирается вправо — 1 2 3 4 5 … 990', () => {
    expect(skPaginationPages(990, 1)).toEqual([1, 2, 3, 4, 5, '…', 990])
  })
  it('вторая страница: то же доборное окно, ряд не дёргается', () => {
    expect(skPaginationPages(990, 2)).toEqual([1, 2, 3, 4, 5, '…', 990])
  })
  it('третья страница: ещё добор, многоточие появляется с 4-й', () => {
    expect(skPaginationPages(990, 3)).toEqual([1, 2, 3, 4, 5, '…', 990])
    expect(skPaginationPages(990, 4)).toEqual([1, '…', 3, 4, 5, '…', 990])
  })
  it('последняя страница: 1 … 986 987 988 989 990', () => {
    expect(skPaginationPages(990, 990)).toEqual([1, '…', 986, 987, 988, 989, 990])
  })
  it('предпоследняя: тоже полное окно у края', () => {
    expect(skPaginationPages(990, 989)).toEqual([1, '…', 986, 987, 988, 989, 990])
  })
  it('окно ±2: 1 … 9 10 11 12 13 … 990', () => {
    expect(skPaginationPages(990, 11, 2)).toEqual([1, '…', 9, 10, 11, 12, 13, '…', 990])
  })
  it('±2 у краёв: добор до семи номеров', () => {
    expect(skPaginationPages(990, 1, 2)).toEqual([1, 2, 3, 4, 5, 6, 7, '…', 990])
    expect(skPaginationPages(990, 990, 2)).toEqual([1, '…', 984, 985, 986, 987, 988, 989, 990])
  })
})

describe('skPaginationPages — мало страниц: все подряд без многоточий', () => {
  it('1, 2, 3, 5, 7 страниц', () => {
    expect(skPaginationPages(1, 1)).toEqual([1])
    expect(skPaginationPages(2, 2)).toEqual([1, 2])
    expect(skPaginationPages(3, 2)).toEqual([1, 2, 3])
    expect(skPaginationPages(5, 3)).toEqual([1, 2, 3, 4, 5])
    expect(skPaginationPages(7, 4)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })
  it('9 страниц — граница полного ряда; 10 уже с многоточием', () => {
    expect(skPaginationPages(9, 5)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(skPaginationPages(10, 1)).toEqual([1, 2, 3, 4, 5, '…', 10])
    expect(skPaginationPages(10, 10)).toEqual([1, '…', 6, 7, 8, 9, 10])
    expect(skPaginationPages(10, 5)).toEqual([1, '…', 4, 5, 6, '…', 10])
  })
  it('siblings=0: только края и текущая', () => {
    expect(skPaginationPages(990, 11, 0)).toEqual([1, '…', 11, '…', 990])
  })
})

describe('skPaginationPages — мусорные входы приводятся к безопасным', () => {
  it('NaN и нули везде — одна страница', () => {
    expect(skPaginationPages(Number.NaN, Number.NaN)).toEqual([1])
    expect(skPaginationPages(0, 0)).toEqual([1])
    expect(skPaginationPages(-5, 3)).toEqual([1])
  })
  it('мусорная текущая страница зажимается в границы: NaN → первая, 5000 → последняя', () => {
    expect(skPaginationPages(990, Number.NaN)).toEqual([1, 2, 3, 4, 5, '…', 990])
    expect(skPaginationPages(990, -3)).toEqual([1, 2, 3, 4, 5, '…', 990])
    expect(skPaginationPages(990, 5000)).toEqual([1, '…', 986, 987, 988, 989, 990])
    expect(skPaginationPages(990, Number.POSITIVE_INFINITY)).toEqual([1, 2, 3, 4, 5, '…', 990])
  })
  it('дробная страница отбрасывается к целой: 11.9 → окно 11-й', () => {
    expect(skPaginationPages(990, 11.9)).toEqual([1, '…', 10, 11, 12, '…', 990])
  })
  it('мусорные siblings: NaN → дефолт 1, отрицательные и Infinity → 0/1', () => {
    expect(skPaginationPages(990, 11, Number.NaN)).toEqual([1, '…', 10, 11, 12, '…', 990])
    expect(skPaginationPages(990, 11, -5)).toEqual([1, '…', 11, '…', 990])
    expect(skPaginationPages(990, 11, Number.POSITIVE_INFINITY)).toEqual([1, '…', 10, 11, 12, '…', 990])
  })
})
