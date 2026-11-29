<script setup lang="ts">
import { computed, inject } from 'vue'
import type { Ref } from 'vue'
import type { SkTabsPt } from '../utils/passThrough'
import { resolveTabsPt } from '../utils/passThrough'

/**
 * SkTabPanel — одна панель содержимого табов.
 * Презентационный (паттерн 05/08): рендерит слот, когда value совпал с
 * активной вкладкой. Активную вкладку панель берёт из контекста SkTabs
 * (provide/inject), поэтому внутри SkTabs достаточно одного value. Проп
 * modelValue нужен только для панели вне SkTabs. Сетевых запросов не делает.
 */
interface Props {
  /** Значение вкладки, к которой относится панель */
  value: string
  /** Активная вкладка вручную — только если панель используют вне SkTabs */
  modelValue?: string
  /** PassThrough-секция panel поверх пресета */
  pt?: SkTabsPt
}

const props = defineProps<Props>()

const resolved = computed(() => resolveTabsPt(props.pt))

const tabsActive = inject<Ref<string> | null>('sk-tabs-active', null)

const isActive = computed(() => (props.modelValue ?? tabsActive?.value) === props.value)
</script>

<template>
  <div v-if="isActive" :class="resolved.panel.class" :style="resolved.panel.style">
    <slot />
  </div>
</template>