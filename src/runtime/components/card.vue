<script setup lang="ts">
import { computed, useSlots } from 'vue'
import type { SkCardPt } from '../utils/passThrough'
import { resolveCardPt } from '../utils/passThrough'

/**
 * SkCard — стеклянная панель-контейнер (НЕ диалог, НЕ телепорт; потоковый
 * блок, как секция док-страницы). Заголовок (слот header) и нижний
 * колонтитул (слот footer) — опциональные; тело — слот по умолчанию.
 * Без состояния: классы собираются одинаково при каждом вызове (паттерн
 * 05 — презентационный компонент; собственного состояния нет).
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Текст заголовка (альтернатива слоту header) */
  title?: string
  /** PassThrough-секции поверх пресета */
  pt?: SkCardPt
}

const props = defineProps<Props>()

const hasHeaderSlot = useSlots().header !== undefined

const resolved = computed(() => resolveCardPt(props.pt))
</script>

<template>
  <div :class="resolved.root.class" :style="resolved.root.style">
    <div v-if="title || hasHeaderSlot" :class="resolved.header.class" :style="resolved.header.style">
      <h3 :class="resolved.headerTitle.class" :style="resolved.headerTitle.style">
        <slot name="header">{{ title }}</slot>
      </h3>
      <div :class="resolved.headerAction.class" :style="resolved.headerAction.style">
        <slot name="headerAction" />
      </div>
    </div>

    <div :class="resolved.body.class" :style="resolved.body.style">
      <slot />
    </div>

    <div v-if="!!useSlots().footer" :class="resolved.footer.class" :style="resolved.footer.style">
      <slot name="footer" />
    </div>
  </div>
</template>