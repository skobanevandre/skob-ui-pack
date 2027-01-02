<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { SkInputPt, SkLabelPosition } from '../utils/passThrough'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkInput from './input.vue'

/**
 * SkEmailInput — поле email.
 * Обёртка над SkInput: приводит ввод к нижнему регистру, при потере фокуса
 * проверяет формат. Невалидное непустое значение красит рамку, повторный
 * ввод снимает ошибку на лету. Пустое поле не ошибка — «обязательность»
 * остаётся за потребителем (проп error). Текст ошибки компонент не рисует:
 * он даёт только состояние рамки.
 * Настоящий тип поля — text с inputmode="email": у type="email" по
 * спецификации HTML нет selection API, и каретку нельзя поставить в
 * середину строки. Почтовая клавиатура на мобильных сохраняется.
 * Подпись (label/labelPosition/stretch) и нативные атрибуты
 * (name, id, maxlength…) передаются на SkInput. События press-enter и clear
 * объявлены явно и пробрасываются с внутреннего SkInput ровно один раз
 * (остальные слушатели уходят через $attrs).
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Текущее значение email */
  modelValue?: string
  /** Плейсхолдер */
  placeholder?: string
  /** Имя иконки слева из реестра Icon */
  icon?: string
  /** Крестик очистки значения */
  clearable?: boolean
  /** Отключено: приглушено и не отвечает */
  disabled?: boolean
  /** Внешняя ошибка валидации: красная рамка */
  error?: boolean
  /** Хак против автозаполнения Chromium/Яндекс (readonly до первого фокуса) */
  autofillLock?: boolean
  /** Подпись строкой; слот перекрывает её */
  label?: string
  /** Где подпись: справа, слева, сверху или снизу */
  labelPosition?: SkLabelPosition
  /** Поле и строка растягиваются на всю ширину обрамляющего блока */
  stretch?: boolean
  /** PassThrough — секции SkInput */
  pt?: SkInputPt
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  placeholder: undefined,
  icon: undefined,
  clearable: false,
  disabled: false,
  error: false,
  autofillLock: true,
  label: undefined,
  labelPosition: 'right',
  stretch: false,
  pt: undefined,
})

const emit = defineEmits<{
  /** Обновление v-model — значение в нижнем регистре */
  (e: 'update:modelValue', value: string): void
  /** Значение очищено крестиком */
  (e: 'clear'): void
  /** Нативная потеря фокуса */
  (e: 'blur', event: FocusEvent): void
  /** Нажат Enter в поле */
  (e: 'press-enter', event: KeyboardEvent): void
}>()

/** Ссылка на SkInput — его exposed нативный input правит DOM синхронно */
const wrapper = ref<{ input: HTMLInputElement | null } | null>(null)

/** Формат email */
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Пользователь уже терял поле: с этого момента ошибка видна на лету */
const touched = ref(false)

/** Внутренняя проверка формата */
const internalError = ref(false)

/** Итоговая рамка: внешняя ошибка ИЛИ внутренняя проверка */
const hasError = computed(() => props.error || internalError.value)

const handleInput = (value: string) => {
  const lower = value.toLowerCase()
  if (touched.value) {
    internalError.value = lower.length > 0 && !EMAIL_REGEX.test(lower)
  }
  // Синхронная правка DOM: патч Vue после нас увидит равные значения и не
  // тронет поле — каретка останется там, где печатал пользователь
  if (wrapper.value?.input && wrapper.value.input.value !== lower) {
    wrapper.value.input.value = lower
  }
  emit('update:modelValue', lower)
}

const handleBlur = (event: FocusEvent) => {
  touched.value = true
  if (props.modelValue) {
    internalError.value = !EMAIL_REGEX.test(props.modelValue)
  } else {
    internalError.value = false
  }
  emit('blur', event)
}

/** Внешняя смена модели пересчитывает ошибку: валидное значение гасит рамку */
watch(
  () => props.modelValue,
  (value) => {
    if (touched.value) internalError.value = !!value && !EMAIL_REGEX.test(value)
  },
)
</script>

<template>
  <SkInput
    ref="wrapper"
    v-bind="$attrs"
    type="text"
    inputmode="email"
    autocapitalize="none"
    spellcheck="false"
    :model-value="modelValue"
    :placeholder="placeholder"
    :icon="icon"
    :clearable="clearable"
    :disabled="disabled"
    :error="hasError"
    :autofill-lock="autofillLock"
    :label="label"
    :label-position="labelPosition"
    :stretch="stretch"
    :pt="pt"
    @update:model-value="handleInput"
    @blur="handleBlur"
    @press-enter="emit('press-enter', $event)"
    @clear="emit('clear')"
  ><slot /></SkInput>
</template>
