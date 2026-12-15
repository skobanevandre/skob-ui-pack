<script setup lang="ts">
import { computed } from 'vue'
import type { SkStep, SkStepsPt } from '../utils/passThrough'
import { resolveStepsPt, skNavItemValue } from '../utils/passThrough'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'
import { skTwMerge } from '../utils/skTwMerge'

/**
 * SkSteps — шаги прогресса: лента «круг — линия — круг». Состояния считает
 * по индексам относительно modelValue: завершённые шаги (раньше текущего)
 * получают галочку check, текущий — aria-current="step", предстоящие —
 * номер. Клик по любому не заблокированному шагу двигает v-model; identity
 * шага — value ?? label (порядок skNavItemValue). Ориентация —
 * горизонтальная: вертикальную собирает pt root (flex-col).
 */
interface Props {
  /** Шаги по порядку прохождения */
  items: SkStep[]
  /** Значение текущего шага */
  modelValue?: string
  /** PassThrough-секции поверх пресета */
  pt?: SkStepsPt
}

const props = defineProps<Props>()

const emit = defineEmits<{
  /** Смена текущего шага */
  (e: 'update:modelValue', value: string): void
  /** Клик по шагу */
  (e: 'select', item: SkStep): void
}>()

const resolved = computed(() => resolveStepsPt(props.pt))

/** Индекс текущего шага; −1 — modelValue не задан или не совпал ни с одним шагом */
const currentIndex = computed(() =>
  props.items.findIndex((item) => skNavItemValue(item) === props.modelValue),
)

const isCurrent = (i: number) => i === currentIndex.value
const isCompleted = (i: number) => currentIndex.value > -1 && i < currentIndex.value

/** Клик по шагу: disabled не эмитит ничего */
function onStep(item: SkStep) {
  if (item.disabled) return
  emit('update:modelValue', skNavItemValue(item))
  emit('select', item)
}
</script>

<template>
  <ol v-if="items.length" :class="resolved.root.class" :style="resolved.root.style">
    <template v-for="(item, i) in items" :key="skNavItemValue(item)">
      <li
        v-if="i > 0"
        aria-hidden="true"
        :class="resolved.connector.class"
        :style="resolved.connector.style"
      />

      <li>
        <button
          type="button"
          :disabled="item.disabled"
          :aria-current="isCurrent(i) ? 'step' : undefined"
          :class="skTwMerge(
            resolved.item.class,
            isCurrent(i) ? resolved.itemActive.class : '',
            item.disabled ? resolved.disabled.class : '',
          )"
          :style="[resolved.item.style, isCurrent(i) ? resolved.itemActive.style : undefined]"
          @click="onStep(item)"
        >
          <span
            :class="skTwMerge(
              resolved.marker.class,
              isCurrent(i) ? resolved.markerActive.class : '',
              isCompleted(i) ? resolved.markerCompleted.class : '',
            )"
            :style="[
              resolved.marker.style,
              isCurrent(i) ? resolved.markerActive.style : undefined,
              isCompleted(i) ? resolved.markerCompleted.style : undefined,
            ]"
          >
            <SkIcon v-if="isCompleted(i)" name="check" class="text-[12px]" />
            <template v-else>{{ i + 1 }}</template>
          </span>

          <span class="flex min-w-0 flex-col">
            <span :class="resolved.label.class" :style="resolved.label.style">{{ item.label }}</span>
            <span
              v-if="item.description"
              :class="resolved.description.class"
              :style="resolved.description.style"
            >
              {{ item.description }}
            </span>
          </span>
        </button>
      </li>
    </template>
  </ol>
</template>
