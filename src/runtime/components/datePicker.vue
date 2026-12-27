<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, useId, useSlots, watch } from 'vue'
import type { SkDatePickerPt, SkLabelPosition } from '../utils/passThrough'
import { useSkSkin } from '../composables/useSkSkin'
import { resolveDatePickerDay, resolveDatePickerPt } from '../utils/passThrough'
import { useSkLocale } from '../composables/useSkLocale'
import { createSkDateMask } from '../utils/skDateMask'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'
const skin = computed(() => useSkSkin().datePicker)

/**
 * SkDatePicker — выпадающий календарь для выбора одной даты.
 * v-model — строка YYYY-MM-DD или null, в поле дата показывается в формате
 * локали (ru — DD.MM.YYYY, en — MM/DD/YYYY). Печать с клавиатуры идёт по
 * маске из 8 цифр с разделителями локали: невозможные цифры не вводятся
 * (день 01–31, месяц 01–12, год не с нуля), нереальная дата (31.02) при
 * потере фокуса откатывается, каретка свободная (клик, стрелки, Backspace,
 * Delete), вставка из буфера понимает локальный формат («ДД.ММ.ГГГГ»,
 * «MM/DD/YYYY») и ISO «ГГГГ-ММ-ДД».
 * Панель телепортируется в body и позиционируется fixed по координатам
 * поля: не клипается overflow-контейнерами, при нехватке места снизу
 * открывается вверх, держится у поля на scroll/resize. Сетка всегда
 * из 6 строк, поэтому высота панели не прыгает при перелистывании.
 * В шапке панели — листание месяца и года; при открытии показан месяц
 * выбранной даты или текущий. Подпись — проп label или слот: без подписи
 * и при подписи сверху/снизу поле тянется на всю ширину, при боковой
 * сжимается до естественной, stretch возвращает полную ширину.
 * Названия месяцев и дней, первый день недели,
 * маска и aria-метки берутся из словаря локали (useSkLocale).
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Дата в формате YYYY-MM-DD или null */
  modelValue?: string | null
  /** Текст, когда дата не выбрана */
  placeholder?: string
  /** Отключено: приглушено и не отвечает */
  disabled?: boolean
  /** Подпись строкой; слот перекрывает её */
  label?: string
  /** Где подпись: справа, слева, сверху или снизу */
  labelPosition?: SkLabelPosition
  /** Поле и строка растягиваются на всю ширину обрамляющего блока */
  stretch?: boolean
  /** Секции { class, style } поверх шкурки; секция дополняет строку по умолчанию, конфликты классов разрешает tailwind-merge */
  pt?: SkDatePickerPt
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: null,
  placeholder: undefined,
  disabled: false,
  label: undefined,
  labelPosition: 'right',
  stretch: false,
  pt: undefined,
})

const emit = defineEmits<{
  /** Новая дата в формате YYYY-MM-DD */
  (e: 'update:modelValue', value: string): void
}>()

/* ── Локаль: словарь текстов и конвенции календаря ── */

const { dict } = useSkLocale()

/** Операции маски даты (формат печати, слоты, разбор) — пересобираются при смене локали */
const mask = computed(() => createSkDateMask(dict.value.datePicker.mask))

/* ── Даты на нативном Date: разбор и сборка YYYY-MM-DD ── */

const pad2 = (n: number) => String(n).padStart(2, '0')

/** Строка YYYY-MM-DD из компонентов даты (month — 0-11) */
const toIso = (year: number, month: number, day: number) => `${year}-${pad2(month + 1)}-${pad2(day)}`

/** Дата в строку YYYY-MM-DD */
const formatIso = (d: Date) => toIso(d.getFullYear(), d.getMonth(), d.getDate())

/** Разбор YYYY-MM-DD на компоненты; кривая строка — null */
const parseIso = (value: string): { year: number; month: number; day: number } | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return m ? { year: Number(m[1]), month: Number(m[2]) - 1, day: Number(m[3]) } : null
}

/* ── Состояние ── */

/** Открыта ли панель календаря */
const isOpen = ref(false)

/** Отображаемый месяц (дата внутри — всегда первое число) */
const currentMonth = ref(new Date())

/** Корень (для клика вне) и рамка поля (для позиции панели) */
const rootRef = ref<HTMLElement | null>(null)
const fieldRef = ref<HTMLElement | null>(null)
/** Телепортированная панель */
const panelRef = ref<HTMLElement | null>(null)
/** Само поле ввода (возврат фокуса после выбора даты) */
const inputRef = ref<HTMLInputElement | null>(null)

/** Fixed-позиция панели: считается от поля при открытии */
const panelStyle = ref<Record<string, string>>({ top: '-9999px', left: '-9999px' })

/* ── Маска даты локали («ДД.ММ.ГГГГ» / «MM/DD/YYYY») ── */

/** Черновик печати: 0-8 цифр без разделителей (ДДММГГГГ); null — поле показывает modelValue */
const draftDigits = ref<string | null>(null)

/** Формат из цифр печати: разделители локали после второй и четвёртой цифры */
const formatMask = (digits: string): string => mask.value.format(digits)

/**
 * Ограничения слотов маски: десятки дней 0-3 (при «3…» единицы 0-1, «00»
 * нельзя), десятки месяцев 0-1 (при «1…» единицы 0-2, «00» нельзя), первая
 * цифра года не ноль; порядок частей — по маске локали. Реальность даты
 * (31.02) проверяется отдельно при фиксации.
 */
const isValidDigitString = (digits: string): boolean => mask.value.isValid(digits)

/** 8 цифр → дата YYYY-MM-DD или null, если такой даты не существует (31.02 и т.п.) */
const digitsToDate = (digits: string): string | null => mask.value.digitsToIso(digits)

/** Фиксирует 8 цифр: превращает в дату и эмитит, если дата реальна и изменилась */
const commitDigits = (digits: string) => {
  const date = digitsToDate(digits)
  if (date && date !== props.modelValue) emit('update:modelValue', date)
}

/** Сколько цифр маски стоит левее позиции в отображаемой строке */
const digitsBefore = (display: string, pos: number): number => mask.value.digitsBefore(display, pos)

/** Позиция каретки в отображаемой строке, когда слева от неё стоит count цифр */
const caretPosFor = (display: string, count: number): number => mask.value.caretPos(display, count)

/**
 * Применяет правку цифр: заменяет диапазон [from, to) на replacement (пустая
 * строка — удаление), обновляет черновик и поле. Правка целиком проверяется
 * по ограничениям слотов — невозможная просто не применяется. На восьми
 * цифрах реальная дата сразу фиксируется.
 */
const applyDigitEdit = (base: string, from: number, to: number, replacement: string, el: HTMLInputElement) => {
  const candidate = (base.slice(0, from) + replacement + base.slice(to)).slice(0, 8)
  if (!isValidDigitString(candidate)) return false
  draftDigits.value = candidate
  el.value = formatMask(candidate)
  if (candidate.length === 8) commitDigits(candidate)
  return true
}

/** Цифры, с которыми идёт работа: черновик печати, а без него — modelValue */
const currentDigits = (): string => {
  if (draftDigits.value !== null) return draftDigits.value
  const parsed = props.modelValue ? parseIso(props.modelValue) : null
  return parsed ? `${pad2(parsed.day)}${pad2(parsed.month + 1)}${String(parsed.year)}` : ''
}

/** Значение в поле: черновик печати, а без него — дата в формате локали */
const inputValue = computed(() => {
  if (draftDigits.value !== null) return formatMask(draftDigits.value)
  return mask.value.isoToDisplay(props.modelValue)
})

/**
 * Вставленный текст → цифры маски: ISO «ГГГГ-ММ-ДД» (год в начале)
 * распознаётся как дата и раскладывается по частям локальной маски,
 * остальное берётся по цифрам («ДД.ММ.ГГГГ», «MM/DD/YYYY»).
 */
const parseDateText = (text: string): string => mask.value.parsePasted(text)

/* ── Календарь ── */

/** Заголовок панели: название месяца и год */
const monthLabel = computed(() => `${dict.value.datePicker.months[currentMonth.value.getMonth()]} ${currentMonth.value.getFullYear()}`)

/** Строка YYYY-MM-DD для «сегодня» — берётся на каждый вызов, чтобы подсветка не зависала на прошедшую полночь */
const todayIso = () => formatIso(new Date())

/**
 * Дни сетки: 42 клетки (6 недель) от первого дня недели перед первым числом;
 * первый день недели — из словаря локали (ru — понедельник, en — воскресенье).
 * Дни соседних месяцев помечены muted — сетка всегда одной высоты.
 */
const calendarDays = computed(() => {
  const year = currentMonth.value.getFullYear()
  const month = currentMonth.value.getMonth()
  const offset = (new Date(year, month, 1).getDay() - dict.value.datePicker.firstDayOfWeek + 7) % 7
  const days: { date: string; day: number; muted: boolean }[] = []
  for (let i = 0; i < 42; i++) {
    const cursor = new Date(year, month, 1 - offset + i)
    days.push({ date: formatIso(cursor), day: cursor.getDate(), muted: cursor.getMonth() !== month })
  }
  return days
})

/** Классы клетки дня: выбранная сильнее «сегодня», оба сильнее соседнего месяца */
const dayResolved = (day: { date: string; muted: boolean }) =>
  resolveDatePickerDay(
    { selected: day.date === props.modelValue, today: day.date === todayIso(), muted: day.muted },
    props.pt,
  )

/* ── Позиция панели ── */

/** Ставит панель под поле; при нехватке места снизу — над ним */
const updatePosition = () => {
  const field = fieldRef.value
  if (!field) return
  const rect = field.getBoundingClientRect()
  const height = panelRef.value?.offsetHeight ?? 300
  const spaceBelow = window.innerHeight - rect.bottom
  const openUp = spaceBelow < height + 8 && rect.top > height + 8
  panelStyle.value = {
    top: `${openUp ? rect.top - height - 4 : rect.bottom + 4}px`,
    left: `${rect.left}px`,
  }
}

/** Держит панель у поля на scroll/resize, пока она открыта */
const handleReposition = () => {
  if (isOpen.value) updatePosition()
}

/* ── Открытие и навигация ── */

/** Открывает календарь, показывая месяц выбранной даты или текущий */
const openCalendar = () => {
  if (props.disabled || isOpen.value) return
  const parsed = props.modelValue ? parseIso(props.modelValue) : null
  currentMonth.value = parsed ? new Date(parsed.year, parsed.month, 1) : new Date()
  isOpen.value = true
  nextTick(updatePosition)
}

/** Листает календарь на указанное число месяцев */
const shiftMonth = (delta: number) => {
  const year = currentMonth.value.getFullYear()
  const month = currentMonth.value.getMonth()
  currentMonth.value = new Date(year, month + delta, 1)
}

/** Листает календарь на указанное число лет */
const shiftYear = (delta: number) => shiftMonth(delta * 12)

/** Выбирает дату, закрывает календарь и возвращает фокус в поле */
const selectDate = (date: string) => {
  emit('update:modelValue', date)
  close(true)
}

/** Закрывает панель; фокус по желанию возвращается в поле */
const close = (refocus = false) => {
  if (!isOpen.value) return
  isOpen.value = false
  if (refocus) inputRef.value?.focus()
}

/* ── Клавиатура и ввод поля ── */

/**
 * Страховка на нестандартные способы ввода (drag-and-drop, автозаполнение):
 * пересобирает маску из цифр поля.
 */
const onInput = (event: Event) => {
  const el = event.target as HTMLInputElement
  const digits = el.value.replace(/\D/g, '').slice(0, 8)
  if (!isValidDigitString(digits)) {
    el.value = formatMask(draftDigits.value ?? '')
    return
  }
  draftDigits.value = digits
  el.value = formatMask(digits)
  el.setSelectionRange(el.value.length, el.value.length)
  if (digits.length === 8) commitDigits(digits)
}

/**
 * Вставка из буфера: цифры вставляются по позиции каретки; текст с годом
 * в начале распознаётся как ISO-дата.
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
  const insertion = parseDateText(text)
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
 * заменяет диапазон), Backspace/Delete удаляют по цифре, пропуская точки.
 * Enter — фиксация черновика и закрытие панели (preventDefault, чтобы не
 * сабмитить форму вокруг), Escape — откат черновика и закрытие панели,
 * не трогая открытый диалог выше.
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
      if (from >= digits.length && digits.length >= 8) {
        // Каретка в конце полной маски — цифра замещает последнюю
        from = 7
        to = 8
      } else if (from >= digits.length) {
        to = from
      } else {
        to = from + 1
      }
    }
    if (applyDigitEdit(digits, from, to, event.key, el) && draftDigits.value !== null) {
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
    close()
    return
  }

  if (event.key === 'Escape') {
    if (isOpen.value) {
      event.stopPropagation()
      close()
    }
    draftDigits.value = null
    return
  }

  // Буквы, знаки и пробел в маску не попадают; стрелки/Home/End/Tab проходят штатно
  if (event.key.length === 1) event.preventDefault()
}

/** Потеря фокуса: черновик отбрасывается — неполный или нереальный ввод не фиксируется */
const onFieldBlur = () => {
  draftDigits.value = null
}

/* ── Внешнее поведение ── */

/** Клик вне поля и панели закрывает календарь */
const handleClickOutside = (event: MouseEvent) => {
  const target = event.target as Node
  if (rootRef.value?.contains(target)) return
  if (panelRef.value?.contains(target)) return
  close()
}

/** Фокус ушёл в элемент вне поля и панели — календарь закрывается. Клик по дню фокус не двигает (relatedTarget пуст) — панель остаётся открытой */
const handleFieldFocusOut = (event: FocusEvent) => {
  const next = event.relatedTarget as Node | null
  if (!next) return
  if (rootRef.value?.contains(next)) return
  if (panelRef.value?.contains(next)) return
  close()
}

/* ── Клавиатура сетки дней ── */

/** Клетка-якорь для Tab-входа: выбранная дата, иначе сегодня, иначе первое видимое число */
const anchorIndex = computed(() => {
  const iso = props.modelValue ?? formatIso(new Date())
  const exact = calendarDays.value.findIndex((d) => d.date === iso)
  return exact !== -1 ? exact : calendarDays.value.findIndex((d) => !d.muted)
})

/** Куда встал фокус стрелками; -1 — фокус вне сетки, якорь держит tabindex */
const focusedDayIndex = ref(-1)
watch(currentMonth, () => {
  focusedDayIndex.value = -1
})

/** Roving tabindex: tabindex="0" у якоря или у клетки под фокусом */
const dayTabIndex = (index: number) =>
  (focusedDayIndex.value === -1 ? index === anchorIndex.value : index === focusedDayIndex.value) ? 0 : -1

/** Стрелки ходят по 42 клеткам (вверх/вниз — на ряд), Home/End — края недели; выбор — нативный Enter/Space кнопки */
const onGridKeydown = (event: KeyboardEvent) => {
  const buttons = (event.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('button')
  const current = Array.prototype.indexOf.call(buttons, document.activeElement)
  if (current === -1) return
  let next = -1
  if (event.key === 'ArrowLeft') next = current - 1
  else if (event.key === 'ArrowRight') next = current + 1
  else if (event.key === 'ArrowUp') next = current - 7
  else if (event.key === 'ArrowDown') next = current + 7
  else if (event.key === 'Home') next = current - (current % 7)
  else if (event.key === 'End') next = current - (current % 7) + 6
  if (next < 0 || next >= buttons.length) return
  event.preventDefault()
  buttons[next]!.focus()
}

/** При внешнем изменении даты черновик сбрасывается, открытая панель показывает месяц новой даты */
watch(() => props.modelValue, (value) => {
  draftDigits.value = null
  if (!isOpen.value || !value) return
  const parsed = parseIso(value)
  if (parsed) currentMonth.value = new Date(parsed.year, parsed.month, 1)
})

onMounted(() => {
  document.addEventListener('click', handleClickOutside)
  window.addEventListener('resize', handleReposition)
  document.addEventListener('scroll', handleReposition, true)
})

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)
  window.removeEventListener('resize', handleReposition)
  document.removeEventListener('scroll', handleReposition, true)
})

/** Сборка пресета + pt */
const resolved = computed(() =>
  resolveDatePickerPt(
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

/** Клик по подписи ставит фокус в поле (клик по полю открывает календарь) */
const focusInput = () => {
  inputRef.value?.focus()
}
</script>

<template>
  <span ref="rootRef" :class="resolved.root.class" :style="resolved.root.style" @focusout="handleFieldFocusOut">
    <span :class="resolved.wrapper.class" :style="resolved.wrapper.style">
      <span ref="fieldRef" :class="resolved.field.class" :style="resolved.field.style">
        <input
          v-bind="$attrs"
          ref="inputRef"
          type="text"
          inputmode="numeric"
          :value="inputValue"
          :placeholder="placeholder || dict.datePicker.placeholder"
          :disabled="disabled"
          :aria-labelledby="$slots.default || label ? labelId : undefined"
          :class="resolved.input.class"
          :style="resolved.input.style"
          @click="openCalendar"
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
        :enter-active-class="skin.transition.enterActive"
        :enter-from-class="skin.transition.enterFrom"
        :enter-to-class="skin.transition.enterTo"
        :leave-active-class="skin.transition.leaveActive"
        :leave-from-class="skin.transition.leaveFrom"
        :leave-to-class="skin.transition.leaveTo"
      >
        <div
          v-if="isOpen"
          ref="panelRef"
          :class="resolved.panel.class"
          :style="[{ ...panelStyle }, resolved.panel.style]"
        >
          <div :class="skin.nav">
            <button
              type="button"
              :aria-label="dict.datePicker.prevYear"
              :class="resolved.navButton.class"
              :style="resolved.navButton.style"
              @click="shiftYear(-1)"
            >
              <SkIcon name="chevronsLeft" />
            </button>
            <button
              type="button"
              :aria-label="dict.datePicker.prevMonth"
              :class="resolved.navButton.class"
              :style="resolved.navButton.style"
              @click="shiftMonth(-1)"
            >
              <SkIcon name="chevronLeft" />
            </button>
            <div :class="resolved.monthLabel.class" :style="resolved.monthLabel.style">{{ monthLabel }}</div>
            <button
              type="button"
              :aria-label="dict.datePicker.nextMonth"
              :class="resolved.navButton.class"
              :style="resolved.navButton.style"
              @click="shiftMonth(1)"
            >
              <SkIcon name="chevronRight" />
            </button>
            <button
              type="button"
              :aria-label="dict.datePicker.nextYear"
              :class="resolved.navButton.class"
              :style="resolved.navButton.style"
              @click="shiftYear(1)"
            >
              <SkIcon name="chevronsRight" />
            </button>
          </div>

          <div :class="skin.grid">
            <div v-for="name in dict.datePicker.weekdays" :key="name" :class="resolved.weekDay.class" :style="resolved.weekDay.style">
              {{ name }}
            </div>
          </div>

          <div :class="skin.grid" @keydown="onGridKeydown">
            <button
              v-for="(day, i) in calendarDays"
              :key="day.date"
              type="button"
              :tabindex="dayTabIndex(i)"
              :class="dayResolved(day).class"
              :style="dayResolved(day).style"
              @click="selectDate(day.date)"
              @focus="focusedDayIndex = i"
            >
              {{ day.day }}
            </button>
          </div>
        </div>
      </Transition>
    </Teleport>
  </span>
</template>
