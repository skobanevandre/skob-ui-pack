<script setup lang="ts">
import { computed } from 'vue'
import type { SkNavItem, SkNavbarPt } from '../utils/passThrough'
import { resolveNavbarPt, skNavItemValue } from '../utils/passThrough'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'
import { skTwMerge } from '../utils/skTwMerge'

/**
 * SkNavbar — верхнее меню: одна строка «бренд (слот start) — пункты —
 * действия (слот end)». Активный пункт — контролируемый v-model, как у
 * SkTabs: identity пункта — value ?? to ?? label. Пункт с to рендерится
 * NuxtLink (переход делает роутер), без to — кнопкой с событием select.
 * Позиционирование полосы (sticky/fixed, фон, блюр) — за потребителем
 * через pt root. Слоты пустые — зоны рисуются, только если наполнены.
 */
interface Props {
  /** Пункты меню */
  items: SkNavItem[]
  /** Значение активного пункта */
  modelValue?: string
  /** PassThrough-секции поверх пресета */
  pt?: SkNavbarPt
}

const props = defineProps<Props>()

const emit = defineEmits<{
  /** Смена активного пункта */
  (e: 'update:modelValue', value: string): void
  /** Клик по пункту без to */
  (e: 'select', item: SkNavItem): void
}>()

const resolved = computed(() => resolveNavbarPt(props.pt))

/** Клик по пункту: активность меняется всегда, select — только у кнопочных.
 * Disabled-пункт не эмитит ничего; ссылка при этом не переходит. */
function onItem(e: MouseEvent, item: SkNavItem) {
  if (item.disabled) {
    e.preventDefault()
    return
  }
  const value = skNavItemValue(item)
  emit('update:modelValue', value)
  if (!item.to) emit('select', item)
}

const isActive = (item: SkNavItem) => props.modelValue === skNavItemValue(item)
</script>

<template>
  <nav :class="resolved.root.class" :style="resolved.root.style">
    <div v-if="$slots.start" :class="resolved.start.class" :style="resolved.start.style">
      <slot name="start" />
    </div>

    <ul :class="resolved.list.class" :style="resolved.list.style">
      <li v-for="item in items" :key="skNavItemValue(item)">
        <component
          :is="item.to ? 'NuxtLink' : 'button'"
          :to="item.to"
          :type="item.to ? undefined : 'button'"
          :disabled="item.to ? undefined : item.disabled"
          :aria-disabled="item.disabled ? 'true' : undefined"
          :aria-current="isActive(item) ? 'true' : undefined"
          :class="skTwMerge(
            resolved.item.class,
            isActive(item) ? resolved.itemActive.class : '',
            item.disabled ? resolved.disabled.class : '',
          )"
          :style="[resolved.item.style, isActive(item) ? resolved.itemActive.style : undefined]"
          @click="(e: MouseEvent) => onItem(e, item)"
        >
          <SkIcon
            v-if="item.icon"
            :name="item.icon"
            :class="resolved.itemIcon.class"
            :style="resolved.itemIcon.style"
          />
          {{ item.label }}
        </component>
      </li>
    </ul>

    <div v-if="$slots.end" :class="resolved.end.class" :style="resolved.end.style">
      <slot name="end" />
    </div>
  </nav>
</template>
