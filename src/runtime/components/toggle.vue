<script setup lang="ts">
import { computed } from 'vue'
import type { SkLabelPosition, SkTogglePt } from '../utils/passThrough'
import { resolveTogglePt } from '../utils/passThrough'

/**
 * SkToggle — переключатель skob-ui.
 * Трек и ручка рисуем сами, но настоящий input стоит на месте (sr-only peer):
 * клавиатура и скринридер работают нативно, состояние перекрашивает трек и
 * двигает ручку через вычисляемые классы.
 * Подпись — проп label или слот (слот перекрывает проп).
 * labelPosition: где подпись — right, left, top, bottom; top/bottom центруют.
 * stretch: трек растягивается на всю ширину обрамляющего блока.
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Текущее состояние: включено или нет */
  modelValue?: boolean
  /** Подпись строкой; слот перекрывает её */
  label?: string
  /** Где подпись: справа, слева, сверху или снизу */
  labelPosition?: SkLabelPosition
  /** Трек растягивается на всю ширину обрамляющего блока */
  stretch?: boolean
  /** Отключено: приглушено и не отвечает */
  disabled?: boolean
  /** Секции { class, style } поверх шкурки; секция дополняет строку по умолчанию, конфликты классов разрешает tailwind-merge */
  pt?: SkTogglePt
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: false,
  label: undefined,
  labelPosition: 'right',
  stretch: false,
  disabled: false,
  pt: undefined,
})

const emit = defineEmits<{
  /** Новое состояние переключателя */
  (e: 'update:modelValue', value: boolean): void
}>()

/** Сборка пресета + pt */
const resolved = computed(() =>
  resolveTogglePt(
    {
      checked: props.modelValue,
      disabled: props.disabled,
      labelPosition: props.labelPosition,
      stretch: props.stretch,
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
      role="switch"
      class="sr-only peer"
      :checked="modelValue"
      :disabled="disabled"
      @change="emit('update:modelValue', ($event.target as HTMLInputElement).checked)"
    />
    <span :class="resolved.track.class" :style="resolved.track.style" aria-hidden="true">
      <span :class="resolved.thumb.class" :style="resolved.thumb.style"></span>
    </span>
    <span v-if="$slots.default || label" :class="resolved.label.class" :style="resolved.label.style">
      <slot>{{ label }}</slot>
    </span>
  </label>
</template>
