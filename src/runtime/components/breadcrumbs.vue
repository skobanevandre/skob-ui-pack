<script setup lang="ts">
import { computed, ref } from 'vue'
import type { SkBreadcrumbItem, SkBreadcrumbsPt } from '../utils/passThrough'
import { resolveBreadcrumbsPt } from '../utils/passThrough'
import { useSkLocale } from '../composables/useSkLocale'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'
import { skTwMerge } from '../utils/skTwMerge'

/**
 * SkBreadcrumbs — хлебные крошки: «предок / … / текущая». Последний пункт —
 * текущая страница: рисуется span с aria-current="page", `to` у него
 * игнорируется. Разделитель по умолчанию — шеврон chevronRight из реестра
 * SkIcon, замена — слот separator. maxItems (2 и больше) схлопывает середину
 * в кнопку «…»: клик разворачивает все пункты (локальное состояние,
 * наружу не торчит).
 */
interface Props {
  /** Пункты от корня к текущей странице */
  items: SkBreadcrumbItem[]
  /** Сколько пунктов показывать до разворота (2 и больше) */
  maxItems?: number
  /** PassThrough-секции поверх пресета */
  pt?: SkBreadcrumbsPt
}

const props = defineProps<Props>()

const resolved = computed(() => resolveBreadcrumbsPt(props.pt))

/** Локаль: aria-метка кнопки «…» (раскрыть скрытые пункты) */
const { dict } = useSkLocale()

/** Развёрнуты ли крошки вручную (клик по «…») */
const expanded = ref(false)

/** Свёрнуто ли сейчас: maxItems >= 2 и пунктов больше лимита */
const isCollapsed = computed(() => {
  if (props.maxItems == null || props.maxItems < 2 || expanded.value) return false
  return props.items.length > props.maxItems
})

/** Сколько пунктов скрыто за «…» (для подсказки кнопки) */
const hiddenCount = computed(() =>
  isCollapsed.value ? props.items.length - (props.maxItems ?? 0) : 0,
)

/** Видимые пункты: первый + «…» + хвост (maxItems − 1) — или все сразу */
const visible = computed<SkBreadcrumbItem[]>(() => {
  if (!isCollapsed.value) return props.items
  const tail = props.items.slice(-(props.maxItems! - 1))
  return [props.items[0]!, ...tail]
})

const isCurrent = (vi: number) => vi === visible.value.length - 1
</script>

<template>
  <nav v-if="items.length" :class="resolved.root.class" :style="resolved.root.style">
    <ol :class="resolved.list.class" :style="resolved.list.style">
      <template v-for="(item, vi) in visible" :key="`${item.label}-${vi}`">
        <li
          v-if="vi > 0"
          aria-hidden="true"
          :class="resolved.separator.class"
          :style="resolved.separator.style"
        >
          <slot name="separator">
            <SkIcon name="chevronRight" class="text-[12px]" />
          </slot>
        </li>

        <li v-if="isCollapsed && vi === 1">
          <button
            type="button"
            :class="resolved.overflow.class"
            :style="resolved.overflow.style"
            :aria-label="dict.breadcrumbs.hiddenAria(hiddenCount)"
            @click="expanded = true"
          >
            …
          </button>
        </li>

        <li>
          <NuxtLink
            v-if="!isCurrent(vi) && item.to"
            :to="item.to"
            :class="skTwMerge(resolved.item.class, resolved.itemLink.class)"
            :style="[resolved.item.style, resolved.itemLink.style]"
          >
            {{ item.label }}
          </NuxtLink>
          <span
            v-else
            :class="skTwMerge(resolved.item.class, isCurrent(vi) ? resolved.current.class : '')"
            :style="[resolved.item.style, isCurrent(vi) ? resolved.current.style : undefined]"
            :aria-current="isCurrent(vi) ? 'page' : undefined"
          >
            {{ item.label }}
          </span>
        </li>
      </template>
    </ol>
  </nav>
</template>
