<script setup lang="ts">
import { computed, provide } from 'vue'
import type { SkAccordionPt, SkAccordionValue } from '../utils/passThrough'
import { resolveAccordionPt } from '../utils/passThrough'

/**
 * SkAccordion — список раскрывающихся разделов. Сам содержимого не держит:
 * разделы рисуют SkAccordionPanel через слот (паттерн табов). Активные
 * разделы — v-model: список строк в режиме multiple, строка или null
 * в режиме «один открыт». Панели получают состояние через provide/inject.
 */
interface Props {
  /** Открытые разделы: список (multiple) или один (single) */
  modelValue?: SkAccordionValue
  /** Несколько разделов открыты одновременно; false — открытие закрывает соседей */
  multiple?: boolean
  /** PassThrough-секции поверх пресета */
  pt?: SkAccordionPt
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: undefined,
  multiple: true,
  pt: undefined,
})

const emit = defineEmits<{
  /** Смена открытых разделов: список (multiple), строка или null (single) */
  (e: 'update:modelValue', value: SkAccordionValue | null): void
}>()

const resolved = computed(() => resolveAccordionPt(props.pt))

/** Открытые разделы списком — единая форма для обоих режимов */
const openList = computed<string[]>(() => {
  if (props.modelValue == null) return []
  return Array.isArray(props.modelValue) ? props.modelValue : [props.modelValue]
})

/** Клик по заголовку панели: открытие/закрытие с учётом режима */
function toggle(id: string) {
  const isOpen = openList.value.includes(id)
  if (props.multiple) {
    const next = isOpen ? openList.value.filter((v) => v !== id) : [...openList.value, id]
    emit('update:modelValue', next)
    return
  }
  emit('update:modelValue', isOpen ? null : id)
}

provide('sk-accordion-open', openList)
provide('sk-accordion-toggle', toggle)
</script>

<template>
  <div :class="resolved.root.class" :style="resolved.root.style">
    <slot />
  </div>
</template>
