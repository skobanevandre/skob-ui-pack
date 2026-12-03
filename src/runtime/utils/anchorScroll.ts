/**
 * Чистая математика прокрутки для SkAnchor и SkAnchorPanel. Функции ничего
 * не знают о DOM: компонент сам снимает прямоугольники и передаёт числа.
 * Одна формула обслуживает оба режима прокрутки — окно и контейнер:
 * различаются только высота видимой зоны и координаты раздела.
 */

/**
 * Значение scrollTop, при котором целевой раздел встаёт по align: start —
 * верх раздела на линию offset, center — центр раздела в центр видимой
 * зоны ниже линии offset, end — низ раздела на нижнюю кромку видимой
 * зоны. Верх раздела передаётся в координатах содержимого прокручиваемой
 * зоны: rect.top плюс текущий scrollTop (для окна — координата документа).
 * Верх видимой зоны в формуле не нужен: раздел ставится относительно её
 * собственной верхней кромки.
 */
export function skAnchorTargetScroll(args: {
  /** Куда встаёт раздел: start, center или end */
  align: 'start' | 'center' | 'end'
  /** Отступ линии от верхней кромки видимой зоны, px */
  offset: number
  /** Высота видимой зоны: innerHeight окна или clientHeight контейнера */
  viewportHeight: number
  /** Верх раздела в координатах содержимого: rect.top + текущий scrollTop */
  targetTop: number
  /** Высота раздела */
  targetHeight: number
}): number {
  const { align, offset, viewportHeight, targetTop, targetHeight } = args
  if (align === 'center') {
    return targetTop + targetHeight / 2 - (offset + (viewportHeight - offset) / 2)
  }
  if (align === 'end') {
    return targetTop + targetHeight - viewportHeight
  }
  return targetTop - offset
}

/**
 * Достигнута ли нижняя кромка прокрутки: для окна это низ документа,
 * для контейнера — низ его содержимого. Допуск 1 px — на дробные
 * координаты.
 */
export function skAnchorAtBottom(scrollTop: number, viewportHeight: number, scrollHeight: number): boolean {
  return scrollTop + viewportHeight >= scrollHeight - 1
}
