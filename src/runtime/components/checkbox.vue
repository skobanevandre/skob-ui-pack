<script setup lang="ts">
import { computed } from 'vue'
import type { SkLabelPosition, SkCheckboxPt } from '../utils/passThrough'
import { resolveCheckboxPt } from '../utils/passThrough'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'

/**
 * SkCheckbox — чекбокс skob-ui.
 * Квадратик рисуем сами, но настоящий input стоит на месте (sr-only peer):
 * клавиатура и скринридер работают нативно. Классы выбранного состояния
 * собирает resolveCheckboxPt по пропу checked; peer-* остаётся только
 * для фокус-ринга.
 * Подпись — проп label или слот (слот перекрывает проп).
 * labelPosition: где подпись — right, left, top, bottom; top/bottom центруют.
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Текущее состояние: выбрано или нет */
  modelValue?: boolean
  /** Подпись строкой; слот перекрывает её */
  label?: string
  /** Где подпись: справа, слева, сверху или снизу */
  labelPosition?: SkLabelPosition
  /** Отключено: приглушено и не отвечает */
  disabled?: boolean
  /** Секции { class, style } поверх шкурки; секция дополняет строку по умолчанию, конфликты классов разрешает tailwind-merge */
  pt?: SkCheckboxPt
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: false,
  label: undefined,
  labelPosition: 'right',
  disabled: false,
  pt: undefined,
})

const emit = defineEmits<{
  /** Новое состояние чекбокса */
  (e: 'update:modelValue', value: boolean): void
}>()

/** Сборка пресета + pt */
const resolved = computed(() =>
  resolveCheckboxPt(
    {
      checked: props.modelValue,
      disabled: props.disabled,
      labelPosition: props.labelPosition,
    },
    props.pt,
  ),
)
</script>

<template>
  <label :class="resolved.root.class" :style="resolved.root.style">
    <input
      v-bind="$attrs"
      type="checkbox"
      class="sr-only peer"
      :checked="modelValue"
      :disabled="disabled"
      @change="emit('update:modelValue', ($event.target as HTMLInputElement).checked)"
    />
    <span :class="resolved.box.class" :style="resolved.box.style" aria-hidden="true">
      <SkIcon
        v-if="modelValue"
        name="check"
        :class="resolved.check.class"
        :style="resolved.check.style"
      />
    </span>
    <span v-if="$slots.default || label" :class="resolved.label.class" :style="resolved.label.style">
      <slot>{{ label }}</slot>
    </span>
  </label>
</template>
