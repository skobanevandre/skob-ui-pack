<script setup lang="ts">
import { computed, nextTick, onMounted, provide, ref, watch } from 'vue'
import type { Ref } from 'vue'
import type { SkTabItem, SkTabsPt } from '../utils/passThrough'
import { resolveTabsPt } from '../utils/passThrough'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'

/**
 * SkTabs — горизонтальный бар вкладок с v-model и автоскроллом.
 * Корень оркестрирует (активная вкладка, прокрутка, стрелки переполнения) и
 * рендерит панели содержимого через слот — сам inline-разметки табов не
 * держит (паттерн 08: содержимое табов живёт в SkTabPanel / tabs/<name>Tab).
 *
 * Активная вкладка — v-model:modelValue. Клик по вкладке эмитит
 * update:modelValue. Автоскролл к активной вкладке при смене. Если вкладки
 * не помещаются — появляются стрелки ◀ / ▶ (нативный scrollLeft контейнера).
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Список вкладок */
  tabs: SkTabItem[]
  /** Значение активной вкладки */
  modelValue: string
  /** PassThrough-секции поверх пресета */
  pt?: SkTabsPt
}

const props = defineProps<Props>()

const emit = defineEmits<{
  /** Смена активной вкладки */
  (e: 'update:modelValue', value: string): void
}>()

const resolved = computed(() => resolveTabsPt(props.pt))

/** Активная вкладка для панелей: SkTabPanel читает её из контекста —
 * внутри SkTabs панели не нужен проп modelValue. */
provide('sk-tabs-active', computed(() => props.modelValue))

const scrollContainerRef = ref<HTMLElement | null>(null)
const tabRefs = new Map<string, HTMLElement>()
const canScrollLeft = ref(false)
const canScrollRight = ref(false)

function registerTabRef(value: string, el: HTMLElement | null) {
  if (el) tabRefs.set(value, el)
  else tabRefs.delete(value)
}

function updateScrollState() {
  const container = scrollContainerRef.value
  if (!container) return
  const { scrollLeft, scrollWidth, clientWidth } = container
  canScrollLeft.value = scrollLeft > 2
  canScrollRight.value = scrollLeft + clientWidth < scrollWidth - 2
}

function scrollTabsBy(direction: 1 | -1) {
  const container = scrollContainerRef.value
  if (!container) return
  const tabs = Array.from(tabRefs.values())
  const containerRect = container.getBoundingClientRect()
  const GAP = 4
  if (direction === 1) {
    for (const tab of tabs) {
      const tabRect = tab.getBoundingClientRect()
      if (tabRect.right > containerRect.right + 1) {
        const hiddenPx = tabRect.right - containerRect.right + GAP
        container.scrollBy({ left: hiddenPx, behavior: 'smooth' })
        return
      }
    }
  } else {
    for (let i = tabs.length - 1; i >= 0; i--) {
      const tabRect = tabs[i]!.getBoundingClientRect()
      if (tabRect.left < containerRect.left - 1) {
        const hiddenPx = containerRect.left - tabRect.left + GAP
        container.scrollBy({ left: -hiddenPx, behavior: 'smooth' })
        return
      }
    }
  }
}

function scrollToActiveTab() {
  const container = scrollContainerRef.value
  const activeEl = tabRefs.get(props.modelValue)
  if (!container || !activeEl) return
  const containerRect = container.getBoundingClientRect()
  const tabRect = activeEl.getBoundingClientRect()
  if (tabRect.left < containerRect.left) {
    const delta = tabRect.left - containerRect.left - 16
    container.scrollBy({ left: delta, behavior: 'smooth' })
    return
  }
  if (tabRect.right > containerRect.right) {
    const delta = tabRect.right - containerRect.right + 16
    container.scrollBy({ left: delta, behavior: 'smooth' })
  }
}

watch(() => props.modelValue, () => nextTick(scrollToActiveTab))

onMounted(() => nextTick(updateScrollState))
</script>

<template>
  <div :class="resolved.root.class" :style="resolved.root.style">
    <div :class="resolved.bar.class" :style="resolved.bar.style">
      <div
        ref="scrollContainerRef"
        :class="resolved.tabList.class"
        :style="resolved.tabList.style"
        @scroll="updateScrollState"
      >
        <button
          v-for="tab in tabs"
          :key="tab.value"
          :ref="(el) => registerTabRef(tab.value, el as HTMLElement | null)"
          type="button"
          :disabled="tab.disabled"
          :class="[resolved.tab.class, props.modelValue === tab.value ? resolved.tabActive.class : '', tab.disabled ? resolved.disabled.class : '']"
          :style="[resolved.tab.style, props.modelValue === tab.value ? resolved.tabActive.style : undefined]"
          @click="emit('update:modelValue', tab.value)"
        >
          {{ tab.label }}
        </button>
      </div>

      <button
        v-if="canScrollLeft"
        type="button"
        class="tabs-arrow absolute left-0 top-0 bottom-0 px-1 bg-gradient-to-r from-[rgba(15,17,21,0.9)] via-[rgba(15,17,21,0.9)] to-transparent text-slate-warm hover:text-ivory transition-colors z-10"
        @click="scrollTabsBy(-1)"
      >
        <SkIcon name="arrowLeft" class="text-[12px]" />
      </button>
      <button
        v-if="canScrollRight"
        type="button"
        class="tabs-arrow absolute right-0 top-0 bottom-0 px-1 bg-gradient-to-l from-[rgba(15,17,21,0.9)] via-[rgba(15,17,21,0.9)] to-transparent text-slate-warm hover:text-ivory transition-colors z-10"
        @click="scrollTabsBy(1)"
      >
        <SkIcon name="arrowRight" class="text-[12px]" />
      </button>
    </div>

    <div :class="resolved.panels.class" :style="resolved.panels.style">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.tabs-arrow:focus-visible {
  outline: 2px solid var(--color-silver);
  outline-offset: 2px;
}
</style>