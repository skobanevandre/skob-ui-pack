<script setup lang="ts">
import { computed, ref } from 'vue'
import type { SkRatingPt } from '../utils/passThrough'
import { resolveRatingPt, twMerge } from '../utils/passThrough'
import { useSkLocale } from '../composables/useSkLocale'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'

/**
 * SkRating — звёздный рейтинг: ряд звёзд, значение через v-model
 * (0 — не оценено). Режим выбора — radiogroup из кнопок: стрелки двигают
 * оценку (выбор следует за фокусом), повторный клик по активной звезде
 * сбрасывает в 0. Режим показа (readonly/disabled) — декоративные спаны:
 * звёзды не фокусируются, значение доносит видимый текст потребителя.
 * Наведение показывает оценку до клика.
 * Классы базы и активного состояния склеивает tailwind-merge — активная
 * секция (itemActive/iconActive) побеждает цвет базы по правилу пак
 * «последний слой», поэтому перекраска через тему/pt работает без important
 * (до 2026-12-09 склейка была в лоб: на элементе жили оба цвета, и победителя
 * выбирал порядок правил в CSS — серый пресет забивал и перекраску, и свой
 * же серебряный itemActive).
 */
interface Props {
  /** Текущая оценка: 0 — не оценено */
  modelValue?: number
  /** Количество звёзд */
  max?: number
  /** Только показ: клик и клавиатура не меняют значение */
  readonly?: boolean
  /** Оценка недоступна: значением нельзя управлять */
  disabled?: boolean
  /** PassThrough-секции поверх пресета */
  pt?: SkRatingPt
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: 0,
  max: 5,
  readonly: undefined,
  disabled: undefined,
  pt: undefined,
})

const emit = defineEmits<{
  /** Оценка изменилась (клик, стрелки, Home/End) */
  (e: 'update:modelValue', value: number): void
}>()

const resolved = computed(() => resolveRatingPt(props.pt))

/** Локаль: aria-метка звезды («значение из максимума») */
const { dict } = useSkLocale()

/** Режим выбора: не readonly и не disabled */
const interactive = computed(() => !props.readonly && !props.disabled)

/** Значение под курсором: пока курсор на звезде, показываем его вместо modelValue */
const hoverValue = ref(0)

/** Что закрашено: наведение в режиме выбора, иначе modelValue */
const shown = computed(() => (interactive.value ? hoverValue.value || props.modelValue : props.modelValue))

/** Звезда, принимающая Tab: выбранная, без оценки — первая */
const tabTarget = computed(() => Math.min(Math.max(props.modelValue || 1, 1), props.max))

/** Клик по звезде: повторный клик по активной сбрасывает оценку в 0 */
function select(value: number) {
  emit('update:modelValue', props.modelValue === value ? 0 : value)
}

/** Стрелки двигают оценку (выбор следует за фокусом), Home — единица, End — максимум */
function onKeydown(e: KeyboardEvent) {
  let next: number | null = null
  if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = Math.min(props.max, props.modelValue + 1)
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = Math.max(0, props.modelValue - 1)
  else if (e.key === 'Home') next = 1
  else if (e.key === 'End') next = props.max
  if (next === null) return
  e.preventDefault()
  emit('update:modelValue', next)
  starEls.value[next - 1]?.focus()
}

/** Ссылки на звёзды-кнопки — для перевода фокуса стрелками */
const starEls = ref<HTMLButtonElement[]>([])
function setStarRef(el: unknown, index: number) {
  if (el) starEls.value[index] = el as HTMLButtonElement
}
</script>

<template>
  <div
    :class="resolved.root.class"
    :style="resolved.root.style"
    :role="interactive ? 'radiogroup' : undefined"
    @mouseleave="hoverValue = 0"
    @keydown="onKeydown"
  >
    <template v-for="i in props.max" :key="i">
      <button
        v-if="interactive"
        :ref="(el) => setStarRef(el, i - 1)"
        type="button"
        role="radio"
        :aria-checked="props.modelValue === i"
        :aria-label="dict.rating.starAria(i, props.max)"
        :tabindex="i === tabTarget ? 0 : -1"
        :class="twMerge(resolved.item.class, i <= shown ? resolved.itemActive.class : '')"
        :style="resolved.item.style"
        @mouseenter="hoverValue = i"
        @click="select(i)"
      >
        <SkIcon
          name="star"
          :class="twMerge(resolved.icon.class, i <= shown ? resolved.iconActive.class : '')"
          :style="resolved.icon.style"
        />
      </button>
      <span
        v-else
        :class="twMerge(resolved.static.class, i <= props.modelValue ? resolved.itemActive.class : '')"
        :style="resolved.static.style"
        aria-hidden="true"
      >
        <SkIcon
          name="star"
          :class="twMerge(resolved.icon.class, i <= props.modelValue ? resolved.iconActive.class : '')"
          :style="resolved.icon.style"
        />
      </span>
    </template>
  </div>
</template>
