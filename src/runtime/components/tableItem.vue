<script setup lang="ts">
import { computed } from 'vue'
import type { SkTableColumn, SkTablePt } from '../utils/passThrough'
import { resolveTablePt } from '../utils/passThrough'

/**
 * SkTableItem — одна строка нативной таблицы SkTable.
 * Презентационный компонент (паттерн 05/08): получает строку и колонки
 * через props, рендерит <tr>/<td>. Сетевых запросов не делает.
 */
interface Props {
  /** Строка данных */
  row: Record<string, unknown>
  /** Описание колонок: ключ, заголовок, sortable, кастомный рендер */
  columns: SkTableColumn[]
  /** Ключ строки для :key (обычно row.id или индекс) */
  rowKey?: string | number
  /** PassThrough-секции строки и ячейки поверх пресета */
  pt?: SkTablePt
}

const props = withDefaults(defineProps<Props>(), { rowKey: undefined, pt: undefined })

const resolved = computed(() => resolveTablePt({}, props.pt))
</script>

<template>
  <tr :class="resolved.row.class" :style="resolved.row.style">
    <td
      v-for="column in columns"
      :key="column.key"
      :class="resolved.cell.class"
      :style="resolved.cell.style"
    >
      {{ column.render ? column.render(props.row) : props.row[column.key] }}
    </td>
  </tr>
</template>
