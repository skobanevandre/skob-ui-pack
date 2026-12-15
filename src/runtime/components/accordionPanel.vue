<script setup lang="ts">
import { computed, inject, ref, useId } from 'vue'
import type { Ref } from 'vue'
import type { SkAccordionPt } from '../utils/passThrough'
import { resolveAccordionPt } from '../utils/passThrough'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'
import { skTwMerge } from '../utils/skTwMerge'

/**
 * SkAccordionPanel — один раздел аккордеона: заголовок-кнопка с шевроном
 * и сворачиваемое содержимое (grid-строка 0fr/1fr — без замеров высоты).
 * Состояние берёт из контекста SkAccordion (provide/inject); вне аккордеона
 * панель работает сама — открытость в локальном состоянии.
 */
interface Props {
  /** Заголовок раздела; он же — идентификатор, если не задан value */
  label: string
  /** Идентификатор раздела для v-model аккордеона */
  value?: string
  /** Раздел недоступен: заголовок не открывается */
  disabled?: boolean
  /** PassThrough-секции поверх пресета */
  pt?: SkAccordionPt
}

const props = withDefaults(defineProps<Props>(), {
  value: undefined,
  disabled: undefined,
  pt: undefined,
})

const resolved = computed(() => resolveAccordionPt(props.pt))

/** Идентификатор: value, иначе label (как у пунктов навигации) */
const id = computed(() => props.value ?? props.label)

const accordionOpen = inject<Ref<string[]> | null>('sk-accordion-open', null)
const accordionToggle = inject<((id: string) => void) | null>('sk-accordion-toggle', null)

/** Вне аккордеона — локальное состояние: панель самодостаточна */
const localOpen = ref(false)

const isOpen = computed(() => (accordionOpen ? accordionOpen.value.includes(id.value) : localOpen.value))

function onToggle() {
  if (props.disabled) return
  if (accordionToggle) accordionToggle(id.value)
  else localOpen.value = !localOpen.value
}

/** Парные id заголовка и содержимого — для aria-controls/aria-labelledby */
const domId = useId()
const triggerId = `${domId}-trigger`
const contentId = `${domId}-content`
</script>

<template>
  <div :class="skTwMerge(resolved.item.class, isOpen ? resolved.itemActive.class : '')" :style="resolved.item.style">
    <button
      :id="triggerId"
      type="button"
      :disabled="props.disabled"
      :aria-expanded="isOpen"
      :aria-controls="contentId"
      :class="skTwMerge(resolved.trigger.class, isOpen ? resolved.triggerActive.class : '', props.disabled ? resolved.disabled.class : '')"
      :style="resolved.trigger.style"
      @click="onToggle"
    >
      {{ props.label }}
      <SkIcon
        name="chevronDown"
        :class="skTwMerge(resolved.icon.class, isOpen ? resolved.iconActive.class : '')"
        :style="resolved.icon.style"
      />
    </button>
    <div
      :id="contentId"
      role="region"
      :aria-labelledby="triggerId"
      :aria-hidden="!isOpen"
      :class="skTwMerge(resolved.content.class, isOpen ? resolved.contentOpen.class : resolved.contentClosed.class)"
      :style="resolved.content.style"
    >
      <div :class="resolved.contentInner.class" :style="resolved.contentInner.style">
        <slot />
      </div>
    </div>
  </div>
</template>
