<script setup lang="ts">
import { computed } from 'vue'
import type { SkLabelPt } from '../utils/passThrough'
import { resolveLabelPt } from '../utils/passThrough'

/**
 * SkLabel — метка поля формы skob-ui.
 * Нативный <label> с мелким приглушённым текстом над полем. Текст —
 * слот по умолчанию. Атрибут for и прочие нативные атрибуты проходят
 * через $attrs на <label>: связь с полем по for/id работает нативно
 * (клик по метке переносит фокус в поле). Без состояния и логики.
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Секции { class, style } поверх шкурки; секция дополняет строку по умолчанию, конфликты классов разрешает tailwind-merge */
  pt?: SkLabelPt
}

const props = withDefaults(defineProps<Props>(), { pt: undefined })

/** Сборка пресета + pt */
const resolved = computed(() => resolveLabelPt(props.pt))
</script>

<template>
  <label v-bind="$attrs" :class="resolved.root.class" :style="resolved.root.style">
    <slot />
  </label>
</template>
