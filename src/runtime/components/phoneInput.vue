<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { SkInputPt, SkLabelPosition } from '../utils/passThrough'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkInput from './input.vue'

/**
 * SkPhoneInput — поле российского телефона.
 * Обёртка над SkInput: набор форматируется маской +7 (912) 345-67-89 на лету,
 * при потере фокуса проверяется полнота номера (10 цифр после кода страны).
 * Невалидное непустое значение красит рамку, добор цифр снимает ошибку на
 * лету. Пустое поле не ошибка — обязательность остаётся за потребителем
 * (проп error). Текст ошибки компонент не рисует: он даёт только состояние
 * рамки.
 * Код страны в начале снимается: 7 — всегда, 8 — когда за ней 9 или 8
 * (8912…, 8800… — выход в межгород). Городские коды 812, 800, 843 набираются
 * как есть. Вставка из буфера и автозаполнение принимают любой вид:
 * «89123456789», «+7 (912) 345-67-89», «8 800 123-45-67». Лишние цифры сверх
 * десяти игнорируются, поэтому случайная нажатая кнопка после полного номера
 * ничего не портит.
 * Backspace и Delete перепрыгивают разделители маски: стирается ближайшая
 * цифра, а не тире или скобка.
 * Настоящий тип поля — tel: по спецификации HTML у него есть selection API,
 * и телефонная клавиатура на мобильных сохраняется.
 * Подпись (label/labelPosition/stretch) и нативные атрибуты
 * (name, id, maxlength…) и остальные события (press-enter, clear)
 * пробрасываются на SkInput.
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Текущее значение: с разделителями — как в поле, или без них при normalized */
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
  /** Нативная потеря фокуса */
  (e: 'blur', event: FocusEvent): void
}>()

/** Ссылка на SkInput — его exposed нативный input правит DOM синхронно */
const wrapper = ref<{ input: HTMLInputElement | null } | null>(null)

/** Локальные цифры из произвольного текста: код страны в начале снимается */
function parseDigits(value: string): string {
  let d = value.replace(/\D/g, '')
  if (d.length > 1 && d.charAt(0) === '7') {
    d = d.slice(1) // 7912… — семёрка-код страны, +7 уже стоит в маске
  } else if (d.length > 1 && d.charAt(0) === '8' && (d.charAt(1) === '9' || d.charAt(1) === '8')) {
    d = d.slice(1) // 8912…, 8800… — восьмёрка-выход в межгород; 812, 800, 843 не трогаем
  }
  return d.slice(0, 10)
}

/** Маска: разделители появляются по мере ввода, строка всегда кончается цифрой */
function formatPhone(d: string): string {
  if (!d) return ''
  let out = '+7 ('
  for (let i = 0; i < d.length; i++) {
    if (i === 3) out += ') '
    if (i === 6 || i === 8) out += '-'
    out += d.charAt(i)
  }
  return out
}

/** Сколько локальных цифр стоит до позиции pos — семёрка кода страны в счёт не идёт */
function digitsBefore(s: string, pos: number): number {
  let count = 0
  for (let i = 0; i < pos && i < s.length; i++) {
    if (/\d/.test(s.charAt(i)) && !(s.startsWith('+7') && i === 1)) count++
  }
  return count
}

/** Позиция каретки после n локальных цифр; до первой — сразу за шапкой «+7 (» */
function caretAfter(s: string, n: number): number {
  if (n <= 0) return s ? 4 : 0
  let count = 0
  for (let i = 0; i < s.length; i++) {
    if (/\d/.test(s.charAt(i)) && !(s.startsWith('+7') && i === 1)) {
      count++
      if (count === n) return i + 1
    }
  }
  return s.length
}

/** Локальные цифры номера — источник правды поля */
const digits = ref(parseDigits(props.modelValue))

/** Отформатированный вид — ровно то, что стоит в поле */
const display = computed(() => formatPhone(digits.value))

/** Пользователь уже терял поле: с этого момента ошибка видна на лету */
const touched = ref(false)

/** Внутренняя проверка полноты номера */
const internalError = ref(false)

/** Итоговая рамка: внешняя ошибка ИЛИ внутренняя проверка */
const hasError = computed(() => props.error || internalError.value)

/** Полнота номера: пустое поле не ошибка, неполное — ошибка */
const checkError = (d: string) => d.length > 0 && d.length < 10

/** Применить набор цифр: синхронно правит DOM, ставит каретку и отдаёт модель */
const applyDigits = (d: string, caretDigits: number) => {
  digits.value = d
  if (touched.value) internalError.value = checkError(d)
  const el = wrapper.value?.input
  if (el) {
    // Правка DOM до патча Vue: патч после нас видит равные значения и не
    // трогает поле — каретка остаётся там, где печатал пользователь
    if (el.value !== display.value) el.value = display.value
    const pos = caretAfter(display.value, caretDigits)
    el.setSelectionRange(pos, pos)
  }
  emit('update:modelValue', props.normalized ? (d ? '+7' + d : '') : display.value)
}

const handleInput = (raw: string) => {
  const el = wrapper.value?.input
  const caret = el?.selectionStart ?? raw.length
  applyDigits(parseDigits(raw), digitsBefore(raw, caret))
}

const handleBlur = (event: FocusEvent) => {
  touched.value = true
  internalError.value = checkError(digits.value)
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
  // Ближайшая цифра в сторону удаления — разделители перепрыгиваем, шапку «+7» не трогаем
  let i = backward ? start - 1 : start
  let target = -1
  while (i >= 0 && i < value.length) {
    if (/\d/.test(value.charAt(i)) && !(value.startsWith('+7') && i === 1)) {
      target = i
      break
    }
    i += backward ? -1 : 1
  }
  event.preventDefault()
  if (target === -1) return
  const k = digitsBefore(value, target)
  applyDigits(digits.value.slice(0, k) + digits.value.slice(k + 1), k)
}

/** Значение извне (например, нормализованное +79123456789) — поле показывает маску */
watch(
  () => props.modelValue,
  (value) => {
    const d = parseDigits(value ?? '')
    if (d !== digits.value) {
      digits.value = d
      // Внешняя смена модели пересчитывает внутреннюю ошибку
      if (touched.value) internalError.value = checkError(d)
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
    @keydown="handleKeydown"
  ><slot /></SkInput>
</template>
