<script setup lang="ts">
import { computed } from 'vue'
import type { SkFieldsetPt } from '../utils/passThrough'
import { resolveFieldsetPt } from '../utils/passThrough'

/**
 * SkFieldset — смысловая группа полей: нативные <fieldset>/<legend>,
 * пояснение под заголовком, слот для содержимого. Проп disabled глушит
 * все вложенные контролы разом — штатное поведение нативного fieldset.
 */
interface Props {
  /** Заголовок группы (legend) */
  legend?: string
  /** Пояснение под заголовком */
  description?: string
  /** Группа недоступна: вложенные поля и кнопки гасятся нативно */
  disabled?: boolean
  /** PassThrough-секции поверх пресета */
  pt?: SkFieldsetPt
}

const props = defineProps<Props>()

const resolved = computed(() => resolveFieldsetPt(props.pt))
</script>

<template>
  <fieldset :disabled="disabled" :class="resolved.root.class" :style="resolved.root.style">
    <legend v-if="legend || $slots.legend" :class="resolved.legend.class" :style="resolved.legend.style">
      <slot name="legend">{{ legend }}</slot>
    </legend>
    <p v-if="description" :class="resolved.description.class" :style="resolved.description.style">{{ description }}</p>
    <div :class="resolved.content.class" :style="resolved.content.style">
      <slot />
    </div>
  </fieldset>
</template>
