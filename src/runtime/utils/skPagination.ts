/**
 * @file src/runtime/utils/skPagination.ts
 * Окно видимых страниц SkPagination — чистая функция без состояния:
 * компонент подставляет total/current/siblings, тесты гоняют напрямую.
 * Классическая раскладка: первая и последняя страницы видны всегда,
 * вокруг текущей — окно из siblings соседей с каждой стороны; у краёв
 * списка недостающие соседи добираются с противоположной стороны, чтобы
 * ряд кнопок не прыгал по ширине. Мало страниц — все подряд, без '…'.
 * Мусорные входы (NaN, Infinity, отрицательные, дробные) приводятся
 * к безопасным целым — «1 … 990» без соседей больше не воспроизводится.
 */

/** Элемент ряда видимых страниц: номер или многоточие-разделитель. */
export type SkPaginationItem = number | '…'

/**
 * Классическое окно пагинации. siblings — число соседей вокруг текущей
 * страницы с каждой стороны (по умолчанию 1): в середине списка видны
 * края, два многоточия и блок «10 11 12». Полный ряд с двумя многоточиями
 * занимает siblings*2 + 7 ячеек, поэтому при total ≤ siblings*2 + 7
 * показываются все страницы подряд.
 */
export function skPaginationPages(totalPages: number, current: number, siblings = 1): SkPaginationItem[] {
  const finite = (value: number, fallback: number): number =>
    Number.isFinite(value) ? Math.trunc(value) : fallback
  const total = Math.max(1, finite(totalPages, 1))
  const page = Math.min(total, Math.max(1, finite(current, 1)))
  const windowSize = Math.max(0, finite(siblings, 1))

  const range = (from: number, to: number): number[] => {
    const out: number[] = []
    for (let i = from; i <= to; i++) out.push(i)
    return out
  }

  // Мало страниц — все подряд, без многоточий (крайние всегда видны).
  if (total <= windowSize * 2 + 7) return range(1, total)

  const left = Math.max(page - windowSize, 1)
  const right = Math.min(page + windowSize, total)
  const showLeftDots = left > 2
  const showRightDots = right < total - 1

  // Окно у левого края: добираем номера справа, чтобы ряд не схлопывался.
  if (!showLeftDots && showRightDots) {
    const leftCount = 3 + windowSize * 2
    return [...range(1, leftCount), '…', total]
  }
  // Окно у правого края — зеркально.
  if (showLeftDots && !showRightDots) {
    const rightCount = 3 + windowSize * 2
    return [1, '…', ...range(total - rightCount + 1, total)]
  }
  // Середина: края, окно вокруг текущей и два многоточия.
  return [1, '…', ...range(left, right), '…', total]
}
