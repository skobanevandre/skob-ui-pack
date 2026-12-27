import { describe, expect, it } from 'vitest'
import { skTableSort } from '../src/runtime/utils/skTableSort'

describe('skTableSort', () => {
  const rows = [
    { id: 1, name: 'Яна', age: 31 },
    { id: 2, name: 'Борис', age: 25 },
    { id: 3, name: 'Анна', age: null },
    { id: 4, name: 'Вера', age: 40 },
    { id: 5, name: null },
  ]

  it('asc: числа по возрастанию, null и undefined в конце', () => {
    const out = skTableSort(rows, 'age', 'asc', 'ru')
    // 25, 31, 40 — числа; null и undefined — всегда в конце
    expect(out.map((r) => r.id)).toEqual([2, 1, 4, 3, 5])
  })

  it('desc: числа в обратном порядке, null и undefined остаются в конце', () => {
    const out = skTableSort(rows, 'age', 'desc', 'ru')
    // 40, 31, 25; пустые значения не вскакивают в начало при убывании
    expect(out.map((r) => r.id)).toEqual([4, 1, 2, 3, 5])
  })

  it('строки: localeCompare с переданной локалью', () => {
    const out = skTableSort(rows, 'name', 'asc', 'ru')
    // Анна, Борис, Вера, Яна — по правилам локали; null — в конце
    expect(out.map((r) => r.id)).toEqual([3, 2, 4, 1, 5])
  })

  it('исходный массив не трогает', () => {
    skTableSort(rows, 'age', 'asc', 'ru')
    expect(rows.map((r) => r.id)).toEqual([1, 2, 3, 4, 5])
  })

  it('два пустых значения равны — пара null/null сохраняет порядок', () => {
    const pair = [
      { id: 1, age: null },
      { id: 2, age: null },
    ]
    expect(skTableSort(pair, 'age', 'asc', 'ru').map((r) => r.id)).toEqual([1, 2])
    expect(skTableSort(pair, 'age', 'desc', 'ru').map((r) => r.id)).toEqual([1, 2])
  })
})
