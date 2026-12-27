/**
 * Сортировка SkTable с клавиатуры (ревью 0.9.11): sortable-заголовок —
 * настоящая кнопка внутри th (Tab, Enter и Space — нативные), направление
 * озвучивается aria-sort на th: ascending → descending → none, у
 * несортируемых колонок атрибута нет. Окружение happy-dom — только у этого
 * файла.
 */
// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { createApp, nextTick } from 'vue'
import SkTable from '../src/runtime/components/table.vue'

const props = {
  rows: [
    { name: 'Борис', age: 25 },
    { name: 'Анна', age: 31 },
  ],
  columns: [
    { key: 'name', label: 'Имя', sortable: true },
    { key: 'age', label: 'Возраст' },
  ],
}

async function mountTable(): Promise<HTMLElement> {
  document.body.innerHTML = ''
  const host = document.createElement('div')
  document.body.appendChild(host)
  createApp(SkTable, props).mount(host)
  await nextTick()
  return host
}

const headCells = (host: HTMLElement): HTMLTableCellElement[] =>
  [...host.querySelectorAll('thead th')] as HTMLTableCellElement[]

describe('SkTable: сортировка с клавиатуры', () => {
  it('sortable-заголовок — кнопка внутри th, несортируемый — просто текст', async () => {
    const host = await mountTable()
    const [sortable, plain] = headCells(host)
    expect(sortable?.querySelector('button')).toBeTruthy()
    expect(plain?.querySelector('button')).toBeNull()
    expect(plain?.textContent).toContain('Возраст')
  })

  it('aria-sort циклит none → ascending → descending → none', async () => {
    const host = await mountTable()
    const cell = headCells(host)[0]!
    expect(cell.getAttribute('aria-sort')).toBe('none')
    const button = cell.querySelector('button')!
    button.click()
    await nextTick()
    expect(cell.getAttribute('aria-sort')).toBe('ascending')
    button.click()
    await nextTick()
    expect(cell.getAttribute('aria-sort')).toBe('descending')
    button.click()
    await nextTick()
    expect(cell.getAttribute('aria-sort')).toBe('none')
  })

  it('кнопка сортировки получает фокус с клавиатуры', async () => {
    const host = await mountTable()
    const button = headCells(host)[0]!.querySelector('button')!
    button.focus()
    expect(document.activeElement).toBe(button)
  })

  it('aria-sort стоит только на сортируемых колонках', async () => {
    const host = await mountTable()
    expect(headCells(host)[1]?.getAttribute('aria-sort')).toBeNull()
  })
})
