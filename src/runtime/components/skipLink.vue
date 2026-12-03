<script setup lang="ts">
import { computed } from 'vue'
import type { SkSkipLinkPt } from '../utils/passThrough'
import { resolveSkipLinkPt } from '../utils/passThrough'

/**
 * SkSkipLink — ссылка «к содержимому» для клавиатуры и скринридера.
 * До фокуса скрыта (sr-only), по Tab раскрывается панелью в левом верхнем
 * углу поверх всех слоёв. Первой ставится в начало шаблона страницы.
 * Переход ведёт к якорю цели: чтобы фокус гарантированно переехал, у цели
 * ставят tabindex="-1".
 */
interface Props {
  /** Якорь цели — обычно id содержимого страницы */
  href?: string
  /** Текст ссылки; по умолчанию «Перейти к содержимому» */
  label?: string
  /** PassThrough-секция поверх пресета */
  pt?: SkSkipLinkPt
}

const props = withDefaults(defineProps<Props>(), {
  href: '#main',
  label: 'Перейти к содержимому',
  pt: undefined,
})

const resolved = computed(() => resolveSkipLinkPt(props.pt))
</script>

<template>
  <a :href="props.href" :class="resolved.root.class" :style="resolved.root.style">{{ props.label }}</a>
</template>
