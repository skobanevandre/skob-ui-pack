<script setup lang="ts">
import { computed } from 'vue'
import type { SkBadgePt, SkSeverity } from '../utils/passThrough'
import { resolveBadgePt } from '../utils/passThrough'

/**
 * SkBadge — маленький inline-span с цветовой схемой severity.
 * Без состояния и логики: геометрия одна, цвет — из severitySchemes (та же
 * шкала, что у кнопки: заливная ипостась — фон-градиент + text-base-deep).
 * Презентационный (паттерн 05): принимает severity и pt через props.
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Смысл бейджа — цветовая схема (как severity кнопки) */
  severity?: SkSeverity
  /** PassThrough-секция root поверх пресета */
  pt?: SkBadgePt
}

const props = withDefaults(defineProps<Props>(), { severity: 'default', pt: undefined })

const resolved = computed(() => resolveBadgePt(props.severity, props.pt))
</script>

<template>
  <span :class="resolved.root.class" :style="resolved.root.style">
    <slot />
  </span>
</template>