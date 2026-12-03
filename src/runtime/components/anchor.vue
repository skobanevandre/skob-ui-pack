<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { SkAnchorItem, SkAnchorPt } from '../utils/passThrough'
import { resolveAnchorPt } from '../utils/passThrough'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'

/**
 * SkAnchor — оглавление страницы: список ссылок на разделы (элементы с id)
 * с подсветкой активного раздела. Активность компонент считает сам: при
 * прокрутке активен последний раздел, чья верхняя кромка пересекла линию
 * offset (у нижней кромки страницы — последний пункт), на клик — плавная
 * прокрутка к разделу с учётом offset. Заданный v-model старше внутреннего
 * значения, поэтому подсветка работает и без биндинга v-model.
 */
interface Props {
  /** Пункты оглавления; id — id целевых элементов без # */
  items: SkAnchorItem[]
  /** Значение активного пункта (id раздела) */
  modelValue?: string
  /** Отступ линии подсветки от верхней кромки вьюпорта, px (липкая шапка) */
  offset?: number
  /** PassThrough-секции поверх пресета */
  pt?: SkAnchorPt
}

const props = withDefaults(defineProps<Props>(), { modelValue: undefined, offset: 0, pt: undefined })

const emit = defineEmits<{
  /** Смена активного раздела (прокрутка или клик) */
  (e: 'update:modelValue', value: string): void
  /** Клик по пункту оглавления */
  (e: 'select', item: SkAnchorItem): void
}>()

const resolved = computed(() => resolveAnchorPt(props.pt))

/** Внутреннее значение scroll-spy; заданный v-model потребителя старше */
const inner = ref<string | undefined>(undefined)
const activeValue = computed(() => props.modelValue ?? inner.value)
const isActive = (item: SkAnchorItem) => activeValue.value === item.id

/** Страница прокручена до нижней кромки */
function atBottom(): boolean {
  const doc = document.documentElement
  return window.innerHeight + window.scrollY >= doc.scrollHeight - 1
}

/** Пересчёт активного раздела: последний, чья верхняя кромка пересекла линию offset */
function syncActive() {
  let current: string | undefined
  for (const item of props.items) {
    const el = document.getElementById(item.id)
    if (!el) continue
    if (el.getBoundingClientRect().top <= props.offset + 1) current = item.id
  }
  // У нижней кромки активен последний найденный раздел: короткая последняя
  // секция иначе никогда не подсветится
  if (atBottom()) {
    const last = [...props.items].reverse().find((item) => document.getElementById(item.id))
    if (last) current = last.id
  }
  if (!current || current === inner.value) return
  inner.value = current
  if (current !== props.modelValue) emit('update:modelValue', current)
}

/** Троттлинг пересчёта через requestAnimationFrame: один расчёт на кадр */
let ticking = false
function requestSync() {
  if (ticking) return
  ticking = true
  requestAnimationFrame(() => {
    ticking = false
    syncActive()
  })
}

onMounted(() => {
  window.addEventListener('scroll', requestSync, { passive: true })
  window.addEventListener('resize', requestSync)
  syncActive()
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', requestSync)
  window.removeEventListener('resize', requestSync)
})

// Состав оглавления изменился — разделы могли добавиться или исчезнуть
watch(
  () => props.items,
  () => {
    void nextTick(requestSync)
  },
)

/** Клик по пункту: активный id сразу, дальше плавная прокрутка с учётом offset */
function onItem(e: MouseEvent, item: SkAnchorItem) {
  e.preventDefault() // свою прокрутку делает компонент, нативный прыжок не нужен
  const el = document.getElementById(item.id)
  if (!el) return
  inner.value = item.id
  emit('update:modelValue', item.id)
  emit('select', item)
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({
    top: el.getBoundingClientRect().top + window.scrollY - props.offset,
    behavior: reduced ? 'auto' : 'smooth',
  })
  window.history.replaceState(null, '', `#${item.id}`)
}
</script>

<template>
  <nav :class="resolved.root.class" :style="resolved.root.style">
    <ul :class="resolved.list.class" :style="resolved.list.style">
      <li v-for="item in items" :key="item.id">
        <a
          :href="`#${item.id}`"
          :aria-current="isActive(item) ? 'true' : undefined"
          :class="[resolved.item.class, isActive(item) ? resolved.itemActive.class : '']"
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
        </a>
      </li>
    </ul>
  </nav>
</template>
