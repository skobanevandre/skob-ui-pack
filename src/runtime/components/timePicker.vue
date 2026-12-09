<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, useId, useSlots, watch } from 'vue'
import type { SkTimePickerPt, SkLabelPosition } from '../utils/passThrough'
import { resolveTimePickerPt, resolveTimePickerRow, timePickerPreset } from '../utils/passThrough'
import { useSkLocale } from '../composables/useSkLocale'

/**
 * SkTimePicker — выбор времени: печать с клавиатуры или два колеса
 * (часы и минуты). v-model — строка «HH:MM» (как у нативного
 * input[type=time]), секунды внутрь не передаются.
 * Поле держит маску «HH:MM»: вводятся только цифры (ровно 4, час с ведущим
 * нулём), двоеточие вставляется само, невозможные цифры не вводятся вовсе
 * (час 00–23, минуты 00–59). Недобор цифр при blur/Enter дополняется нулями
 * справа («143» → «14:30»). Вставка из буфера понимает строки с двоеточием,
 * включая короткий час («2:20» → «02:20»). Клик по полю открывает панель
 * колёс; каретка свободная — печатная цифра заменяет цифру под кареткой,
 * Backspace/Delete удаляют по цифре, пропуская двоеточие; печать и колёса
 * синхронны через v-model.
 * Панель телепортируется в body и позиционируется fixed по координатам
 * поля: не клипается overflow-контейнерами, при нехватке места снизу
 * открывается вверх, держится у поля на scroll/resize. Шаг минут задаёт
 * проп step (по умолчанию 15); напечатанное значение может быть вне сетки
 * шага — колёса покажут ближайший слот, значение сохранится как есть.
 * Подпись — проп label или слот: без подписи и при подписи сверху/снизу
 * поле тянется на всю ширину, при боковой сжимается до естественной,
 * stretch возвращает полную ширину.
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Текущее время в формате «HH:MM» или null */
  modelValue?: string | null
  /** Шаг минут для колеса минут (1..60) */
  step?: number
  /** Текст, когда время не выбрано */
  placeholder?: string
  /** Отключено: приглушено и не отвечает */
  disabled?: boolean
  /** Подпись строкой; слот перекрывает её */
  label?: string
  /** Где подпись: справа, слева, сверху или снизу */
  labelPosition?: SkLabelPosition
  /** Поле и строка растягиваются на всю ширину обрамляющего блока */
  stretch?: boolean
  /** Секции { class, style } поверх пресета; конфликты решает tailwind-merge */
  pt?: SkTimePickerPt
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: null,
  step: 15,
  placeholder: undefined,
  disabled: false,
  label: undefined,
  labelPosition: 'right',
  stretch: false,
  pt: undefined,
})

const emit = defineEmits<{
  /** Новое время в формате «HH:MM» */
  (e: 'update:modelValue', value: string): void
}>()

/** Локаль: подсказка поля, когда время не выбрано */
const { dict } = useSkLocale()

/** Высота одной строки колеса (px); совпадает с h-9 в пресете row */
const ITEM_HEIGHT = 36
/** Число видимых строк в колесе (нечётное, чтобы центр был выделен) */
const VISIBLE_ROWS = 5
/** Высота области прокрутки колеса */
const WHEEL_HEIGHT = ITEM_HEIGHT * VISIBLE_ROWS

/* ── Состояние ── */

/** Открыта ли панель колёс */
const open = ref(false)

/** Корень (для клика вне), рамка поля (для позиции панели) и сама панель */
const rootRef = ref<HTMLElement | null>(null)
const fieldRef = ref<HTMLElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const hoursRef = ref<HTMLElement | null>(null)
const minutesRef = ref<HTMLElement | null>(null)
/** Само поле ввода */
const inputRef = ref<HTMLInputElement | null>(null)

/** Fixed-позиция панели (координаты считаются от поля) */
const panelStyle = ref<Record<string, string>>({ top: '-9999px', left: '-9999px' })

/* ── Позиция панели ── */

/** Ставит панель под поле; при нехватке места снизу — над ним */
const updatePosition = () => {
  const field = fieldRef.value
  if (!field) return
  const rect = field.getBoundingClientRect()
  const height = panelRef.value?.offsetHeight ?? WHEEL_HEIGHT + 16
  const spaceBelow = window.innerHeight - rect.bottom
  const openUp = spaceBelow < height + 8 && rect.top > height + 8
  panelStyle.value = {
    top: `${openUp ? rect.top - height - 4 : rect.bottom + 4}px`,
    left: `${rect.left}px`,
  }
}

/** Держит панель у поля на scroll/resize, пока она открыта */
const handleReposition = () => {
  if (open.value) updatePosition()
}

/* ── Колёса ── */

/** Нормализованный шаг минут в диапазоне 1..59 (защита от некорректных пропсов) */
const stepMinutes = computed(() => Math.min(59, Math.max(1, Math.floor(props.step))))

/** Список значений часов: 00..23 */
const hours = computed(() => Array.from({ length: 24 }, (_, i) => i))

/** Список значений минут по шагу: 0, step, 2·step, … < 60 */
const minutes = computed(() => {
  const result: number[] = []
  for (let m = 0; m < 60; m += stepMinutes.value) result.push(m)
  return result
})

/** Разбирает «HH:MM» в { hours, minutes }; без значения — null */
const parseValue = (value: string | null | undefined): { hours: number; minutes: number } | null => {
  if (!value) return null
  const [h = NaN, m = NaN] = value.split(':').map(Number)
  if (Number.isNaN(h) || Number.isNaN(m)) return null
  return { hours: Math.min(23, Math.max(0, h)), minutes: Math.min(59, Math.max(0, m)) }
}

/** Округляет минуты до ближайшего слота колеса (по сетке шага) */
const snapMinutes = (mins: number): number => {
  const idx = Math.round(mins / stepMinutes.value)
  const snapped = idx * stepMinutes.value
  if (snapped >= 60) return minutes.value[minutes.value.length - 1] ?? 0
  return minutes.value[Math.min(minutes.value.length - 1, Math.round(snapped / stepMinutes.value))] ?? 0
}

/** Текущий индекс часа (центр колеса часов) */
const hourIndex = ref(0)
/** Текущий индекс минуты (центр колеса минут) */
const minuteIndex = ref(0)

/** Пересчитывает индексы колёс из modelValue; при некратном шаге минуты округляются к ближайшему слоту */
const syncIndexesFromModel = () => {
  const parsed = parseValue(props.modelValue)
  hourIndex.value = parsed ? parsed.hours : 0
  minuteIndex.value = parsed ? minutes.value.indexOf(snapMinutes(parsed.minutes)) : 0
  if (minuteIndex.value < 0) minuteIndex.value = 0
}

/** Текущее выбранное время «HH:MM» (из центров колёс) */
const currentValue = computed(() =>
  `${String(hours.value[hourIndex.value] ?? 0).padStart(2, '0')}:${String(minutes.value[minuteIndex.value] ?? 0).padStart(2, '0')}`,
)

/** Эмитит текущее значение времени, если оно изменилось относительно modelValue */
const emitValue = () => {
  const value = currentValue.value
  if (value !== props.modelValue) emit('update:modelValue', value)
}

/* ── Маска «HH:MM» ── */

/** Черновик печати: 0-4 цифры без двоеточия; null — поле показывает modelValue */
const draftDigits = ref<string | null>(null)

/** Значение в поле: черновик печати, а без него — modelValue */
const inputValue = computed(() =>
  draftDigits.value !== null ? formatMask(draftDigits.value) : (props.modelValue || ''),
)

/** Дополнение числа до двух цифр нулём */
const pad = (n: number) => String(n).padStart(2, '0')

/** Форматирует 0-4 цифры в маску: двоеточие после второй цифры */
const formatMask = (digits: string): string =>
  digits.length <= 2 ? digits : `${digits.slice(0, 2)}:${digits.slice(2)}`

/**
 * Проверяет цифры по ограничениям слотов маски: десятки часов 0-2, при часе
 * «2…» единицы 0-3, десятки минут 0-5. Невозможное время ввести нельзя —
 * правка просто не применяется.
 */
const isValidDigitString = (digits: string): boolean => {
  for (let i = 0; i < digits.length; i++) {
    const ch = digits[i] ?? ''
    if (i === 0 && ch > '2') return false
    if (i === 1 && digits[0] === '2' && ch > '3') return false
    if (i === 2 && ch > '5') return false
  }
  return true
}

/** Вставленную строку с двоеточием → 4 цифры маски; короткий час дополняется нулём: «2:20» → «0220» */
const parseColoned = (text: string): string => {
  const [h, m] = text.split(':')
  const hNum = Math.min(23, Math.max(0, Number(h) || 0))
  const mNum = Math.min(59, Math.max(0, Number(m) || 0))
  return `${pad(hNum)}${pad(mNum)}`
}

/** Фиксирует цифры: дополняет нулями справа до четырёх и эмитит «HH:MM», если значение изменилось */
const commitDigits = (digits: string) => {
  const filled = (digits + '0000').slice(0, 4)
  const value = `${filled.slice(0, 2)}:${filled.slice(2)}`
  if (value !== props.modelValue) emit('update:modelValue', value)
}

/** Сколько цифр маски стоит левее позиции в отображаемой строке */
const digitsBefore = (display: string, pos: number): number =>
  display.slice(0, Math.max(0, pos)).replace(/:/g, '').length

/** Позиция каретки в отображаемой строке, когда слева от неё стоит count цифр */
const caretPosFor = (display: string, count: number): number =>
  Math.min(count <= 2 ? count : count + 1, display.length)

/**
 * Применяет правку цифр: заменяет диапазон [from, to) на replacement (пустая
 * строка — удаление), обновляет черновик и поле. Правка целиком проверяется
 * по ограничениям слотов — невозможная просто не применяется. На четырёх
 * цифрах время сразу фиксируется.
 */
const applyDigitEdit = (base: string, from: number, to: number, replacement: string, el: HTMLInputElement) => {
  const candidate = (base.slice(0, from) + replacement + base.slice(to)).slice(0, 4)
  if (!isValidDigitString(candidate)) return
  draftDigits.value = candidate
  el.value = formatMask(candidate)
  if (candidate.length === 4) commitDigits(candidate)
}

/** Цифры, с которыми идёт работа: черновик печати, а без него — modelValue */
const currentDigits = () => draftDigits.value ?? (props.modelValue || '').replace(/\D/g, '')

/**
 * Страховка на нестандартные способы ввода (drag-and-drop, автозаполнение):
 * пересобирает маску из цифр поля.
 */
const onInput = (event: Event) => {
  const el = event.target as HTMLInputElement
  const digits = el.value.replace(/\D/g, '').slice(0, 4)
  if (!isValidDigitString(digits)) {
    el.value = formatMask(draftDigits.value ?? '')
    return
  }
  draftDigits.value = digits
  el.value = formatMask(digits)
  el.setSelectionRange(el.value.length, el.value.length)
  if (digits.length === 4) commitDigits(digits)
}

/**
 * Вставка из буфера: цифры вставляются по позиции каретки; строки с
 * двоеточием трактуются как время, короткий час дополняется нулём.
 */
const onPaste = (event: ClipboardEvent) => {
  const el = event.target as HTMLInputElement
  const text = event.clipboardData?.getData('text') ?? ''
  if (!text) return
  event.preventDefault()
  const digits = currentDigits()
  const display = formatMask(digits)
  const from = digitsBefore(display, el.selectionStart ?? 0)
  const to = digitsBefore(display, el.selectionEnd ?? 0)
  const insertion = text.includes(':') ? parseColoned(text) : text.replace(/\D/g, '').slice(0, 4)
  const before = draftDigits.value
  applyDigitEdit(digits, from, to, insertion, el)
  if (draftDigits.value !== before && draftDigits.value !== null) {
    const newDisplay = formatMask(draftDigits.value)
    const caret = caretPosFor(newDisplay, Math.min(from + insertion.length, draftDigits.value.length))
    el.setSelectionRange(caret, caret)
  }
}

/**
 * Клавиатура поля: печатная цифра заменяет цифру под кареткой (в неполной
 * маске — дописывается, в конце полной — замещает последнюю, на выделении —
 * заменяет диапазон), Backspace/Delete удаляют по цифре, пропуская
 * двоеточие. Enter — фиксация недобора и закрытие панели (preventDefault,
 * чтобы не сабмитить форму вокруг), Escape — откат черновика и закрытие
 * панели, не трогая открытый диалог выше. Стрелки и Home/End двигают
 * каретку штатно, остальные знаки игнорируются.
 */
const onFieldKeydown = (event: KeyboardEvent) => {
  const el = event.target as HTMLInputElement
  if (event.ctrlKey || event.metaKey || event.altKey) return
  const digits = currentDigits()
  const display = formatMask(digits)

  if (/^[0-9]$/.test(event.key)) {
    event.preventDefault()
    let from = digitsBefore(display, el.selectionStart ?? display.length)
    let to = digitsBefore(display, el.selectionEnd ?? display.length)
    if (from === to) {
      if (from >= digits.length && digits.length >= 4) {
        // Каретка в конце полной маски — цифра замещает последнюю
        from = 3
        to = 4
      } else if (from >= digits.length) {
        to = from
      } else {
        to = from + 1
      }
    }
    const before = draftDigits.value
    applyDigitEdit(digits, from, to, event.key, el)
    if (draftDigits.value !== before && draftDigits.value !== null) {
      const newDisplay = formatMask(draftDigits.value)
      const caret = caretPosFor(newDisplay, Math.min(from + 1, draftDigits.value.length))
      el.setSelectionRange(caret, caret)
    }
    return
  }

  if (event.key === 'Backspace') {
    event.preventDefault()
    const from = digitsBefore(display, el.selectionStart ?? 0)
    const to = digitsBefore(display, el.selectionEnd ?? 0)
    if (from === to && from === 0) return
    const oldPos = el.selectionStart ?? 0
    applyDigitEdit(digits, from === to ? from - 1 : from, to, '', el)
    const newDisplay = formatMask(draftDigits.value ?? '')
    const caret = Math.min(from === to ? oldPos - 1 : oldPos, newDisplay.length)
    el.setSelectionRange(caret, caret)
    return
  }

  if (event.key === 'Delete') {
    event.preventDefault()
    const from = digitsBefore(display, el.selectionStart ?? 0)
    const to = digitsBefore(display, el.selectionEnd ?? 0)
    if (from === to && from >= digits.length) return
    const oldPos = el.selectionStart ?? 0
    applyDigitEdit(digits, from, from === to ? from + 1 : to, '', el)
    const caret = Math.min(oldPos, formatMask(draftDigits.value ?? '').length)
    el.setSelectionRange(caret, caret)
    return
  }

  if (event.key === 'Enter') {
    event.preventDefault()
    if (draftDigits.value) commitDigits(draftDigits.value)
    open.value = false
    return
  }

  if (event.key === 'Escape') {
    if (open.value) {
      event.stopPropagation()
      open.value = false
    }
    draftDigits.value = null
    return
  }

  // Буквы, знаки и пробел в маску не попадают; стрелки/Home/End/Tab проходят штатно
  if (event.key.length === 1) event.preventDefault()
}

/**
 * Потеря фокуса: недобор цифр дополняется нулями и фиксируется («143» →
 * «14:30»), пустой черновик отбрасывается.
 */
const onFieldBlur = () => {
  if (draftDigits.value) commitDigits(draftDigits.value)
  draftDigits.value = null
}

/* ── Прокрутка колёс ── */

/** Прокручивает колесо к элементу с заданным индексом (snap в центр) */
const scrollToIndex = (el: HTMLElement | null, index: number) => {
  if (!el) return
  el.scrollTop = index * ITEM_HEIGHT
}

/** Флаг программной прокрутки (чтобы не эмитить значение во время scrollToIndex) */
const programmaticScroll = { hours: false, minutes: false }

/** Таймеры плавного доснапа для каждого колеса (срабатывает после остановки инерции) */
const snapTimer: { hours: ReturnType<typeof setTimeout> | null; minutes: ReturnType<typeof setTimeout> | null } = { hours: null, minutes: null }
/** Идентификаторы активных rAF-анимаций доснапа (для отмены при новом запуске) */
const snapRaf = { hours: 0, minutes: 0 }

/** Функция плавности ease-out: быстрый старт, мягкое замедление к концу */
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)

/**
 * Плавно прокручивает колесо к заданному scrollTop через requestAnimationFrame
 * с замедлением — вместо нативного behavior:'smooth', который в разных
 * браузерах рывкообразен.
 */
const animateScrollTo = (el: HTMLElement, target: number, which: 'hours' | 'minutes', duration = 220) => {
  if (snapRaf[which]) cancelAnimationFrame(snapRaf[which])
  const start = el.scrollTop
  const distance = target - start
  const startTime = performance.now()

  const step = (now: number) => {
    const t = Math.min(1, (now - startTime) / duration)
    el.scrollTop = start + distance * easeOutCubic(t)
    if (t < 1) {
      snapRaf[which] = requestAnimationFrame(step)
    } else {
      snapRaf[which] = 0
    }
  }
  snapRaf[which] = requestAnimationFrame(step)
}

/** Планирует плавный доснап колеса к ближайшему слоту после остановки прокрутки */
const scheduleSnap = (el: HTMLElement, which: 'hours' | 'minutes') => {
  if (snapTimer[which]) clearTimeout(snapTimer[which])
  snapTimer[which] = setTimeout(() => {
    const idx = Math.round(el.scrollTop / ITEM_HEIGHT)
    animateScrollTo(el, idx * ITEM_HEIGHT, which)
  }, 180)
}

/** Прокрутка колеса часов: считает центральный индекс, обновляет состояние и планирует доснап */
const onScrollHours = (e: Event) => {
  const el = e.target as HTMLElement
  if (programmaticScroll.hours) {
    programmaticScroll.hours = false
    return
  }
  const idx = Math.round(el.scrollTop / ITEM_HEIGHT)
  if (idx !== hourIndex.value) {
    hourIndex.value = idx
    emitValue()
  }
  scheduleSnap(el, 'hours')
}

/** Прокрутка колеса минут */
const onScrollMinutes = (e: Event) => {
  const el = e.target as HTMLElement
  if (programmaticScroll.minutes) {
    programmaticScroll.minutes = false
    return
  }
  const idx = Math.round(el.scrollTop / ITEM_HEIGHT)
  if (idx !== minuteIndex.value) {
    minuteIndex.value = idx
    emitValue()
  }
  scheduleSnap(el, 'minutes')
}

/**
 * Пошаговая прокрутка колесом мыши: одно деление = ровно один слот.
 * Перехватывает стандартную прокрутку, которая проскакивает через несколько
 * значений и плохо центрирует при малом числе слотов.
 */
const onWheel = (e: WheelEvent, el: HTMLElement | null) => {
  if (!el) return
  e.preventDefault()
  const direction = e.deltaY > 0 ? 1 : -1
  const current = Math.round(el.scrollTop / ITEM_HEIGHT)
  const next = Math.max(0, current + direction)
  el.scrollTo({ top: next * ITEM_HEIGHT, behavior: 'smooth' })
}

const onWheelHours = (e: WheelEvent) => onWheel(e, hoursRef.value)
const onWheelMinutes = (e: WheelEvent) => onWheel(e, minutesRef.value)

/** Быстрый выбор часа кликом по элементу колеса */
const selectHour = (index: number) => {
  programmaticScroll.hours = true
  scrollToIndex(hoursRef.value, index)
  hourIndex.value = index
  emitValue()
}

/** Быстрый выбор минуты кликом по элементу колеса */
const selectMinute = (index: number) => {
  programmaticScroll.minutes = true
  scrollToIndex(minutesRef.value, index)
  minuteIndex.value = index
  emitValue()
}

/* ── Открытие и внешнее поведение ── */

/** Клик по полю: открывает панель колёс; каретку ставит браузер */
const onFieldClick = () => {
  if (props.disabled) return
  open.value = true
}

/** После открытия панели — синхронизирует колёса с modelValue и прокручивает к выбранным слотам */
watch(open, (isOpen) => {
  if (!isOpen) return
  nextTick(() => {
    updatePosition()
    syncIndexesFromModel()
    programmaticScroll.hours = true
    programmaticScroll.minutes = true
    scrollToIndex(hoursRef.value, hourIndex.value)
    scrollToIndex(minutesRef.value, minuteIndex.value)
  })
})

/** При внешнем изменении modelValue (если панель открыта) — подскроллить колёса */
watch(() => props.modelValue, () => {
  draftDigits.value = null
  if (!open.value) return
  syncIndexesFromModel()
  nextTick(() => {
    programmaticScroll.hours = true
    programmaticScroll.minutes = true
    scrollToIndex(hoursRef.value, hourIndex.value)
    scrollToIndex(minutesRef.value, minuteIndex.value)
  })
})

/** При изменении набора минут (шага) — пересчитать индекс минуты */
watch(minutes, () => {
  if (!open.value) return
  syncIndexesFromModel()
  nextTick(() => {
    programmaticScroll.minutes = true
    scrollToIndex(minutesRef.value, minuteIndex.value)
  })
})

/** Клик вне поля и панели закрывает панель (панель — в body, вне rootRef) */
const handleClickOutside = (event: MouseEvent) => {
  const target = event.target as Node
  if (rootRef.value?.contains(target)) return
  if (panelRef.value?.contains(target)) return
  open.value = false
}

onMounted(() => {
  document.addEventListener('click', handleClickOutside)
  window.addEventListener('resize', handleReposition)
  document.addEventListener('scroll', handleReposition, true)
})

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)
  window.removeEventListener('resize', handleReposition)
  document.removeEventListener('scroll', handleReposition, true)
  if (snapTimer.hours) clearTimeout(snapTimer.hours)
  if (snapTimer.minutes) clearTimeout(snapTimer.minutes)
  if (snapRaf.hours) cancelAnimationFrame(snapRaf.hours)
  if (snapRaf.minutes) cancelAnimationFrame(snapRaf.minutes)
})

/** Сборка пресета + pt */
const resolved = computed(() =>
  resolveTimePickerPt(
    {
      disabled: props.disabled,
      labelPosition: props.labelPosition,
      stretch: props.stretch,
      hasLabel: !!props.label || !!slots.default,
    },
    props.pt,
  ),
)

/** id подписи — связь с полем для скринридеров */
const labelId = useId()

/** Есть ли подпись (проп или слот) */
const slots = useSlots()

/** Клик по подписи ставит фокус в поле (клик по полю открывает панель колёс) */
const focusInput = () => {
  inputRef.value?.focus()
}

/** Строка колеса: активная (в центре полосы) или обычная */
const rowResolved = (active: boolean) => resolveTimePickerRow({ active }, props.pt)
</script>

<template>
  <span ref="rootRef" :class="resolved.root.class" :style="resolved.root.style">
    <span :class="resolved.wrapper.class" :style="resolved.wrapper.style">
      <span ref="fieldRef" :class="resolved.field.class" :style="resolved.field.style">
        <input
          v-bind="$attrs"
          ref="inputRef"
          type="text"
          inputmode="numeric"
          :value="inputValue"
          :placeholder="placeholder || dict.timePicker.placeholder"
          :disabled="disabled"
          :aria-labelledby="$slots.default || label ? labelId : undefined"
          :class="resolved.input.class"
          :style="resolved.input.style"
          @click="onFieldClick"
          @input="onInput"
          @paste="onPaste"
          @blur="onFieldBlur"
          @keydown="onFieldKeydown"
        />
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

    <Teleport to="body">
      <Transition
        :enter-active-class="timePickerPreset.transition.enterActive"
        :enter-from-class="timePickerPreset.transition.enterFrom"
        :enter-to-class="timePickerPreset.transition.enterTo"
        :leave-active-class="timePickerPreset.transition.leaveActive"
        :leave-from-class="timePickerPreset.transition.leaveFrom"
        :leave-to-class="timePickerPreset.transition.leaveTo"
      >
        <div
          v-if="open"
          ref="panelRef"
          :class="resolved.panel.class"
          :style="[{ ...panelStyle }, resolved.panel.style]"
        >
          <!-- Колесо часов -->
          <div :class="resolved.wheel.class" :style="[{ height: `${WHEEL_HEIGHT}px` }, resolved.wheel.style]">
            <div
              :class="resolved.band.class"
              :style="[{ top: `${ITEM_HEIGHT * 2}px`, height: `${ITEM_HEIGHT}px` }, resolved.band.style]"
            />
            <div :class="timePickerPreset.fadeTop" />
            <div :class="timePickerPreset.fadeBottom" />
            <div
              ref="hoursRef"
              :class="timePickerPreset.scroll"
              @scroll.passive="onScrollHours"
              @wheel.prevent="onWheelHours"
            >
              <!-- Верхний отступ, чтобы первый элемент встал в центр -->
              <div :style="{ height: `${ITEM_HEIGHT * 2}px` }" />
              <div
                v-for="h in hours"
                :key="h"
                :style="{ height: `${ITEM_HEIGHT}px` }"
                :class="rowResolved(h === hours[hourIndex]).class"
                @click="selectHour(hours.indexOf(h))"
              >
                {{ pad(h) }}
              </div>
              <!-- Нижний отступ -->
              <div :style="{ height: `${ITEM_HEIGHT * 2}px` }" />
            </div>
          </div>

          <!-- Разделитель -->
          <div :class="resolved.separator.class" :style="resolved.separator.style">:</div>

          <!-- Колесо минут -->
          <div :class="resolved.wheel.class" :style="[{ height: `${WHEEL_HEIGHT}px` }, resolved.wheel.style]">
            <div
              :class="resolved.band.class"
              :style="[{ top: `${ITEM_HEIGHT * 2}px`, height: `${ITEM_HEIGHT}px` }, resolved.band.style]"
            />
            <div :class="timePickerPreset.fadeTop" />
            <div :class="timePickerPreset.fadeBottom" />
            <div
              ref="minutesRef"
              :class="timePickerPreset.scroll"
              @scroll.passive="onScrollMinutes"
              @wheel.prevent="onWheelMinutes"
            >
              <div :style="{ height: `${ITEM_HEIGHT * 2}px` }" />
              <div
                v-for="m in minutes"
                :key="m"
                :style="{ height: `${ITEM_HEIGHT}px` }"
                :class="rowResolved(m === minutes[minuteIndex]).class"
                @click="selectMinute(minutes.indexOf(m))"
              >
                {{ pad(m) }}
              </div>
              <div :style="{ height: `${ITEM_HEIGHT * 2}px` }" />
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </span>
</template>

<style scoped>
/* Скрытие полосы прокрутки колеса для чистого «колёсного» вида */
.scrollbar-hide {
  -ms-overflow-style: none;
  scrollbar-width: none;
}
.scrollbar-hide::-webkit-scrollbar {
  display: none;
}
</style>
