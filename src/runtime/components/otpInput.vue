<script setup lang="ts">
import { computed, ref, useId, useSlots, watch } from 'vue'
import type { SkOtpInputPt, SkLabelPosition } from '../utils/passThrough'
import { resolveOtpInputPt } from '../utils/passThrough'
import { useSkLocale } from '../composables/useSkLocale'

/**
 * SkOtpInput — ввод одноразового кода: length ячеек, по одному символу.
 * v-model держит строку целиком ('1234'); неполный код — тоже значение.
 * Правка по месту: фокус выделяет символ ячейки, ввод заменяет его,
 * Backspace и Delete опустошают ячейку — хвост кода не сдвигается;
 * Backspace из пустой ячейки переводит фокус к предыдущей. В строку
 * v-model попадают только заполненные символы по порядку. complete
 * срабатывает, когда заполнены все ячейки, и только действием
 * пользователя: программная установка полного значения его не вызывает.
 * Клавиатура: стрелки и Home/End двигают фокус, вставка из буфера
 * раскладывает символы по ячейкам от места вставки; полный код из
 * буфера (автоподстановка SMS) в одну ячейку тоже раскладывается.
 * integerOnly — только цифры (фильтр ввода и вставки плюс цифровая
 * клавиатура на мобильных), mask — точки вместо символов (type
 * password). Первая ячейка несёт autocomplete="one-time-code" —
 * автоподстановка кода из SMS на iOS и Android. Значение живёт в
 * v-model: без слушателя update:modelValue ввод не сохранится.
 * Подпись — проп label или слот (с подписью корень получает роль group
 * и имя для скринридеров); растяжения нет — ячейки фиксированной ширины.
 * Нативные атрибуты (name, id, class…) пробрасываются на root-обёртку
 * группы.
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
  /** Подпись строкой; слот перекрывает её */
  label?: string
  /** Где подпись: справа, слева, сверху или снизу */
  labelPosition?: SkLabelPosition
  /** PassThrough — секции { root?, wrapper?, cell?, label? } */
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
  label: undefined,
  labelPosition: 'right',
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

/**
 * Символы ячеек — источник правды компонента: пустая ячейка хранится как '',
 * поэтому правка середины кода не сдвигает хвост. В строке v-model дырок
 * нет — строку собирает join, пропуски схлопываются.
 */
const tokens = ref<string[]>([])

/** Внешнее значение → символы ячеек; своё эхо (строка совпала с join) не перестраивает ячейки */
const syncTokens = () => {
  const clean = sanitize(props.modelValue)
  if (clean !== tokens.value.join('') || tokens.value.length !== props.length) {
    tokens.value = Array.from({ length: props.length }, (_, index) => clean[index] ?? '')
  }
}

syncTokens()

/** Внешнее значение с недопустимыми символами или длиннее length — тихо исправить */
watch(
  () => [props.modelValue, props.length] as const,
  () => {
    syncTokens()
    const clean = sanitize(props.modelValue)
    if (clean !== props.modelValue) emit('update:modelValue', clean)
  },
)

/** Сборка пресета + pt */
const resolved = computed(() =>
  resolveOtpInputPt(
    { error: props.error, disabled: props.disabled, labelPosition: props.labelPosition },
    props.pt,
  ),
)

/** id подписи — имя группы для скринридеров */
const labelId = useId()

/** Есть ли подпись (проп или слот) */
const slots = useSlots()
const hasLabel = computed(() => !!props.label || !!slots.default)

/** Локаль: aria-метка ячейки кода */
const { dict } = useSkLocale()

/** Фокус на ячейку index с прижимом к границам */
const focusCell = (index: number) => {
  const bounded = Math.max(0, Math.min(props.length - 1, index))
  cellRefs.value[bounded]?.focus()
}

/** Запись кода и события: update всегда, complete — когда заполнены все ячейки */
const commit = () => {
  const joined = tokens.value.join('')
  emit('update:modelValue', joined)
  if (joined.length === props.length) emit('complete', joined)
}

/** Порция символов (вставка, автоподстановка SMS) от места вставки */
const applyChars = (index: number, chars: string[]) => {
  if (!chars.length) return
  const applied = chars.slice(0, props.length - index)
  applied.forEach((char, offset) => {
    tokens.value[index + offset] = char
  })
  commit()
  focusCell(index + applied.length)
}

const onInput = (index: number, event: Event) => {
  if (props.disabled || props.readonly) return
  const target = event.target as HTMLInputElement
  const chars = Array.from(target.value).filter(isValidChar)
  // Недопустимый символ не проходит: вернуть ячейку к её символу
  if (!chars.length) {
    target.value = tokens.value[index] ?? ''
    return
  }
  // Несколько символов за раз — это вставка или автоподстановка: раскладывать
  if (chars.length > 1) {
    applyChars(index, chars)
    return
  }
  // Один символ — замена по месту: фокус выделил старый символ, новый падает в ячейку
  const char = chars[0] ?? ''
  tokens.value[index] = char
  commit()
  target.value = char
  if (index < props.length - 1) focusCell(index + 1)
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
    if (tokens.value[index]) {
      // Стирание по месту: хвост не съезжает, ячейку можно тут же заполнить заново
      tokens.value[index] = ''
      commit()
    } else if (index > 0) {
      focusCell(index - 1)
    }
    return
  }
  if (event.key === 'Delete') {
    if (tokens.value[index]) {
      tokens.value[index] = ''
      commit()
    }
  }
}

const onPaste = (index: number, event: ClipboardEvent) => {
  if (props.disabled || props.readonly) return
  event.preventDefault()
  const text = event.clipboardData?.getData('text') ?? ''
  applyChars(index, Array.from(text).filter(isValidChar))
}

/** Фокус выделяет символ ячейки: ввод заменяет его без ручного выделения */
const onFocus = (event: FocusEvent) => {
  ;(event.target as HTMLInputElement).select()
}

/** Фокус покинул группу: relatedTarget внутри root — переход между ячейками */
const onBlur = (event: FocusEvent) => {
  const root = event.currentTarget as HTMLElement
  if (root.contains(event.relatedTarget as Node | null)) return
  emit('blur', event)
}

/** Фокус на первую пустую ячейку (на последнюю, если код полон) */
const focus = () => {
  const empty = tokens.value.findIndex((char) => char === '')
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
    :role="hasLabel ? 'group' : undefined"
    :aria-labelledby="hasLabel ? labelId : undefined"
    @focusout="onBlur"
  >
    <span :class="resolved.wrapper.class" :style="resolved.wrapper.style">
      <input
        v-for="i in length"
        :key="i"
        :ref="(el) => setCellRef(el, i - 1)"
        :value="tokens[i - 1]"
        :type="mask ? 'password' : 'text'"
        :inputmode="integerOnly ? 'numeric' : 'text'"
        maxlength="1"
        :disabled="disabled"
        :readonly="readonly"
        :autocomplete="i === 1 ? 'one-time-code' : 'off'"
        :aria-label="dict.otpInput.cellAria(i, length)"
        :aria-invalid="error ? 'true' : undefined"
        :class="resolved.cell.class"
        :style="resolved.cell.style"
        @focus="onFocus"
        @input="onInput(i - 1, $event)"
        @keydown="onKeyDown(i - 1, $event)"
        @paste="onPaste(i - 1, $event as ClipboardEvent)"
      />
    </span>

    <span
      v-if="hasLabel"
      :id="labelId"
      :class="resolved.label.class"
      :style="resolved.label.style"
      @click="focus()"
    >
      <slot>{{ label }}</slot>
    </span>
  </div>
</template>
