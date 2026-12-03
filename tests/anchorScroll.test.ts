import { describe, expect, it } from 'vitest'
import { skAnchorAtBottom, skAnchorTargetScroll } from '../src/runtime/utils/anchorScroll'

describe('skAnchorTargetScroll', () => {
  // Окно: верх раздела в координатах документа (rect.top + scrollY),
  // высота видимой зоны — innerHeight. Формулы совпадают с прежней
  // scrollTarget() в anchor.vue — поведение оконного режима не меняется
  const windowTargetTop = 2000
  const target = { height: 300 }

  it('окно: start — верх раздела на линию offset', () => {
    expect(skAnchorTargetScroll({ align: 'start', offset: 0, viewportHeight: 800, targetTop: windowTargetTop, targetHeight: target.height })).toBe(2000)
    expect(skAnchorTargetScroll({ align: 'start', offset: 120, viewportHeight: 800, targetTop: windowTargetTop, targetHeight: target.height })).toBe(1880)
  })

  it('окно: center — центр раздела в центре видимой зоны ниже линии offset', () => {
    // 2000 + 150 - (120 + (800 - 120) / 2) = 1690
    expect(skAnchorTargetScroll({ align: 'center', offset: 120, viewportHeight: 800, targetTop: windowTargetTop, targetHeight: target.height })).toBe(1690)
    // без offset центр зоны — середина окна: 2000 + 150 - 400 = 1750
    expect(skAnchorTargetScroll({ align: 'center', offset: 0, viewportHeight: 800, targetTop: windowTargetTop, targetHeight: target.height })).toBe(1750)
  })

  it('окно: end — низ раздела на нижнюю кромку окна', () => {
    expect(skAnchorTargetScroll({ align: 'end', offset: 0, viewportHeight: 800, targetTop: windowTargetTop, targetHeight: target.height })).toBe(1500)
  })

  // Контейнер: верх раздела в координатах содержимого блока
  // (rect.top - rect.top контейнера + scrollTop контейнера), высота
  // видимой зоны — clientHeight блока
  const containerTargetTop = 300 // rect.top = 100 при rect.top блока = 200 и scrollTop = 400

  it('контейнер: start — верх раздела на линию offset от верхней кромки блока', () => {
    // 300 - 20 = 280
    expect(skAnchorTargetScroll({ align: 'start', offset: 20, viewportHeight: 400, targetTop: containerTargetTop, targetHeight: 120 })).toBe(280)
  })

  it('контейнер: center — центр раздела в центре видимой зоны блока', () => {
    // 300 + 60 - (20 + (400 - 20) / 2) = 150
    expect(skAnchorTargetScroll({ align: 'center', offset: 20, viewportHeight: 400, targetTop: containerTargetTop, targetHeight: 120 })).toBe(150)
  })

  it('контейнер: end — низ раздела на нижнюю кромку блока', () => {
    // 300 + 120 - 400 = 20
    expect(skAnchorTargetScroll({ align: 'end', offset: 20, viewportHeight: 400, targetTop: containerTargetTop, targetHeight: 120 })).toBe(20)
  })
})

describe('skAnchorAtBottom', () => {
  it('низ достигнут ровно и в пределах допуска 1 px', () => {
    expect(skAnchorAtBottom(1200, 800, 2000)).toBe(true)
    expect(skAnchorAtBottom(1199.5, 800, 2000)).toBe(true)
    expect(skAnchorAtBottom(1100, 800, 2000)).toBe(false)
  })

  it('контейнер без переполнения считается «у нижней кромки»', () => {
    expect(skAnchorAtBottom(0, 400, 400)).toBe(true)
  })
})
