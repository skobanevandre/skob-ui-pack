<script setup lang="ts">
import { computed, ref, useId, useSlots } from 'vue'
import type { SkInputPt, SkLabelPosition } from '../utils/passThrough'
import { resolveInputPt } from '../utils/passThrough'
import { useSkLocale } from '../composables/useSkLocale'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'

/**
 * SkInput — поле ввода skob-ui.
 * v-model, любой HTML-тип, опциональные иконка слева и крестик очистки,
 * состояние ошибки красной рамкой. Подпись — проп label или слот: без
 * подписи и при подписи сверху/снизу поле тянется на всю ширину обрамляющего
 * блока, при боковой подписи сжимается до естественной, stretch возвращает
 * полную ширину. Нативные атрибуты (name, id, maxlength…) пробрасываются
 * на внутренний input.
 * autofillLock: Chromium и Яндекс игнорируют autocomplete="off" и подставляют
 * сохранённые значения. Хак — поле до первого фокуса readonly: движки
 * автозаполнения такие поля пропускают. По умолчанию включён; при нём
 * autocomplete принудительно 'off'. Свой autocomplete задавайте пропом,
 * выключив лок.
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Текущее значение поля */
  modelValue?: string | number
  /** HTML-тип поля (text, email, password…) */
  type?: string
  /** Плейсхолдер */
  placeholder?: string
  /** Имя иконки из реестра пака — рисуется слева */
  icon?: string
  /** Крестик очистки справа, появляется при непустом значении */
  clearable?: boolean
  /** Ошибка валидации: красная рамка */
  error?: boolean
  /** Отключено: приглушено и не отвечает */
  disabled?: boolean
  /** Просмотр без редактирования */
  readonly?: boolean
  /** Хак против автозаполнения Chromium/Яндекс (readonly до первого фокуса) */
  autofillLock?: boolean
  /** Значение autocomplete; действует только при autofillLock: false, иначе принудительно 'off' */
  autocomplete?: string
  /** Подпись строкой; слот перекрывает её */
  label?: string
  /** Где подпись: справа, слева, сверху или снизу */
  labelPosition?: SkLabelPosition
  /** Поле и строка растягиваются на всю ширину обрамляющего блока */
  stretch?: boolean
  /** PassThrough — секции { root?, wrapper?, field?, input?, icon?, clear?, label? } */
  pt?: SkInputPt
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  type: 'text',
  placeholder: undefined,
  icon: undefined,
  clearable: false,
  error: false,
  disabled: false,
  readonly: false,
  autofillLock: true,
  autocomplete: undefined,
  label: undefined,
  labelPosition: 'right',
  stretch: false,
  pt: undefined,
})

const emit = defineEmits<{
  /** Обновление v-model */
  (e: 'update:modelValue', value: string): void
  /** Значение очищено крестиком */
  (e: 'clear'): void
  /** Нативная потеря фокуса */
  (e: 'blur', event: FocusEvent): void
  /** Нажат Enter в поле */
  (e: 'press-enter', event: KeyboardEvent): void
}>()

/** Ref на поле — вернуть фокус после очистки */
const inputRef = ref<HTMLInputElement | null>(null)

/** Хак против автозаполнения: readonly до первого фокуса */
const locked = ref(props.autofillLock)

/** Локаль: aria-метка крестика очистки */
const { dict } = useSkLocale()

/** id подписи — связь с полем для скринридеров */
const labelId = useId()

/** Есть ли подпись (проп или слот): от неё зависит ширина поля */
const slots = useSlots()
const hasLabel = computed(() => !!props.label || !!slots.default)

/** Сборка пресета + pt */
const resolved = computed(() =>
  resolveInputPt(
    {
      error: props.error,
      icon: !!props.icon,
      clearable: props.clearable,
      disabled: props.disabled,
      labelPosition: props.labelPosition,
      stretch: props.stretch,
      hasLabel: hasLabel.value,
    },
    props.pt,
  ),
)

/** Крестик виден при любом значении кроме пустоты: 0 — тоже значение */
const hasValue = computed(() => props.modelValue !== '' && props.modelValue !== null && props.modelValue !== undefined)

const handleClear = () => {
  emit('update:modelValue', '')
  emit('clear')
  inputRef.value?.focus()
}

/** Клик по подписи ставит фокус в поле */
const focusInput = () => {
  inputRef.value?.focus()
}

/** Нативный input наружу: фокус из-за предела и правки значения без прыжка каретки */
defineExpose({ input: inputRef })
</script>

<template>
  <span :class="resolved.root.class" :style="resolved.root.style">
    <span :class="resolved.wrapper.class" :style="resolved.wrapper.style">
      <span :class="resolved.field.class" :style="resolved.field.style">
        <SkIcon
          v-if="icon"
          :name="icon"
          :class="resolved.icon?.class"
          :style="resolved.icon?.style"
        />
        <input
          v-bind="$attrs"
          ref="inputRef"
          :value="modelValue"
          :type="type"
          :placeholder="placeholder"
          :disabled="disabled"
          :readonly="readonly || locked"
          :autocomplete="autofillLock ? 'off' : autocomplete"
          :aria-invalid="error ? 'true' : undefined"
          :aria-labelledby="$slots.default || label ? labelId : undefined"
          :class="resolved.input.class"
          :style="resolved.input.style"
          @focus="locked = false"
          @blur="emit('blur', $event)"
          @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
          @keydown.enter="emit('press-enter', $event)"
        />
        <button
          v-if="clearable && hasValue"
          type="button"
          :aria-label="dict.input.clear"
          :class="resolved.clear?.class"
          :style="resolved.clear?.style"
          @click="handleClear"
        >
          <SkIcon name="close" />
        </button>
      </span>
    </span>

    <span
      v-if="$slots.default || label"
      :id="labelId"
      :class="resolved.label.class"
      :style="resolved.label.style"
      @click="focusInput"
    >
      <slot>{{ label }}</slot>
    </span>
  </span>
</template>
