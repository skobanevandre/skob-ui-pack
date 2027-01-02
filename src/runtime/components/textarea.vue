<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useId, useSlots, watch } from 'vue'
import type { SkLabelPosition, SkTextareaPt } from '../utils/passThrough'
import { resolveTextareaPt } from '../utils/passThrough'

/**
 * SkTextarea — многострочное поле ввода skob-ui.
 * Внешне совпадает со SkInput в любой шкурке пака: классы рамки, подложки,
 * состояний error/disabled, текста и подписи берутся из пресета input через
 * resolveInputPt, поверх накладывается только многострочная дельта (resize-y /
 * скрытый скролл при autosize и выравнивание боковой подписи по верху).
 * Подпись — проп label или слот по умолчанию (слот перекрывает проп label):
 * как у SkInput, подпись связана с полем через aria-labelledby и id подписи,
 * клик по подписи ставит фокус в поле. Нативные атрибуты (id, name, aria-*…)
 * пробрасываются на <textarea>. Enter переносит строку — события press-enter
 * у многострочного поля нет. autofillLock работает как у SkInput: поле readonly
 * до первого фокуса и с autocomplete="off", чтобы браузер не подставлял пароль.
 *
 * @slot default — разметка подписи вместо текста пропа label (связывается
 * с полем через aria-labelledby, клик ставит фокус в поле).
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Текущее значение поля */
  modelValue?: string
  /** Начальное число видимых строк (целое ≥ 1) */
  rows?: number
  /** Авто-высота по содержимому без вертикального скроллбара (только на клиенте) */
  autosize?: boolean
  /** Максимальное число символов */
  maxlength?: number | string
  /** Плейсхолдер */
  placeholder?: string
  /** Отключено: приглушено и не отвечает */
  disabled?: boolean
  /** Просмотр без редактирования */
  readonly?: boolean
  /** Ошибка валидации: красная рамка и aria-invalid */
  error?: boolean
  /** Подпись строкой; слот по умолчанию перекрывает её */
  label?: string
  /** Где подпись: справа, слева, сверху или снизу */
  labelPosition?: SkLabelPosition
  /** Поле и строка растягиваются на всю ширину обрамляющего блока */
  stretch?: boolean
  /** Хак против автозаполнения Chromium/Яндекс (readonly до первого фокуса) */
  autofillLock?: boolean
  /** Значение autocomplete; действует только при autofillLock: false, иначе принудительно 'off' */
  autocomplete?: string
  /** PassThrough — секции { root?, wrapper?, field?, textarea?, label? } */
  pt?: SkTextareaPt
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  rows: 4,
  autosize: false,
  maxlength: undefined,
  placeholder: undefined,
  disabled: false,
  readonly: false,
  error: false,
  label: undefined,
  labelPosition: 'right',
  stretch: false,
  autofillLock: true,
  autocomplete: undefined,
  pt: undefined,
})

const emit = defineEmits<{
  /** Обновление v-model при вводе текста */
  (e: 'update:modelValue', value: string): void
  /** Нативная потеря фокуса */
  (e: 'blur', event: FocusEvent): void
}>()

/** Ref на нативный textarea — высота при autosize, фокус по клику на подпись */
const textareaRef = ref<HTMLTextAreaElement | null>(null)

/** Хак против автозаполнения: readonly до первого фокуса (как у SkInput) */
const locked = ref(props.autofillLock)

/** Целое число строк ≥ 1: дробные и значения < 1 приводятся к безопасному минимуму */
const normalizedRows = computed(() => {
  const n = Math.floor(Number(props.rows))
  return Number.isFinite(n) && n >= 1 ? n : 1
})

/** id подписи — связь с полем для скринридеров, как у SkInput */
const labelId = useId()

const slots = useSlots()
const hasLabel = computed(() => !!props.label || !!slots.default)

const resolved = computed(() =>
  resolveTextareaPt(
    {
      error: props.error,
      disabled: props.disabled,
      labelPosition: props.labelPosition,
      stretch: props.stretch,
      hasLabel: hasLabel.value,
      autosize: props.autosize,
    },
    props.pt,
  ),
)

/** Пересчёт высоты по scrollHeight — только на клиенте и только при autosize */
const adjustHeight = () => {
  if (!props.autosize || typeof window === 'undefined') return
  const el = textareaRef.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight}px`
}

const handleInput = (event: Event) => {
  emit('update:modelValue', (event.target as HTMLTextAreaElement).value)
  adjustHeight()
}

/** Клик по подписи ставит фокус в поле (после снятия autofillLock) */
const focusTextarea = () => {
  locked.value = false
  textareaRef.value?.focus()
}

watch(
  () => props.modelValue,
  () => {
    if (!props.autosize || typeof window === 'undefined') return
    void nextTick(adjustHeight)
  },
)

watch(
  () => props.autosize,
  (enabled) => {
    if (typeof window === 'undefined') return
    if (enabled) {
      void nextTick(adjustHeight)
    } else if (textareaRef.value) {
      textareaRef.value.style.height = ''
    }
  },
)

onMounted(() => {
  adjustHeight()
})

/** Нативный textarea наружу: программный фокус и доступ к элементу */
defineExpose({ textarea: textareaRef })
</script>

<template>
  <span :class="resolved.root.class" :style="resolved.root.style">
    <span :class="resolved.wrapper.class" :style="resolved.wrapper.style">
      <span :class="resolved.field.class" :style="resolved.field.style">
        <textarea
          v-bind="$attrs"
          ref="textareaRef"
          :value="modelValue"
          :rows="normalizedRows"
          :maxlength="maxlength"
          :placeholder="placeholder"
          :disabled="disabled"
          :readonly="readonly || locked"
          :autocomplete="autofillLock ? 'off' : autocomplete"
          :aria-invalid="error ? 'true' : undefined"
          :aria-labelledby="$slots.default || label ? labelId : undefined"
          :class="resolved.textarea.class"
          :style="resolved.textarea.style"
          @focus="locked = false"
          @blur="emit('blur', $event)"
          @input="handleInput"
        />
      </span>
    </span>

    <span
      v-if="$slots.default || label"
      :id="labelId"
      :class="resolved.label.class"
      :style="resolved.label.style"
      @click="focusTextarea"
    >
      <slot>{{ label }}</slot>
    </span>
  </span>
</template>
