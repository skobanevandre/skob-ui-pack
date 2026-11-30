<script setup lang="ts">
import { computed } from 'vue'
import type { SkColorPickerPt } from '../utils/passThrough'
import { resolveColorPickerPt } from '../utils/passThrough'

/**
 * SkColorPicker — поле выбора цвета skob-ui.
 * Нативный input[type=color] в обводке поля ввода + текст hex-значения
 * рядом. v-model строкой #RRGGBB: для настроек, где цвет — данные
 * (цвет метки, карточки, категории), а не интерьер. Состояний нет.
 * Нативные атрибуты (name, id, disabled…) пробрасываются на input.
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Текущий цвет в формате #RRGGBB */
  modelValue?: string
  /** Секции { class, style } поверх пресета; конфликты решает tailwind-merge */
  pt?: SkColorPickerPt
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '#000000',
  pt: undefined,
})

const emit = defineEmits<{
  /** Новый цвет (#RRGGBB) */
  (e: 'update:modelValue', value: string): void
}>()

/** Сборка пресета + pt */
const resolved = computed(() => resolveColorPickerPt(props.pt))
</script>

<template>
  <div :class="resolved.root.class" :style="resolved.root.style">
    <input
      v-bind="$attrs"
      type="color"
      :value="modelValue"
      :class="resolved.swatch.class"
      :style="resolved.swatch.style"
      @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
    />
    <span :class="resolved.value.class" :style="resolved.value.style">{{ modelValue }}</span>
  </div>
</template>
