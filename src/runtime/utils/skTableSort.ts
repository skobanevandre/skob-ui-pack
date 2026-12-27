/**
 * skTableSort — чистая сортировка строк таблицы: числа сравниваются числово,
 * остальное — localeCompare с локалью потребителя. null и undefined всегда
 * в конце, независимо от направления; два пустых значения равны (0) —
 * порядок таких строк гарантированно не меняется. Возвращает новый массив,
 * исходный не трогает.
 */
export type SkTableSortDir = 'asc' | 'desc'

export function skTableSort<T extends Record<string, unknown>>(
  rows: T[],
  key: string,
  direction: SkTableSortDir,
  locale: string,
): T[] {
  const dir = direction === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    const av = a[key]
    const bv = b[key]
    if (av == null && bv == null) return 0
    if (av == null) return 1
    if (bv == null) return -1
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir
    return String(av).localeCompare(String(bv), locale) * dir
  })
}
