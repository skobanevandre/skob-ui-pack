<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { SkInputPt, SkLabelPosition } from '../utils/passThrough'
import { SK_PHONE_DEFAULT_MASK, createSkPhoneMask } from '../utils/skPhoneMask'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkInput from './input.vue'

/**
 * SkPhoneInput — поле телефона с маской ввода.
 * Маска — строка-шаблон: # — позиция цифры, остальные знаки — шапка и
 * разделители. По умолчанию '+7 (###) ###-##-##' — пак родом из России,
 * и это честно заявлено; для другой страны передайте свою маску:
 * '+1 (###) ###-####', '+380 ## ###-##-##'. Остальное выводится из маски:
 * сколько цифр ждать (столько, сколько #), какой код страны снимается при
 * вводе, что попадает в модель без разделителей при normalized.
 * Набор форматируется на лету, при потере фокуса проверяется полнота
 * номера. Невалидное непустое значение красит рамку, добор цифр снимает
 * ошибку на лету. Пустое поле не ошибка — обязательность остаётся за
 * потребителем (проп error). Текст ошибки компонент не рисует: он даёт
 * только состояние рамки.
 * Вставка из буфера и автозаполнение принимают любой вид: «89123456789»,
 * «+7 (912) 345-67-89», «8 800 123-45-67». Лишние цифры сверх мест маски
 * игнорируются, поэтому случайная нажатая кнопка после полного номера
 * ничего не портит.
 * Backspace и Delete перепрыгивают разделители маски: стирается ближайшая
 * цифра, а не тире или скобка; шапку стереть нельзя.
 * Настоящий тип поля — tel: по спецификации HTML у него есть selection API,
 * и телефонная клавиатура на мобильных сохраняется.
 * Подпись (label/labelPosition/stretch) и нативные атрибуты
 * (name, id, maxlength…) передаются на SkInput. События press-enter и clear
 * объявлены явно и пробрасываются с внутреннего SkInput ровно один раз
 * (остальные слушатели уходят через $attrs).
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Текущее значение: с разделителями — как в поле, или без них при normalized */
  modelValue?: string
  /** Маска: # — позиция цифры, остальные знаки — шапка и разделители */
  mask?: string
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
  /** В модели без разделителей: +79123456789 вместо +7 (912) 345-67-89 */
  normalized?: boolean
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
  mask: SK_PHONE_DEFAULT_MASK,
  placeholder: undefined,
  icon: undefined,
  clearable: false,
  disabled: false,
  error: false,
  normalized: false,
  autofillLock: true,
  label: undefined,
  labelPosition: 'right',
  stretch: false,
  pt: undefined,
})

const emit = defineEmits<{
  /** Обновление v-model — с разделителями или без них, как задано normalized */
  (e: 'update:modelValue', value: string): void
  /** Значение очищено крестиком */
  (e: 'clear'): void
  /** Нативная потеря фокуса */
  (e: 'blur', event: FocusEvent): void
  /** Нажат Enter в поле */
  (e: 'press-enter', event: KeyboardEvent): void
}>()

if (import.meta.dev && !props.mask.includes('#')) {
  console.warn('[SkPhoneInput] в mask нет позиций цифр (#): поле не примет ввод')
}

/** Ссылка на SkInput — его exposed нативный input правит DOM синхронно */
const wrapper = ref<{ input: HTMLInputElement | null } | null>(null)

/** Операции маски пересобираются при смене пропа — остальное из неё выводится */
const maskApi = computed(() => createSkPhoneMask(props.mask))

/** Локальные цифры номера — источник правды поля */
const digits = ref(maskApi.value.parseDigits(props.modelValue))

/** Отформатированный вид — ровно то, что стоит в поле */
const display = computed(() => maskApi.value.format(digits.value))

/** Пользователь уже терял поле: с этого момента ошибка видна на лету */
const touched = ref(false)

/** Внутренняя проверка полноты номера */
const internalError = ref(false)

/** Итоговая рамка: внешняя ошибка ИЛИ внутренняя проверка */
const hasError = computed(() => props.error || internalError.value)

/** Применить набор цифр: синхронно правит DOM, ставит каретку и отдаёт модель */
const applyDigits = (d: string, caretDigits: number) => {
  digits.value = d
  if (touched.value) internalError.value = maskApi.value.isComplete(d)
  const el = wrapper.value?.input
  if (el) {
    // Правка DOM до патча Vue: патч после нас видит равные значения и не
    // трогает поле — каретка остаётся там, где печатал пользователь
    if (el.value !== display.value) el.value = display.value
    const pos = maskApi.value.caretPos(display.value, caretDigits)
    el.setSelectionRange(pos, pos)
  }
  emit('update:modelValue', props.normalized ? (d ? maskApi.value.prefixDigits + d : '') : display.value)
}

const handleInput = (raw: string) => {
  const el = wrapper.value?.input
  const caret = el?.selectionStart ?? raw.length
  applyDigits(maskApi.value.parseDigits(raw), maskApi.value.digitsBefore(raw, caret))
}

const handleBlur = (event: FocusEvent) => {
  touched.value = true
  internalError.value = maskApi.value.isComplete(digits.value)
  emit('blur', event)
}

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key !== 'Backspace' && event.key !== 'Delete') return
  const el = wrapper.value?.input
  if (!el) return
  const start = el.selectionStart
  const end = el.selectionEnd
  if (start === null || end === null || start !== end) return // выделение удаляет нативно
  const value = el.value
  const backward = event.key === 'Backspace'
  // Ближайшая цифра номера в сторону удаления — разделители и шапку перепрыгиваем
  let i = backward ? start - 1 : start
  let target = -1
  while (i >= 0 && i < value.length) {
    if (/\d/.test(value.charAt(i)) && i >= maskApi.value.prefix.length) {
      target = i
      break
    }
    i += backward ? -1 : 1
  }
  event.preventDefault()
  if (target === -1) return
  const k = maskApi.value.digitsBefore(value, target)
  applyDigits(digits.value.slice(0, k) + digits.value.slice(k + 1), k)
}

/** Значение извне (например, нормализованное +79123456789) — поле показывает маску */
watch(
  () => props.modelValue,
  (value) => {
    const d = maskApi.value.parseDigits(value ?? '')
    if (d !== digits.value) {
      digits.value = d
      // Внешняя смена модели пересчитывает внутреннюю ошибку
      if (touched.value) internalError.value = maskApi.value.isComplete(d)
    }
  },
)
</script>

<template>
  <SkInput
    ref="wrapper"
    v-bind="$attrs"
    type="tel"
    :model-value="display"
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
    @keydown="handleKeydown"
  ><slot /></SkInput>
</template>
