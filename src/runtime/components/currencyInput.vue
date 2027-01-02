<script setup lang="ts">
import { ref, watch } from 'vue'
import type { SkInputPt, SkLabelPosition } from '../utils/passThrough'
import {
  skClampCurrencyKopecks,
  skCurrencyTextToKopecks,
  skFilterCurrencyInput,
  skKopecksToCurrencyText,
} from '../utils/skCurrency'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkInput from './input.vue'

/**
 * SkCurrencyInput — поле денежной суммы: на экране рубли, в модели копейки.
 * Обёртка над SkInput (как SkNumberInput и SkEmailInput). Своя секция в
 * defaultSkin не заводится: внешний вид — от внутреннего SkInput, тип пропа
 * pt — SkInputPt.
 *
 * Модель v-model — ВСЕГДА целое число КОПЕЕК (number, целое ≥ 0) или null для
 * пустого поля: 24999 в модели — это 249 рублей 99 копеек. В поле пользователь
 * видит и вводит РУБЛИ с разделителем «,» или «.» и не более двух знаков после
 * него. Пропов decimals, currency и type нет: два знака дроби и копейки в
 * модели зашиты и не могут быть случайно переключены настройкой.
 *
 * Разделитель текста: во время набора в поле остаётся тот разделитель, который
 * нажал пользователь (запятая или точка), каретка не дёргается. При blur и по
 * Enter текст нормализуется к единому рублёвому виду С ЗАПЯТОЙ и РОВНО ДВУМЯ
 * знаками дроби («249,9» → «249,90», «249.9» → «249,90», «5» → «5,00») — так
 * же форматируется текст при внешней записи modelValue (24999 → «249,99»).
 *
 * Пересчёт без плавающей точки: текст разбирается в копейки функцией
 * skCurrencyTextToKopecks через сборку целых цифр и BigInt (без parseFloat и
 * без * 100), а обратно в текст форматируется skKopecksToCurrencyText через
 * целочисленное деление и остаток BigInt (без (k / 100).toFixed(2)). На лету
 * эмитятся только целые копейки или null («249,9» сразу даёт 24990; пустое
 * поле и строка без цифр — null).
 *
 * Почему внутри SkInput, а не v-model SkNumberInput: SkNumberInput хранит в
 * модели дробные РУБЛИ (skParseNumberInput через Number()), округляет на blur
 * float-функцией skClampNumber и пишет текст через String(число) («249.9», «5»
 * без «,00»). Это неизбежно вносило бы плавающую арифметику и теряло нули в
 * двух знаках. Поэтому используется строковый v-model SkInput, а движок
 * фильтра ввода, лимитов и каретки переиспользуется из utils/skNumber.ts через
 * skFilterCurrencyInput (skFilterNumberInput с decimals = 2 и пределом 13 цифр
 * целой части, гарантирующим сумму в копейках < Number.MAX_SAFE_INTEGER).
 *
 * min и max — В КОПЕЙКАХ (min = 100 означает минимум 1 ₽, max = 100000 —
 * максимум 1000 ₽, min = 0 разрешает ноль). На лету min и max НЕ клэмпят текст
 * и модель (поле можно стереть и набрать заново). Клэмп целочисленным
 * сравнением копеек и нормализация текста до 2 знаков применяются на blur и по
 * press-enter: сначала update:modelValue (если итоговые копейки изменились),
 * затем blur / press-enter. Пустое поле остаётся null и пустым текстом даже
 * при min > 0 — обязательность проверяет форма/сервер.
 * События update:modelValue, blur, press-enter и clear объявлены в defineEmits
 * и пробрасываются с внутреннего SkInput ровно один раз. Крестик очищает текст,
 * ставит модель null (один update:modelValue(null)) и шлёт один clear.
 * Подпись — проп label или слот default; нативные атрибуты (name, id,
 * aria-label, autocomplete…) и icon уходят во внутреннее поле через $attrs.
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Текущая сумма в КОПЕЙКАХ (целое число ≥ 0) или null (пустое поле). 24999 = 249,99 ₽ */
  modelValue?: number | null
  /** Нижняя граница В КОПЕЙКАХ (min=100 — минимум 1 ₽, min=0 — разрешён ноль). Применяется на blur и Enter, на лету не клэмпит */
  min?: number
  /** Верхняя граница В КОПЕЙКАХ (max=100000 — максимум 1000 ₽). Применяется на blur и Enter, на лету не клэмпит */
  max?: number
  /** Плейсхолдер */
  placeholder?: string
  /** Крестик очистки значения (модель → null) */
  clearable?: boolean
  /** Отключено: приглушено и не отвечает */
  disabled?: boolean
  /** Внешняя ошибка валидации формы: красная рамка */
  error?: boolean
  /** Хак против автозаполнения Chromium/Яндекс (readonly до первого фокуса) */
  autofillLock?: boolean
  /** Подпись строкой; слот перекрывает её */
  label?: string
  /** Где подпись: справа, слева, сверху или снизу */
  labelPosition?: SkLabelPosition
  /** Поле и строка растягиваются на всю ширину обрамляющего блока */
  stretch?: boolean
  /** PassThrough — секции SkInput (SkInputPt) */
  pt?: SkInputPt
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: null,
  min: undefined,
  max: undefined,
  placeholder: undefined,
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
  /** Обновление v-model — всегда целое число КОПЕЕК или null (пустое поле / строка без цифр) */
  (e: 'update:modelValue', value: number | null): void
  /** Нативная потеря фокуса — после клэмпа min/max (в копейках) и нормализации текста до 2 знаков */
  (e: 'blur', event: FocusEvent): void
  /** Нажат Enter в поле — после клэмпа min/max (в копейках) и нормализации текста до 2 знаков */
  (e: 'press-enter', event: KeyboardEvent): void
  /** Значение очищено крестиком (ровно один раз, модель уже null) */
  (e: 'clear'): void
}>()

/** Ссылка на SkInput — его exposed нативный input правит DOM синхронно */
const wrapper = ref<{ input: HTMLInputElement | null } | null>(null)

/** Целые копейки модели → текст поля в рублях с запятой и двумя знаками (null → '') */
const formatModel = (value: number | null | undefined): string => skKopecksToCurrencyText(value)

/** Локальный текст поля в рублях — источник правды отображения во время набора */
const text = ref(formatModel(props.modelValue))

/** Синхронная правка нативного input до патча Vue, чтобы патч не тронул каретку */
const syncDom = (nextText: string, caret?: number) => {
  const el = wrapper.value?.input
  if (!el) return
  if (el.value !== nextText) el.value = nextText
  if (caret !== undefined && (el.selectionStart !== caret || el.selectionEnd !== caret)) {
    el.setSelectionRange(caret, caret)
  }
}

/** Отфильтрованный текст рублей в поле и локальный ref, плюс целые копейки/null в модель */
const applyText = (raw: string, selectionStart: number | null, selectionEnd: number | null) => {
  const res = skFilterCurrencyInput(raw, selectionStart, selectionEnd)
  text.value = res.value
  syncDom(res.value, res.caret)
  emit('update:modelValue', skCurrencyTextToKopecks(res.value))
}

const handleInput = (raw: string) => {
  const el = wrapper.value?.input
  const start = el?.selectionStart ?? raw.length
  const end = el?.selectionEnd ?? start
  applyText(raw, start, end)
}

/** Вставка фильтруется тем же правилом, каретка — сразу за уцелевшим вставленным куском */
const handlePaste = (event: ClipboardEvent) => {
  const pasted = event.clipboardData?.getData('text')
  if (pasted == null) return
  event.preventDefault()
  const el = wrapper.value?.input
  const current = el?.value ?? text.value
  const start = el?.selectionStart ?? current.length
  const end = el?.selectionEnd ?? start
  const raw = current.slice(0, start) + pasted + current.slice(end)
  applyText(raw, start, start + pasted.length)
}

/** Служебные клавиши и Ctrl/Meta/Alt пропускаем; цифры и ,/. разрешены, остальные гасим заранее */
const handleKeydown = (event: KeyboardEvent) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return
  if (event.key.length !== 1) return
  if (/^Digit[0-9]$/.test(event.code) || /^Numpad[0-9]$/.test(event.code)) return
  if (event.key >= '0' && event.key <= '9') return
  if (event.key === '.' || event.key === ',') return
  event.preventDefault()
}

/** Крестик SkInput уже прислал update:modelValue('') → handleInput('') отдал модель null */
const handleClear = () => {
  text.value = ''
  emit('clear')
}

/** Нормализация на blur / Enter: клэмп min/max в КОПЕЙКАХ и текст с запятой и двумя знаками */
const commitNormalization = () => {
  const parsed = skCurrencyTextToKopecks(text.value)
  const nextValue = parsed === null ? null : skClampCurrencyKopecks(parsed, props.min, props.max)
  const nextText = nextValue === null ? '' : formatModel(nextValue)
  text.value = nextText
  syncDom(nextText)
  if (nextValue !== props.modelValue) {
    emit('update:modelValue', nextValue)
  }
}

const handleBlur = (event: FocusEvent) => {
  commitNormalization()
  emit('blur', event)
}

const handlePressEnter = (event: KeyboardEvent) => {
  commitNormalization()
  emit('press-enter', event)
}

/**
 * Внешняя запись модели форматируется в рубли с запятой и 2 знаками, но свой же
 * ввод («249,9» → модель 24990 или «249,» → 24900) не переписывается на лету:
 * сравниваем копейки текста с копейками модели целочисленно, без float.
 */
watch(
  () => props.modelValue,
  (value) => {
    const incoming = typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : null
    if (skCurrencyTextToKopecks(text.value) === incoming) return
    const nextText = incoming === null ? '' : formatModel(incoming)
    text.value = nextText
    syncDom(nextText, nextText.length)
  },
)
</script>

<template>
  <SkInput
    ref="wrapper"
    v-bind="$attrs"
    type="text"
    inputmode="decimal"
    :model-value="text"
    :placeholder="placeholder"
    :clearable="clearable"
    :disabled="disabled"
    :error="error"
    :autofill-lock="autofillLock"
    :label="label"
    :label-position="labelPosition"
    :stretch="stretch"
    :pt="pt"
    @update:model-value="handleInput"
    @blur="handleBlur"
    @press-enter="handlePressEnter"
    @clear="handleClear"
    @keydown="handleKeydown"
    @paste="handlePaste"
  ><slot /></SkInput>
</template>
