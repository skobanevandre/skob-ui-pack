<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { SkWorkCalendarPt } from '../utils/passThrough'
import { useSkSkin } from '../composables/useSkSkin'
import { resolveWorkCalendarDay, resolveWorkCalendarPt } from '../utils/passThrough'
import { useSkLocale } from '../composables/useSkLocale'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'
const skin = computed(() => useSkSkin().workCalendar)

/**
 * SkWorkCalendar — календарь рабочих дней: сетка месяца с точками на днях,
 * когда что-то работает (смены, приём, занятия). Рабочие дни приходят
 * пропом workingDates — набор unix-секунд начала суток. Выбранный день
 * хранится в v-model:selectedDate как Date (локальная полночь выбранного
 * дня). Навигация по месяцам — стрелки в шапке; сетка всегда из 6 строк,
 * поэтому высота не прыгает при перелистывании. Дни соседних месяцев
 * показаны блёкло и не выбираются. Заголовок над календарём — проп title.
 * Названия месяцев и дней, первый день недели и aria-метки навигации берутся
 * из словаря локали (useSkLocale).
 */
interface Props {
  /** Рабочие дни: unix-секунды начала суток — на них отображается точка */
  workingDates?: Set<number>
  /** Выбранная дата (Date) или null */
  selectedDate?: Date | null
  /** Заголовок над календарём */
  title?: string
  /** Секции { class, style } поверх шкурки; секция дополняет строку по умолчанию, конфликты классов разрешает tailwind-merge */
  pt?: SkWorkCalendarPt
}

const props = withDefaults(defineProps<Props>(), {
  workingDates: () => new Set<number>(),
  selectedDate: null,
  title: '',
  pt: undefined,
})

const emit = defineEmits<{
  /** Новый выбранный день — Date (локальная полночь) */
  (e: 'update:selectedDate', value: Date): void
}>()

/* ── Локаль: словарь текстов и конвенции календаря ── */

const { dict } = useSkLocale()

/* ── Даты на нативном Date ── */

const pad2 = (n: number) => String(n).padStart(2, '0')

/** Строка YYYY-MM-DD из компонентов даты (month — 0-11) */
const toIso = (year: number, month: number, day: number) => `${year}-${pad2(month + 1)}-${pad2(day)}`

/** Дата в строку YYYY-MM-DD; кривая дата — null */
const dateToIso = (d: Date | null): string | null => {
  if (!d || Number.isNaN(d.getTime())) return null
  return toIso(d.getFullYear(), d.getMonth(), d.getDate())
}

/* ── Состояние ── */

/** Отображаемый месяц (дата внутри — всегда первое число) */
const currentMonth = ref(new Date())

/** Строка YYYY-MM-DD для «сегодня»; ставится на клиенте, чтобы SSR не расходился с гидрацией */
const todayStr = ref('')

onMounted(() => {
  todayStr.value = dateToIso(new Date()) ?? ''
})

/* ── Календарь ── */

/** Заголовок: название месяца и год */
const monthLabel = computed(() => `${dict.value.workCalendar.months[currentMonth.value.getMonth()]} ${currentMonth.value.getFullYear()}`)

/**
 * Дни сетки: 42 клетки (6 недель) от первого дня недели перед первым числом;
 * первый день недели — из словаря локали (ru — понедельник, en — воскресенье).
 * Дни соседних месяцев помечены muted; рабочие — по набору unix-секунд.
 */
const calendarDays = computed(() => {
  const year = currentMonth.value.getFullYear()
  const month = currentMonth.value.getMonth()
  const offset = (new Date(year, month, 1).getDay() - dict.value.workCalendar.firstDayOfWeek + 7) % 7
  const days: { date: string; day: number; muted: boolean; working: boolean }[] = []
  for (let i = 0; i < 42; i++) {
    const cursor = new Date(year, month, 1 - offset + i)
    const unix = Math.floor(cursor.getTime() / 1000)
    days.push({
      date: toIso(cursor.getFullYear(), cursor.getMonth(), cursor.getDate()),
      day: cursor.getDate(),
      muted: cursor.getMonth() !== month,
      working: props.workingDates.has(unix),
    })
  }
  return days
})

/** Классы клетки и её точки: выбранная сильнее «сегодня», оба сильнее соседнего месяца */
const dayResolved = (day: { date: string; muted: boolean; working: boolean }) =>
  resolveWorkCalendarDay(
    {
      selected: dateToIso(props.selectedDate) === day.date,
      today: day.date === todayStr.value,
      muted: day.muted,
      working: day.working,
    },
    props.pt,
  )

/* ── Навигация и выбор ── */

/** Листает календарь на указанное число месяцев */
const shiftMonth = (delta: number) => {
  const year = currentMonth.value.getFullYear()
  const month = currentMonth.value.getMonth()
  currentMonth.value = new Date(year, month + delta, 1)
}

/** Выбирает день: эмитит Date (локальная полночь выбранного дня) */
const selectDate = (dateStr: string) => {
  const [y, m, d] = dateStr.split('-').map(Number)
  emit('update:selectedDate', new Date(y!, m! - 1, d!))
}

/** Сборка пресета + pt */
const resolved = computed(() => resolveWorkCalendarPt(props.pt))
</script>

<template>
  <div :class="resolved.root.class" :style="resolved.root.style">
    <div v-if="title" :class="resolved.title.class" :style="resolved.title.style">{{ title }}</div>

    <!-- Шапка: навигация по месяцам -->
    <div :class="skin.header">
      <button
        type="button"
        :aria-label="dict.workCalendar.prevMonth"
        :class="resolved.navButton.class"
        :style="resolved.navButton.style"
        @click="shiftMonth(-1)"
      >
        <SkIcon name="chevronLeft" />
      </button>
      <div :class="resolved.label.class" :style="resolved.label.style">{{ monthLabel }}</div>
      <button
        type="button"
        :aria-label="dict.workCalendar.nextMonth"
        :class="resolved.navButton.class"
        :style="resolved.navButton.style"
        @click="shiftMonth(1)"
      >
        <SkIcon name="chevronRight" />
      </button>
    </div>

    <!-- Дни недели -->
    <div :class="skin.grid">
      <div v-for="name in dict.workCalendar.weekdays" :key="name" :class="resolved.weekDay.class" :style="resolved.weekDay.style">
        {{ name }}
      </div>
    </div>

    <!-- Сетка дней: соседние месяцы блёклые и не выбираются -->
    <div :class="skin.grid">
      <div
        v-for="day in calendarDays"
        :key="day.date"
        :class="dayResolved(day).class"
        :style="dayResolved(day).style"
        @click="day.muted || selectDate(day.date)"
      >
        {{ day.day }}
        <span v-if="day.working" :class="dayResolved(day).dot.class" :style="dayResolved(day).dot.style" />
      </div>
    </div>
  </div>
</template>
