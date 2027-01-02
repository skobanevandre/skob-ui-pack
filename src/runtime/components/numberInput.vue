<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { SkInputPt, SkLabelPosition } from '../utils/passThrough'
import { skClampNumber, skFilterNumberInput, skNumberDecimals, skParseNumberInput } from '../utils/skNumber'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkInput from './input.vue'

/**
 * SkNumberInput — поле числового ввода без встроенных кнопок «−/+».
 * Обёртка над SkInput: модель строго number | null (никогда строка; пустое
 * поле или очистка крестиком — null, не 0). Собственной секции в defaultSkin
 * и собственного pt у компонента нет: тип pt — SkInputPt, рендер и шкурка —
 * от внутреннего SkInput. Степперы при необходимости потребитель собирает
 * сам кнопками SkButton вокруг поля.
 * Настоящий тип поля — text (не type="number", который пропускает e, +, - и
 * неоднозначен с запятой, и у которого нет selection API) с inputmode="numeric"
 * при decimals = 0 и inputmode="decimal" при decimals > 0.
 * decimals — число знаков после разделителя (по умолчанию 0 — целые; 2 —
 * деньги, 3 — коэффициенты; отрицательное значение трактуется как 0).
 * Фильтр ввода и вставки один: только цифры и (при decimals > 0) один
 * разделитель — можно вводить и запятую, и точку; во время ввода в поле
 * остаётся тот символ разделителя, который ввёл пользователь. Дробная часть
 * ограничивается decimals знаками И при наборе, И при вставке. Минус, плюс,
 * пробелы-разряды, буквы, «e» и валюта отбрасываются («1 250,5 ₽» → «1250,5»).
 * Служебные клавиши, Shift и сочетания с Ctrl/Meta/Alt всегда разрешены;
 * физические цифровые клавиши узнаются и по event.code (Digit… или Numpad…).
 * Каретка при фильтрации не прыгает в конец: считается по уцелевшим символам
 * до исходной позиции курсора с учётом замены выделенного при вставке, а DOM
 * правится синхронно через expose SkInput — Vue при следующем патче видит
 * равные значения и поле не перезаписывает.
 * Модель на лету: пустой текст или одиночный разделитель («,»/«.», текст ещё
 * не число) → null; число → это число БЕЗ клэмпа min/max, чтобы поле можно
 * было стереть и набрать новое значение по цифрам (для min=1 при наборе «10»
 * в модели сначала 1, потом 10, а «50» сверх max=20 при вводе остаётся 50).
 * Ограничение [min, max] и округление до decimals применяются на blur и по
 * Enter: текст нормализуется в String(итогового числа) (разделитель становится
 * точкой, «12,50» → «12.5», «12,» → «12»), итоговый update:modelValue
 * эмитится, если число изменилось, а затем blur / press-enter.
 * События press-enter, blur, clear и update:modelValue объявлены явно в
 * defineEmits и пробрасываются с внутреннего SkInput — слушатель потребителя
 * срабатывает ровно один раз (clear от крестика — один раз, модель → null).
 * aria-метки и тексты крестика — от SkInput и словаря локали; нативные
 * атрибуты (name, id, aria-label, autocomplete…) идут через $attrs.
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Текущее число или null (пустое поле); строка в модель не попадает */
  modelValue?: number | null
  /** Нижняя граница: применяется на blur и Enter, на лету не клэмпит */
  min?: number
  /** Верхняя граница: применяется на blur и Enter, на лету не клэмпит */
  max?: number
  /** Знаков после разделителя: 0 — целые (по умолчанию), 2 — деньги, 3 — коэффициенты */
  decimals?: number
  /** Плейсхолдер */
  placeholder?: string
  /** Крестик очистки значения */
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
  decimals: 0,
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
  /** Обновление v-model — всегда конечное число или null (пусто/одиночный разделитель) */
  (e: 'update:modelValue', value: number | null): void
  /** Нативная потеря фокуса — после округления и клэмпа в [min, max] */
  (e: 'blur', event: FocusEvent): void
  /** Нажат Enter в поле — после округления и клэмпа в [min, max] */
  (e: 'press-enter', event: KeyboardEvent): void
  /** Значение очищено крестиком (ровно один раз) */
  (e: 'clear'): void
}>()

/** Ссылка на SkInput — его exposed нативный input правит DOM синхронно */
const wrapper = ref<{ input: HTMLInputElement | null } | null>(null)

/** Нормализованное число знаков после разделителя */
const decimalsValue = computed(() => skNumberDecimals(props.decimals))

/** Мобильная клавиатура: цифровая для целых, с разделителем для дробных */
const inputmode = computed(() => (decimalsValue.value === 0 ? 'numeric' : 'decimal'))

/** Число модели → текст поля (null → пустая строка) */
const formatModel = (value: number | null | undefined): string =>
  typeof value === 'number' && Number.isFinite(value) ? String(value) : ''

/** Локальный текст поля — источник правды отображения во время набора */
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

/** Отфильтрованный текст: в поле и локальный ref, плюс число/null в модель */
const applyText = (raw: string, selectionStart: number | null, selectionEnd: number | null) => {
  const res = skFilterNumberInput(raw, selectionStart, selectionEnd, decimalsValue.value)
  text.value = res.value
  syncDom(res.value, res.caret)
  emit('update:modelValue', skParseNumberInput(res.value))
}

const handleInput = (raw: string) => {
  const el = wrapper.value?.input
  const start = el?.selectionStart ?? raw.length
  const end = el?.selectionEnd ?? start
  applyText(raw, start, end)
}

/** Вставка фильтруется тем же правилом, каретка — сразу за вставленным куском */
const handlePaste = (event: ClipboardEvent) => {
  const pasted = event.clipboardData?.getData('text')
  // Нет доступа к буферу — отдаём нативной вставке, её отфильтрует handleInput
  if (pasted == null) return
  event.preventDefault()
  const el = wrapper.value?.input
  const current = el?.value ?? text.value
  const start = el?.selectionStart ?? current.length
  const end = el?.selectionEnd ?? start
  const raw = current.slice(0, start) + pasted + current.slice(end)
  applyText(raw, start, start + pasted.length)
}

/** Служебные клавиши и Ctrl/Meta/Alt пропускаем; остальные не-цифры гасим заранее */
const handleKeydown = (event: KeyboardEvent) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return
  if (event.key.length !== 1) return
  if (/^Digit[0-9]$/.test(event.code) || /^Numpad[0-9]$/.test(event.code)) return
  if (event.key >= '0' && event.key <= '9') return
  if (decimalsValue.value > 0 && (event.key === '.' || event.key === ',')) return
  event.preventDefault()
}

/** Крестик SkInput уже прислал update:modelValue('') → handleInput('') отдал null */
const handleClear = () => {
  text.value = ''
  emit('clear')
}

/** Нормализация на выходе из поля / Enter: округление до decimals и клэмп в [min, max] */
const commitNormalization = () => {
  const parsed = skParseNumberInput(text.value)
  const nextValue = parsed === null ? null : skClampNumber(parsed, props.min, props.max, decimalsValue.value)
  const nextText = nextValue === null ? '' : String(nextValue)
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

/** Внешняя смена модели: обновляем текст, только если он уже не означает то же число */
watch(
  () => props.modelValue,
  (value) => {
    const incoming = typeof value === 'number' && Number.isFinite(value) ? value : null
    if (skParseNumberInput(text.value) === incoming) return
    const nextText = incoming === null ? '' : String(incoming)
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
    :inputmode="inputmode"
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
