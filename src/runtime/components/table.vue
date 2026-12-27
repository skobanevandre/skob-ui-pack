<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { SkTableColumn, SkTablePt, SkTableSortDirection } from '../utils/passThrough'
import { resolveTablePt } from '../utils/passThrough'
import { skTableSort } from '../utils/skTableSort'
import { useSkLocale } from '../composables/useSkLocale'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'
import SkTableItem from './tableItem.vue'

/**
 * SkTable — нативная таблица с клиентской сортировкой и пагинацией.
 * Данные приходят целиком через props (никаких сетевых запросов — паттерн 06:
 * сетью владеет composable, здесь только рендер). Сортировка и пагинация —
 * локальное состояние корня (паттерн 08: корень оркестрирует, рисует
 * SkTableItem для каждой строки текущей страницы).
 *
 * Клик по sortable-заголовку циклирует направление: asc → desc → '' (нет).
 * Сортировка доступна с клавиатуры: заголовок — настоящая кнопка внутри th
 * (фокус, Enter и Space — нативные), направление сортировки озвучивается
 * aria-sort на th (ascending/descending, none — сортируемая без направления).
 * Стрелка-индикатор — SkIcon (arrowDown повёрнут на 180° для asc).
 *
 * Sticky: stickyColumns закрепляет первые N колонок слева, stickyRows —
 * первые N строк текущей страницы (нужен вертикальный скролл через
 * stickyHeader + maxHeight). Смещения left/top корень меряет по готовому DOM
 * (offsetWidth/offsetHeight) на клиенте и раздаёт ячейкам inline-стилями;
 * SSR рисует sticky-классы со смещениями по умолчанию (0).
 * Empty-state, подписи пейджера и инфо-строка берутся из словаря локали
 * (useSkLocale), строковая сортировка идёт по правилам этой локали.
 * Слоты: по ключу колонки — своя разметка ячейки (содержимое кладётся
 * внутрь td, скоуп { row, column, value }); слоты таблицы форвардятся
 * в каждую строку, без слота ячейка рисуется по-старому (render или поле).
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Строки данных (целиком; пагинация режет на клиенте) */
  rows: Record<string, unknown>[]
  /** Описание колонок */
  columns: SkTableColumn[]
  /** Ключ строки для :key (по умолчанию индекс в текущей странице) */
  rowKey?: string
  /** Включить липкую шапку (тело скроллится, шапка стоит) */
  stickyHeader?: boolean
  /** Высота контейнера при липкой шапке (CSS-значение, например «280px») */
  maxHeight?: string
  /** Размер страницы пагинации; 0 — пагинацию не показывать */
  pageSize?: number
  /** Закрепить первые N колонок слева (видно при горизонтальном скролле) */
  stickyColumns?: number
  /** Закрепить первые N строк текущей страницы; нужен вертикальный скролл */
  stickyRows?: number
  /** PassThrough-секции поверх пресета */
  pt?: SkTablePt
}

const props = withDefaults(defineProps<Props>(), {
  rowKey: undefined,
  stickyHeader: false,
  maxHeight: undefined,
  pageSize: 0,
  stickyColumns: 0,
  stickyRows: 0,
  pt: undefined,
})

const resolved = computed(() => resolveTablePt(
  { sortable: false, sorted: '', stickyHeader: props.stickyHeader },
  props.pt,
))

/* ── Локаль: тексты пустого состояния и пейджера, локаль сортировки ── */

const { locale, dict } = useSkLocale()

/* ── Сортировка ── */
const sortKey = ref('')
const sortDirection = ref<SkTableSortDirection>('')

const sortedRows = computed(() => {
  if (!sortKey.value || !sortDirection.value) return props.rows
  return skTableSort(props.rows, sortKey.value, sortDirection.value, locale.value)
})

const toggleSort = (column: SkTableColumn) => {
  if (!column.sortable) return
  if (sortKey.value !== column.key) {
    sortKey.value = column.key
    sortDirection.value = 'asc'
    return
  }
  if (sortDirection.value === 'asc') sortDirection.value = 'desc'
  else if (sortDirection.value === 'desc') { sortKey.value = ''; sortDirection.value = '' }
}

/** aria-sort на th: направление сортировки колонки для скринридеров */
const ariaSortFor = (column: SkTableColumn) => {
  if (!column.sortable) return undefined
  if (sortKey.value !== column.key) return 'none'
  return sortDirection.value === 'asc' ? 'ascending' : 'descending'
}

/* ── Пагинация (клиентская) ── */
const currentPage = ref(1)
const pageSize = computed(() => props.pageSize > 0 ? props.pageSize : sortedRows.value.length || 1)
const totalPages = computed(() => Math.max(1, Math.ceil(sortedRows.value.length / pageSize.value)))

watch(() => sortedRows.value.length, () => { currentPage.value = Math.min(currentPage.value, totalPages.value) })

const pageRows = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value
  return sortedRows.value.slice(start, start + pageSize.value)
})

const goToPage = (page: number) => {
  currentPage.value = Math.max(1, Math.min(page, totalPages.value))
}

const prevPage = () => goToPage(currentPage.value - 1)
const nextPage = () => goToPage(currentPage.value + 1)

const isEmpty = computed(() => sortedRows.value.length === 0)

/* ── Sticky: закреплённые колонки и строки ── */
const stickyCols = computed(() => Math.max(0, Math.min(props.stickyColumns, props.columns.length)))
const stickyRowsCount = computed(() => Math.max(0, props.stickyRows))

/* Ячейка шапки своей колонки: sortable/сортировка/sticky резолвятся per-колонка */
const headCellFor = (index: number) => resolveTablePt(
  {
    sortable: props.columns[index]?.sortable ?? false,
    sorted: sortKey.value === props.columns[index]?.key ? sortDirection.value : '',
    stickyHeader: props.stickyHeader,
    stickyColumn: index < stickyCols.value,
    stickyEdge: stickyCols.value > 0 && index === stickyCols.value - 1,
  },
  props.pt,
).headCell

/* Смещения закреплённых ячеек: замер по готовому DOM, только на клиенте */
const tableEl = ref<HTMLTableElement | null>(null)
const columnOffsets = ref<number[]>([])
const rowTops = ref<number[]>([])

const measure = () => {
  const el = tableEl.value
  if (!el) return
  let acc = 0
  columnOffsets.value = Array.from(el.querySelectorAll<HTMLTableCellElement>('thead th')).map((cell) => {
    const left = acc
    acc += cell.offsetWidth
    return left
  })
  let top = el.querySelector<HTMLTableRowElement>('thead tr')?.offsetHeight ?? 0
  rowTops.value = Array.from(el.querySelectorAll<HTMLTableRowElement>('tbody tr')).map((rowEl) => {
    const rowTop = top
    top += rowEl.offsetHeight
    return rowTop
  })
}

let resizeObserver: ResizeObserver | undefined
onMounted(() => {
  nextTick(measure)
  if (typeof ResizeObserver !== 'undefined' && tableEl.value) {
    resizeObserver = new ResizeObserver(measure)
    resizeObserver.observe(tableEl.value)
  }
})
onBeforeUnmount(() => resizeObserver?.disconnect())

watch(
  [() => props.rows, () => props.columns, () => props.pageSize, () => props.stickyColumns, () => props.stickyRows, sortKey, sortDirection, currentPage],
  () => nextTick(measure),
)

/* Inline left/top закреплённых th/td: позиция — состояние, а не скин */
const stickyLeftStyle = (index: number) => (
  index < stickyCols.value ? { left: `${columnOffsets.value[index] ?? 0}px` } : undefined
)
</script>

<template>
  <div
    :class="resolved.root.class"
    :style="[resolved.root.style, stickyHeader && maxHeight ? { maxHeight } : undefined]"
  >
    <table ref="tableEl" :class="resolved.table.class" :style="resolved.table.style">
      <thead :class="resolved.head.class" :style="resolved.head.style">
        <tr :class="resolved.headRow.class" :style="resolved.headRow.style">
          <th
            v-for="(column, index) in columns"
            :key="column.key"
            scope="col"
            :aria-sort="ariaSortFor(column)"
            :class="headCellFor(index).class"
            :style="[headCellFor(index).style, stickyLeftStyle(index)]"
          >
            <button
              v-if="column.sortable"
              type="button"
              class="inline-flex cursor-pointer items-center border-0 bg-transparent p-0 font-[inherit] text-[inherit] focus-visible:outline-[2px] focus-visible:outline-offset-[2px] focus-visible:outline-focus-ring"
              @click="toggleSort(column)"
            >
              <span>{{ column.label }}</span>
              <SkIcon
                :name="sortKey === column.key && sortDirection === 'asc' ? 'arrowUp' : 'arrowDown'"
                :class="['ml-1.5 inline-block text-[10px] opacity-40', sortKey === column.key && sortDirection ? 'opacity-100 text-ivory' : '']"
              />
            </button>
            <span v-else>{{ column.label }}</span>
          </th>
        </tr>
      </thead>
      <tbody :class="resolved.body.class" :style="resolved.body.style">
        <SkTableItem
          v-for="(row, index) in pageRows"
          :key="rowKey && row[rowKey] != null ? String(row[rowKey]) : index"
          :row="row"
          :columns="columns"
          :sticky-columns="stickyCols"
          :column-offsets="columnOffsets"
          :sticky="index < stickyRowsCount"
          :sticky-top="index < stickyRowsCount ? rowTops[index] : undefined"
          :pt="pt"
        >
          <!-- Слоты таблицы форвардятся в строку: ячейку по ключу колонки рисует потребитель -->
          <template v-for="(_, name) in $slots" :key="name" #[name]="slotProps">
            <slot :name="name" v-bind="slotProps" />
          </template>
        </SkTableItem>
        <tr v-if="isEmpty">
          <td :colspan="columns.length" :class="resolved.empty.class" :style="resolved.empty.style">
            {{ dict.table.empty }}
          </td>
        </tr>
      </tbody>
    </table>

    <div
      v-if="pageSize && totalPages > 1"
      :class="['flex items-center justify-between gap-3 mt-4', resolved.pagination.class]"
      :style="resolved.pagination.style"
    >
      <span class="text-xs text-slate-warm">
        {{ dict.table.info(currentPage, totalPages, sortedRows.length) }}
      </span>
      <div class="flex items-center gap-2">
        <button type="button" :disabled="currentPage <= 1" :class="resolved.paginationPrev.class" :style="resolved.paginationPrev.style" @click="prevPage">
          <SkIcon name="arrowLeft" class="text-[11px]" /> {{ dict.table.prev }}
        </button>
        <button type="button" :disabled="currentPage >= totalPages" :class="resolved.paginationNext.class" :style="resolved.paginationNext.style" @click="nextPage">
          {{ dict.table.next }} <SkIcon name="arrowRight" class="text-[11px]" />
        </button>
      </div>
    </div>
  </div>
</template>
