<script setup lang="ts">
import { computed } from 'vue'
import type { SkAlertPt, SkSeverity } from '../utils/passThrough'
import { resolveAlertPt } from '../utils/passThrough'
import { useSkLocale } from '../composables/useSkLocale'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'

/**
 * SkAlert — inline-панель предупреждения (НЕ диалог, НЕ телепорт).
 * Цвет — схема severity (та же шкала, что у кнопки: заливная ипостась —
 * фон-градиент + text-base-deep). Иконка слева — смысловая по severity
 * (info/alert/check/warn из реестра SkIcon). Крестик закрытия опциональный
 * (проп closable): эмитит 'dismiss', сам панель не скрывает — решение о
 * снятии за вызывающим кодом (как confirm у SkConfirmDialog).
 * Презентационный + состояние закрытия у вызывающего (паттерн 06/05).
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Смысл панели — цветовая схема */
  severity?: SkSeverity
  /** Показывать крестик закрытия (эмит 'dismiss') */
  closable?: boolean
  /** PassThrough-секции поверх пресета */
  pt?: SkAlertPt
}

const props = defineProps<Props>()

const emit = defineEmits<{
  /** Крестик закрытия: панель не скрывается сама — решить вызывающему */
  (e: 'dismiss'): void
}>()

const resolved = computed(() => resolveAlertPt(props.severity ?? 'default', props.pt))

/** Локаль: aria-метка крестика закрытия */
const { dict } = useSkLocale()

const iconName = computed<SkSeverity | 'info' | 'check' | 'alert'>(() => {
  switch (props.severity) {
    case 'success': return 'check'
    case 'error': return 'alert'
    case 'warn': return 'info'
    default: return 'info'
  }
})
</script>

<template>
  <div :class="resolved.root.class" :style="resolved.root.style" role="status">
    <SkIcon :name="iconName" :class="resolved.icon.class" :style="resolved.icon.style" />
    <div :class="resolved.message.class" :style="resolved.message.style">
      <slot />
    </div>
    <button
      v-if="closable"
      type="button"
      :aria-label="dict.common.close"
      :class="resolved.close.class"
      :style="resolved.close.style"
      @click="emit('dismiss')"
    >
      <SkIcon name="close" class="text-[12px]" />
    </button>
  </div>
</template>

<style scoped>
/* Видимый фокус у крестика закрытия (доступность) */
button:focus-visible {
  outline: 2px solid var(--color-silver);
  outline-offset: 2px;
}
</style>