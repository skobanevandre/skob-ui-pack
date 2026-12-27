<script setup lang="ts">
import { computed, ref, useId, useSlots } from 'vue'
import type { SkColorPickerPt, SkLabelPosition } from '../utils/passThrough'
import { resolveColorPickerPt } from '../utils/passThrough'

/**
 * SkColorPicker — поле выбора цвета skob-ui.
 * Нативный input[type=color] в обводке поля ввода + текст hex-значения
 * рядом. v-model строкой #RRGGBB: для настроек, где цвет — данные
 * (цвет метки, карточки, категории), а не интерьер. Состояний нет.
 * Подпись — проп label или слот; без неё вид прежний, stretch тянет поле
 * на всю ширину обрамляющего блока.
 * Нативные атрибуты (name, id, disabled…) пробрасываются на input.
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Текущий цвет в формате #RRGGBB */
  modelValue?: string
  /** Подпись строкой; слот перекрывает её */
  label?: string
  /** Где подпись: справа, слева, сверху или снизу */
  labelPosition?: SkLabelPosition
  /** Строка растягивается на всю ширину обрамляющего блока */
  stretch?: boolean
  /** Секции { class, style } поверх шкурки; секция дополняет строку по умолчанию, конфликты классов разрешает tailwind-merge */
  pt?: SkColorPickerPt
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '#000000',
  label: undefined,
  labelPosition: 'right',
  stretch: false,
  pt: undefined,
})

const emit = defineEmits<{
  /** Новый цвет (#RRGGBB) */
  (e: 'update:modelValue', value: string): void
}>()

/** Свотч — вернуть фокус по клику на подпись */
const swatchRef = ref<HTMLInputElement | null>(null)

/** id подписи — связь со свотчем для скринридеров */
const labelId = useId()

/** Есть ли подпись (проп или слот) */
const slots = useSlots()
const hasLabel = computed(() => !!props.label || !!slots.default)

/** Сборка пресета + pt */
const resolved = computed(() =>
  resolveColorPickerPt(
    { labelPosition: props.labelPosition, stretch: props.stretch },
    props.pt,
  ),
)
</script>

<template>
  <div :class="resolved.root.class" :style="resolved.root.style">
    <span :class="resolved.wrapper.class" :style="resolved.wrapper.style">
      <input
        v-bind="$attrs"
        ref="swatchRef"
        type="color"
        :value="modelValue"
        :aria-labelledby="hasLabel ? labelId : undefined"
        :class="resolved.swatch.class"
        :style="resolved.swatch.style"
        @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
      />
      <span :class="resolved.value.class" :style="resolved.value.style">{{ modelValue }}</span>
    </span>

    <span
      v-if="hasLabel"
      :id="labelId"
      :class="resolved.label.class"
      :style="resolved.label.style"
      @click="swatchRef?.focus()"
    >
      <slot>{{ label }}</slot>
    </span>
  </div>
</template>
