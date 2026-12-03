<script setup lang="ts">
import { computed, ref } from 'vue'
import type { SkAnchorItem, SkAnchorPanelPt, SkAnchorPt } from '../utils/passThrough'
import { resolveAnchorPanelPt } from '../utils/passThrough'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkAnchor from './anchor.vue'

/**
 * SkAnchorPanel — панель с оглавлением: слева встроенный SkAnchor, справа
 * блок с собственной прокруткой и содержимым из слота. Клик по пункту
 * крутит блок, страница остаётся на месте; при прокрутке блока подсветка
 * сама переходит на активный раздел. Высоту блока ограничивает пресет
 * (max-h-96), свою ширину и высоту задаёт потребитель через pt anchor /
 * pt viewport. Блок фокусируется с клавиатуры (tabindex="0") — его можно
 * крутить стрелками без мыши.
 */
interface Props {
  /** Пункты оглавления; id — id элементов внутри блока (без #) */
  items: SkAnchorItem[]
  /** Значение активного пункта (id раздела) */
  modelValue?: string
  /** Отступ линии подсветки от верхней кромки блока, px */
  offset?: number
  /** Куда встаёт раздел после клика: start — верх на линию offset,
   * center — центр видимой зоны блока, end — низ на нижнюю кромку блока */
  align?: 'start' | 'center' | 'end'
  /** Подпись навигации (aria-label) для встроенного оглавления */
  anchorLabel?: string
  /** PassThrough встроенного SkAnchor: секции пунктов оглавления */
  anchorPt?: SkAnchorPt
  /** PassThrough-секции поверх пресета */
  pt?: SkAnchorPanelPt
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: undefined,
  offset: 0,
  align: 'start',
  anchorLabel: undefined,
  anchorPt: undefined,
  pt: undefined,
})

const emit = defineEmits<{
  /** Смена активного раздела (прокрутка блока или клик) */
  (e: 'update:modelValue', value: string): void
  /** Клик по пункту оглавления */
  (e: 'select', item: SkAnchorItem): void
}>()

const resolved = computed(() => resolveAnchorPanelPt(props.pt))

/** Прокручиваемый блок: он же — контейнер встроенного оглавления */
const viewportRef = ref<HTMLElement | null>(null)
</script>

<template>
  <div :class="resolved.root.class" :style="resolved.root.style">
    <div :class="resolved.anchor.class" :style="resolved.anchor.style">
      <SkAnchor
        :items="items"
        :model-value="modelValue"
        :offset="offset"
        :align="align"
        :container="viewportRef"
        :aria-label="anchorLabel"
        :pt="anchorPt"
        @update:model-value="emit('update:modelValue', $event)"
        @select="emit('select', $event)"
      />
    </div>
    <div
      ref="viewportRef"
      :class="resolved.viewport.class"
      :style="resolved.viewport.style"
      tabindex="0"
    >
      <slot />
    </div>
  </div>
</template>
