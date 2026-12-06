<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { SkOtpInputPt } from '../utils/passThrough'
import { resolveOtpInputPt } from '../utils/passThrough'

/**
 * SkOtpInput — ввод одноразового кода: length ячеек, по одному символу.
 * v-model держит строку целиком ('1234'); неполный код — тоже значение.
 * Ячейки заполняются слева направо без пропусков: ввод и вставка попадают
 * в первую свободную ячейку, правка готового символа — по месту.
 * complete срабатывает, когда код набран полностью (только действием
 * пользователя, программная установка не считает). Клавиатура: стрелки и
 * Home/End двигают фокус, Backspace стирает символ и возвращается в прошлую
 * ячейку, Delete стирает со сдвигом хвоста влево, вставка из буфера
 * раскладывает символы по ячейкам от места вставки. Полный код из буфера
 * (автоподстановка SMS) в одну ячейку тоже раскладывается. integerOnly —
 * только цифры (фильтр ввода и вставки плюс цифровая клавиатура на
 * мобильных), mask — точки вместо символов (type password). Первая ячейка
 * несёт autocomplete="one-time-code" — автоподстановка кода из SMS на iOS
 * и Android. Значение живёт в v-model: без слушателя update:modelValue
 * ввод не сохранится. Нативные атрибуты (name, id, class…) пробрасываются
 * на root-обёртку группы.
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Введённые символы одной строкой: '12' — заполнены первые две ячейки */
  modelValue?: string
  /** Число ячеек */
  length?: number
  /** Только цифры: фильтр ввода и вставки + цифровая клавиатура на мобильных */
  integerOnly?: boolean
  /** Точки вместо символов */
  mask?: boolean
  /** Ошибка валидации: красная рамка */
  error?: boolean
  /** Отключено: приглушено и не отвечает */
  disabled?: boolean
  /** Просмотр без редактирования */
  readonly?: boolean
  /** PassThrough — секции { root?, cell? } */
  pt?: SkOtpInputPt
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  length: 6,
  integerOnly: true,
  mask: false,
  error: false,
  disabled: false,
  readonly: false,
  pt: undefined,
})

const emit = defineEmits<{
  /** update:modelValue — вся строка кода; complete — код набран полностью */
  (e: 'update:modelValue' | 'complete', value: string): void
  /** Фокус покинул группу ячеек */
  (e: 'blur', event: FocusEvent): void
}>()

/** Ячейки — настоящие input: фокус, каретка и вставка живут в браузере */
const cellRefs = ref<Array<HTMLInputElement | null>>([])

const setCellRef = (el: unknown, index: number) => {
  if (el) cellRefs.value[index] = el as HTMLInputElement
}

/** Допустимый символ: цифра при integerOnly, иначе любой одиночный */
const isValidChar = (char: string) =>
  props.integerOnly ? /\d/.test(char) : char.length === 1

/** Приведение внешнего значения к коду: чистка недопустимых символов и обрезка по length */
const sanitize = (value: string) =>
  Array.from(value).filter(isValidChar).slice(0, props.length).join('')

/** Значение компонента — внешнее, приведённое к коду */
const value = computed(() => sanitize(props.modelValue))

/** Символы ячеек: одна строка кода, размазанная по ячейкам */
const cells = computed(() =>
  Array.from({ length: props.length }, (_, index) => value.value[index] ?? ''),
)

/** Внешнее значение с недопустимыми символами или длиннее length — тихо исправить */
watch(
  () => [props.modelValue, props.length] as const,
  () => {
    const clean = sanitize(props.modelValue)
    if (clean !== props.modelValue) emit('update:modelValue', clean)
  },
)

/** Сборка пресета + pt */
const resolved = computed(() =>
  resolveOtpInputPt({ error: props.error, disabled: props.disabled }, props.pt),
)

/** Фокус на ячейку index с прижимом к границам */
const focusCell = (index: number) => {
  const bounded = Math.max(0, Math.min(props.length - 1, index))
  cellRefs.value[bounded]?.focus()
}

/** Запись кода и события: update всегда, complete — при полном заполнении */
const commit = (next: string) => {
  emit('update:modelValue', next)
  if (next.length === props.length) emit('complete', next)
}

/** Порция символов (вставка, автоподстановка SMS) от места вставки */
const applyChars = (index: number, chars: string[]) => {
  if (!chars.length) return
  const from = Math.min(index, value.value.length)
  const applied = chars.slice(0, props.length - from)
  const base = Array.from({ length: from }, (_, i) => value.value[i] ?? '')
  commit([...base, ...applied].join(''))
  focusCell(Math.min(from + applied.length, props.length - 1))
}

const onInput = (index: number, event: Event) => {
  if (props.disabled || props.readonly) return
  const target = event.target as HTMLInputElement
  const chars = Array.from(target.value).filter(isValidChar)
  // Недопустимый символ не проходит: вернуть ячейку к значению кода
  if (!chars.length) {
    target.value = cells.value[index]
    return
  }
  // Несколько символов за раз — это вставка или автоподстановка: раскладывать
  if (chars.length > 1) {
    applyChars(index, chars)
    return
  }
  // Код без пропусков: ввод не в следующую пустую ячейку попадает в первую свободную
  const at = index > value.value.length ? value.value.length : index
  const next = Array.from(
    { length: Math.max(at + 1, value.value.length) },
    (_, i) => value.value[i] ?? '',
  )
  next[at] = chars[0]
  commit(next.join(''))
  if (at < props.length - 1) focusCell(at + 1)
}

const onKeyDown = (index: number, event: KeyboardEvent) => {
  if (event.key === 'ArrowLeft' && index > 0) {
    event.preventDefault()
    focusCell(index - 1)
    return
  }
  if (event.key === 'ArrowRight' && index < props.length - 1) {
    event.preventDefault()
    focusCell(index + 1)
    return
  }
  if (event.key === 'Home') {
    event.preventDefault()
    focusCell(0)
    return
  }
  if (event.key === 'End') {
    event.preventDefault()
    focusCell(props.length - 1)
    return
  }
  // Дальше — только правка: на чтение (readonly) не реагировать
  if (props.disabled || props.readonly) return
  if (event.key === 'Backspace') {
    event.preventDefault()
    const chars = Array.from(value.value)
    if (chars[index]) {
      chars.splice(index, 1)
      commit(chars.join(''))
    } else if (index > 0) {
      chars.splice(index - 1, 1)
      commit(chars.join(''))
      focusCell(index - 1)
    }
    return
  }
  if (event.key === 'Delete') {
    const chars = Array.from(value.value)
    if (chars[index]) {
      chars.splice(index, 1)
      commit(chars.join(''))
    }
  }
}

const onPaste = (index: number, event: ClipboardEvent) => {
  if (props.disabled || props.readonly) return
  event.preventDefault()
  const text = event.clipboardData?.getData('text') ?? ''
  applyChars(index, Array.from(text).filter(isValidChar))
}

/** Фокус покинул группу: relatedTarget внутри root — переход между ячейками */
const onBlur = (event: FocusEvent) => {
  const root = event.currentTarget as HTMLElement
  if (root.contains(event.relatedTarget as Node | null)) return
  emit('blur', event)
}

/** Фокус на первую пустую ячейку (на последнюю, если код полон) */
const focus = () => {
  const empty = cells.value.findIndex((char) => char === '')
  focusCell(empty === -1 ? props.length - 1 : empty)
}

/** Фокус из-за пределов компонента */
defineExpose({ focus })
</script>

<template>
  <div
    v-bind="$attrs"
    :class="resolved.root.class"
    :style="resolved.root.style"
    @focusout="onBlur"
  >
    <input
      v-for="i in length"
      :key="i"
      :ref="(el) => setCellRef(el, i - 1)"
      :value="cells[i - 1]"
      :type="mask ? 'password' : 'text'"
      :inputmode="integerOnly ? 'numeric' : 'text'"
      maxlength="1"
      :disabled="disabled"
      :readonly="readonly"
      :autocomplete="i === 1 ? 'one-time-code' : 'off'"
      :aria-label="`Символ ${i} из ${length}`"
      :aria-invalid="error ? 'true' : undefined"
      :class="resolved.cell.class"
      :style="resolved.cell.style"
      @input="onInput(i - 1, $event)"
      @keydown="onKeyDown(i - 1, $event)"
      @paste="onPaste(i - 1, $event as ClipboardEvent)"
    />
  </div>
</template>
