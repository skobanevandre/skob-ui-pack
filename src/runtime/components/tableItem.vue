<script setup lang="ts">
import { computed } from 'vue'
import type { SkTableColumn, SkTablePt } from '../utils/passThrough'
import { resolveTablePt } from '../utils/passThrough'

/**
 * SkTableItem — одна строка нативной таблицы SkTable.
 * Презентационный компонент (паттерн 05/08): получает строку и колонки
 * через props, рендерит <tr>/<td>. Сетевых запросов не делает.
 *
 * Слот по ключу колонки: если у строки есть слот с именем column.key,
 * его содержимое кладётся внутрь нашей <td> (классы, sticky и pt ячейки
 * остаются нашими); скоуп { row, column, value } — value по сырому полю.
 * Нет слота — ячейка рисуется по-старому: render (посчитанный текст)
 * или значение поля. Сортировка ходит по сырому полю, не по показу.
 *
 * Sticky: ячейки закреплённых колонок и закреплённой строки получают
 * sticky-классы пресета через per-ячеечный resolve; смещения left/top
 * приходят готовыми числами от корня (он меряет ширины и высоты).
 */
interface Props {
  /** Строка данных */
  row: Record<string, unknown>
  /** Описание колонок: ключ, заголовок, sortable, кастомный рендер */
  columns: SkTableColumn[]
  /** Ключ строки для :key (обычно row.id или индекс) */
  rowKey?: string | number
  /** Сколько первых колонок закреплено слева */
  stickyColumns?: number
  /** Накопленные left-смещения колонок (px) — меряет корень */
  columnOffsets?: number[]
  /** Строка закреплена сверху (stickyRows корня) */
  sticky?: boolean
  /** top-смещение закреплённой строки (px) */
  stickyTop?: number
  /** PassThrough-секции строки и ячейки поверх пресета */
  pt?: SkTablePt
}

const props = withDefaults(defineProps<Props>(), {
  rowKey: undefined,
  stickyColumns: 0,
  columnOffsets: () => [],
  sticky: false,
  stickyTop: undefined,
  pt: undefined,
})

const resolved = computed(() => resolveTablePt({}, props.pt))

/* Ячейка своей колонки: sticky-колонка/строка/угол/граница — per-ячеечный resolve */
const cellFor = (index: number) => resolveTablePt(
  {
    stickyColumn: index < props.stickyColumns,
    stickyEdge: props.stickyColumns > 0 && index === props.stickyColumns - 1,
    stickyRow: props.sticky,
  },
  props.pt,
).cell

/* Inline left/top закреплённой ячейки: позиция — состояние, а не скин */
const cellStyle = (index: number) => {
  const styles: Record<string, string> = {}
  if (index < props.stickyColumns) styles.left = `${props.columnOffsets[index] ?? 0}px`
  if (props.sticky && props.stickyTop !== undefined) styles.top = `${props.stickyTop}px`
  return Object.keys(styles).length ? styles : undefined
}
</script>

<template>
  <tr :class="resolved.row.class" :style="resolved.row.style">
    <td
      v-for="(column, index) in columns"
      :key="column.key"
      :class="cellFor(index).class"
      :style="[cellFor(index).style, cellStyle(index)]"
    >
      <slot :name="column.key" :row="row" :column="column" :value="row[column.key]">
        {{ column.render ? column.render(props.row) : props.row[column.key] }}
      </slot>
    </td>
  </tr>
</template>
