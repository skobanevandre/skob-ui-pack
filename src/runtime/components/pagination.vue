<script setup lang="ts">
import { computed } from 'vue'
import type { SkPaginationPt } from '../utils/passThrough'
import { useSkSkin } from '../composables/useSkSkin'
import { resolvePaginationPt } from '../utils/passThrough'
import { useSkLocale } from '../composables/useSkLocale'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'
import { skPaginationPages } from '../utils/skPagination'
import { skTwMerge } from '../utils/skTwMerge'
const skin = computed(() => useSkSkin().pagination)

/**
 * SkPagination — нативные кнопки страниц с живой логикой.
 * Корень оркестрирует состояние (текущая страница через v-model:modelValue,
 * total/pageSize, массив видимых страниц с многоточиями) и рендерит кнопки.
 * Сетевых запросов нет — offset/limit держит вызывающий код; здесь только
 * номера страниц и disabled-состояния на краях (паттерн 06: состояние в
 * useState-композабле вызывающего, у компонента своё локальное — только
 * для рендера, без утечки между запросами).
 *
 * Кнопка «назад» disabled на первой странице, «вперёд» — на последней.
 * Видимые страницы собирает чистая функция skPaginationPages
 * (utils/skPagination): первая и последняя всегда видны, вокруг текущей —
 * окно из siblings соседей с каждой стороной; у краёв списка недостающие
 * соседи добираются с противоположной стороны, чтобы ряд кнопок не прыгал
 * по ширине. Мало страниц — все подряд без '…'. Клик по странице эмитит
 * update:modelValue. У текущей страницы — стили current поверх пресета.
 * Подписи кнопок и инфо-строка («N строк») берутся из словаря локали
 * (useSkLocale) — с правильной русской плюрализацией.
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Текущая страница (1-based), v-model:modelValue */
  modelValue?: number
  /** Всего строк (для счётчика и числа страниц) */
  total: number
  /** Размер страницы; 0 — спрятать пагинацию (нет страниц) */
  pageSize?: number
  /** Сколько соседних страниц показывать с каждой стороны от текущей */
  siblings?: number
  /** PassThrough-секции поверх пресета */
  pt?: SkPaginationPt
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: 1,
  pageSize: 10,
  siblings: 1,
  pt: undefined,
})

const emit = defineEmits<{
  /** Смена текущей страницы */
  (e: 'update:modelValue', value: number): void
}>()

/* ── Локаль: подписи кнопок и инфо-строка ── */

const { dict } = useSkLocale()

const resolved = computed(() => resolvePaginationPt({}, props.pt))

const currentPage = computed(() => {
  // Мусор вместо страницы (NaN, 0, отрицательное, дробное) — безопасная единица
  const page = Math.trunc(Number(props.modelValue))
  return Number.isFinite(page) && page >= 1 ? page : 1
})
const totalPages = computed(() => {
  // 0 и мусор вместо размера страницы — страниц нет, пагинация не рисуется
  const size = Number(props.pageSize)
  if (!Number.isFinite(size) || size <= 0) return 1
  const pages = Math.ceil((Number(props.total) || 0) / size)
  return Number.isFinite(pages) && pages >= 1 ? pages : 1
})
const clampedPage = computed(() => Math.min(currentPage.value, totalPages.value))
const visiblePages = computed(() =>
  skPaginationPages(totalPages.value, clampedPage.value, props.siblings),
)

const setPage = (page: number | string) => {
  if (typeof page !== 'number') return
  if (page < 1 || page > totalPages.value || page === clampedPage.value) return
  emit('update:modelValue', page)
}

const prevPage = () => { if (clampedPage.value > 1) emit('update:modelValue', clampedPage.value - 1) }
const nextPage = () => { if (clampedPage.value < totalPages.value) emit('update:modelValue', clampedPage.value + 1) }

const isFirst = computed(() => clampedPage.value <= 1)
const isLast = computed(() => clampedPage.value >= totalPages.value)
const infoText = computed(() => dict.value.pagination.info(clampedPage.value, totalPages.value, props.total))
</script>

<template>
  <div v-if="totalPages > 1" :class="resolved.root.class" :style="resolved.root.style">
    <span :class="resolved.info.class" :style="resolved.info.style">{{ infoText }}</span>
    <div class="flex items-center gap-2">
      <button
        type="button"
        :disabled="isFirst"
        :class="skTwMerge(resolved.prev.class, isFirst ? skin.disabledPrev : '')"
        :style="resolved.prev.style"
        @click="prevPage"
      >
        <SkIcon name="arrowLeft" class="text-[11px]" /> {{ dict.pagination.prev }}
      </button>

      <button
        v-for="(page, i) in visiblePages"
        :key="typeof page === 'number' ? page : `dots-${i}`"
        type="button"
        :disabled="typeof page !== 'number'"
        :class="skTwMerge(resolved.page.class, typeof page === 'number' && page === clampedPage ? resolved.current.class : '', typeof page !== 'number' ? resolved.dots.class : '')"
        :style="typeof page === 'number' ? resolved.page.style : resolved.dots.style"
        @click="setPage(page)"
      >
        {{ page }}
      </button>

      <button
        type="button"
        :disabled="isLast"
        :class="skTwMerge(resolved.next.class, isLast ? skin.disabledNext : '')"
        :style="resolved.next.style"
        @click="nextPage"
      >
        {{ dict.pagination.next }} <SkIcon name="arrowRight" class="text-[11px]" />
      </button>
    </div>
  </div>
</template>
