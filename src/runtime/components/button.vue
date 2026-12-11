<script setup lang="ts">
import { computed, useAttrs } from 'vue'
import type { SkButtonPt, SkSeverity, SkVariant } from '../utils/passThrough'
import { resolveButtonPt } from '../utils/passThrough'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'

/**
 * SkButton — кнопка skob-ui.
 * Две оси: severity (смысл) × variant (форма).
 * Компонент без собственных стилей: классы приходят из JSON-пресета
 * (utils/passThrough.ts); pt (PassThrough) — секции { class, style }
 * поверх пресета в месте вызова.
 */
interface Props {
  /** Смысл кнопки */
  severity?: SkSeverity
  /** Форма кнопки */
  variant?: SkVariant
  /** Имя иконки из реестра пака (1em, currentColor) */
  icon?: string
  /** Отключённое состояние */
  disabled?: boolean
  /** Секции { class, style } поверх шкурки; секция заменяет строку по умолчанию целиком */
  pt?: SkButtonPt
}

const props = withDefaults(defineProps<Props>(), {
  severity: 'default',
  variant: 'default',
  icon: undefined,
  disabled: false,
  pt: undefined,
})

const emit = defineEmits<{
  /** Клик по кнопке (не срабатывает при disabled) */
  (e: 'click', event: MouseEvent): void
}>()

const attrs = useAttrs()

if (import.meta.dev && props.variant === 'icon' && !attrs['aria-label']) {
  console.warn('[SkButton] variant="icon" требует aria-label — без него кнопка нечитаема для скринридера')
}

/** Шкурка: пресет + pt-секции */
const resolved = computed(() => resolveButtonPt(props.severity, props.variant, props.pt))
</script>

<template>
  <button
    type="button"
    :class="resolved.root.class"
    :style="resolved.root.style"
    :disabled="disabled"
    @click="emit('click', $event)"
  >
    <SkIcon
      v-if="icon"
      :class="resolved.icon?.class"
      :style="resolved.icon?.style"
      :name="icon"
    />
    <slot />
  </button>
</template>

<style scoped>
/* Единственная собственная стилизация — видимый фокус (доступность) */
button:focus-visible {
  outline: 2px solid var(--color-silver);
  outline-offset: 3px;
}
</style>
