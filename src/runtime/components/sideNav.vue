<script setup lang="ts">
import { computed } from 'vue'
import type { SkNavItem, SkSideNavGroup, SkSideNavPt } from '../utils/passThrough'
import { resolveSideNavPt, skNavItemValue } from '../utils/passThrough'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'
import { skTwMerge } from '../utils/skTwMerge'

/**
 * SkSideNav — боковое меню: вертикальные группы с заголовками (группы
 * из пропа groups; если он не задан — один анонимный список из items).
 * Активный пункт — контролируемый v-model, как у SkTabs: identity пункта —
 * value ?? to ?? label. Пункт с to рендерится NuxtLink, без to — кнопкой
 * с событием select. Ширина, sticky и прокрутка — за потребителем через
 * pt root.
 */
interface Props {
  /** Пункты одного списка без групп */
  items?: SkNavItem[]
  /** Группы с заголовками; заданы — items игнорируется */
  groups?: SkSideNavGroup[]
  /** Значение активного пункта */
  modelValue?: string
  /** PassThrough-секции поверх пресета */
  pt?: SkSideNavPt
}

const props = defineProps<Props>()

const emit = defineEmits<{
  /** Смена активного пункта */
  (e: 'update:modelValue', value: string): void
  /** Клик по пункту без to */
  (e: 'select', item: SkNavItem): void
}>()

const resolved = computed(() => resolveSideNavPt(props.pt))

/** groups сильнее items: если groups не задан — один список без заголовка */
const normalizedGroups = computed<SkSideNavGroup[]>(() => {
  if (props.groups) return props.groups
  return props.items ? [{ items: props.items }] : []
})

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
    <div v-for="(group, gi) in normalizedGroups" :key="group.title ?? gi" :class="resolved.group.class" :style="resolved.group.style">
      <div v-if="group.title" :class="resolved.groupTitle.class" :style="resolved.groupTitle.style">
        {{ group.title }}
      </div>
      <ul :class="resolved.list.class" :style="resolved.list.style">
        <li v-for="item in group.items" :key="skNavItemValue(item)">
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
    </div>
  </nav>
</template>
