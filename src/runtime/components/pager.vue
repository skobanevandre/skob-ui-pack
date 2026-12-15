<script setup lang="ts">
import { computed } from 'vue'
import type { SkPagerItem, SkPagerPt } from '../utils/passThrough'
import { resolvePagerPt } from '../utils/passThrough'
import { useSkLocale } from '../composables/useSkLocale'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'
import { skTwMerge } from '../utils/skTwMerge'

/**
 * SkPager — навигация «назад/вперёд»: пара карточек-целей по краям ряда,
 * prev прижата влево, next вправо с зеркальным выравниванием. Активного
 * пункта нет — обе цели «не здесь»: сторона с to рендерится NuxtLink
 * (переход делает роутер), сторона без to — кнопкой с событием select.
 * Пропущенная сторона не рендерится, её место держит распорка: единственный
 * next остаётся справа. Ни prev, ни next — корень не рендерится.
 * Подписи-подсказки сторон по умолчанию берутся из словаря локали (useSkLocale).
 */
interface Props {
  /** Цель назад (слева) */
  prev?: SkPagerItem
  /** Цель вперёд (справа) */
  next?: SkPagerItem
  /** PassThrough-секции поверх пресета */
  pt?: SkPagerPt
}

const props = defineProps<Props>()

const emit = defineEmits<{
  /** Клик по кнопочной стороне (без to) */
  (e: 'select', item: SkPagerItem): void
}>()

const resolved = computed(() => resolvePagerPt(props.pt))

/** Локаль: подсказки сторон по умолчанию */
const { dict } = useSkLocale()

/** Подпись назначения: своя у цели, иначе словарная по стороне */
function sideHint(item: SkPagerItem, side: 'prev' | 'next'): string {
  return item.hint ?? (side === 'prev' ? dict.value.pager.prevHint : dict.value.pager.nextHint)
}

/** Клик по стороне: select — только у кнопочной. Disabled-цель не эмитит ничего; ссылка при этом не переходит. */
function onSelect(e: MouseEvent, item: SkPagerItem | undefined) {
  if (!item) return
  if (item.disabled) {
    e.preventDefault()
    return
  }
  if (!item.to) emit('select', item)
}
</script>

<template>
  <nav v-if="prev || next" :class="resolved.root.class" :style="resolved.root.style">
    <component
      :is="prev.to ? 'NuxtLink' : 'button'"
      v-if="prev"
      :to="prev.to"
      :type="prev.to ? undefined : 'button'"
      :disabled="prev.to ? undefined : prev.disabled"
      :aria-disabled="prev.disabled ? 'true' : undefined"
      :class="skTwMerge(resolved.prev.class, prev.disabled ? resolved.disabled.class : '')"
      :style="resolved.prev.style"
      @click="(e: MouseEvent) => onSelect(e, prev)"
    >
      <span :class="resolved.hint.class" :style="resolved.hint.style">
        <SkIcon name="chevronLeft" :class="resolved.arrow.class" :style="resolved.arrow.style" />
        {{ sideHint(prev, 'prev') }}
      </span>
      <span :class="resolved.label.class" :style="resolved.label.style">{{ prev.label }}</span>
    </component>
    <span v-else aria-hidden="true" />

    <component
      :is="next.to ? 'NuxtLink' : 'button'"
      v-if="next"
      :to="next.to"
      :type="next.to ? undefined : 'button'"
      :disabled="next.to ? undefined : next.disabled"
      :aria-disabled="next.disabled ? 'true' : undefined"
      :class="skTwMerge(resolved.next.class, next.disabled ? resolved.disabled.class : '')"
      :style="resolved.next.style"
      @click="(e: MouseEvent) => onSelect(e, next)"
    >
      <span :class="resolved.hint.class" :style="resolved.hint.style">
        {{ sideHint(next, 'next') }}
        <SkIcon name="chevronRight" :class="resolved.arrow.class" :style="resolved.arrow.style" />
      </span>
      <span :class="resolved.label.class" :style="resolved.label.style">{{ next.label }}</span>
    </component>
    <span v-else aria-hidden="true" />
  </nav>
</template>
