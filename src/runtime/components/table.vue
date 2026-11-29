<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { SkTableColumn, SkTablePt, SkTableSortDirection } from '../utils/passThrough'
import { resolveTablePt } from '../utils/passThrough'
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
 * Стрелка-индикатор — SkIcon (arrowDown повёрнут на 180° для asc).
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
  /** PassThrough-секции поверх пресета */
  pt?: SkTablePt
}

const props = withDefaults(defineProps<Props>(), {
  rowKey: undefined,
  stickyHeader: false,
  maxHeight: undefined,
  pageSize: 0,
  pt: undefined,
})

const resolved = computed(() => resolveTablePt(
  { sortable: false, sorted: '', stickyHeader: props.stickyHeader },
  props.pt,
))

/* ── Сортировка ── */
const sortKey = ref('')
const sortDirection = ref<SkTableSortDirection>('')

const sortedRows = computed(() => {
  if (!sortKey.value || !sortDirection.value) return props.rows
  const key = sortKey.value
  const dir = sortDirection.value === 'asc' ? 1 : -1
  return [...props.rows].sort((a, b) => {
    const av = a[key]
    const bv = b[key]
    if (av == null) return 1 * dir
    if (bv == null) return -1 * dir
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir
    return String(av).localeCompare(String(bv), 'ru') * dir
  })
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
</script>

<template>
  <div
    :class="resolved.root.class"
    :style="[resolved.root.style, stickyHeader && maxHeight ? { maxHeight } : undefined]"
  >
    <table :class="resolved.table.class" :style="resolved.table.style">
      <thead :class="resolved.head.class" :style="resolved.head.style">
        <tr :class="resolved.headRow.class" :style="resolved.headRow.style">
          <th
            v-for="column in columns"
            :key="column.key"
            scope="col"
            :class="resolved.headCell.class"
            :style="resolved.headCell.style"
            @click="toggleSort(column)"
          >
            <span>{{ column.label }}</span>
            <SkIcon
              v-if="column.sortable"
              :name="sortKey === column.key && sortDirection === 'asc' ? 'arrowUp' : 'arrowDown'"
              :class="['ml-1.5 inline-block text-[10px] opacity-40', sortKey === column.key && sortDirection ? 'opacity-100 text-ivory' : '']"
            />
          </th>
        </tr>
      </thead>
      <tbody :class="resolved.body.class" :style="resolved.body.style">
        <SkTableItem
          v-for="(row, index) in pageRows"
          :key="rowKey ? row[rowKey] : index"
          :row="row"
          :columns="columns"
          :pt="pt"
        />
        <tr v-if="isEmpty">
          <td :colspan="columns.length" :class="resolved.empty.class" :style="resolved.empty.style">
            Нет данных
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
        {{ currentPage }} / {{ totalPages }} · {{ sortedRows.length }} строк
      </span>
      <div class="flex items-center gap-2">
        <button type="button" :disabled="currentPage <= 1" class="pagination-btn" @click="prevPage">
          <SkIcon name="arrowLeft" class="text-[11px]" /> Назад
        </button>
        <button type="button" :disabled="currentPage >= totalPages" class="pagination-btn" @click="nextPage">
          Вперёд <SkIcon name="arrowRight" class="text-[11px]" />
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Видимый фокус у кликабельных заголовков и кнопок пагинации (доступность) */
th[scope='col']:focus-visible,
.pagination-btn:focus-visible {
  outline: 2px solid var(--color-silver);
  outline-offset: 2px;
}

.pagination-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid var(--color-panel-border);
  background: rgb(22 26 32 / 0.55);
  color: var(--color-ivory-muted);
  font-size: 12px;
  cursor: pointer;
  transition: color 0.2s ease, background-color 0.2s ease;
}

.pagination-btn:hover:not(:disabled) {
  color: var(--color-ivory);
  background: rgb(156 163 175 / 0.08);
}

.pagination-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>