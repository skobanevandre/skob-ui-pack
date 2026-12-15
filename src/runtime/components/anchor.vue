<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { SkAnchorItem, SkAnchorPt } from '../utils/passThrough'
import { resolveAnchorPt } from '../utils/passThrough'
import { skAnchorAtBottom, skAnchorTargetScroll } from '../utils/anchorScroll'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'
import { skTwMerge } from '../utils/skTwMerge'

/**
 * SkAnchor — оглавление: список ссылок на разделы (элементы с id) с
 * подсветкой активного раздела. Активность компонент считает сам: при
 * прокрутке активен последний раздел, чья верхняя кромка пересекла линию
 * offset (у нижней кромки — последний пункт), на клик — плавная прокрутка
 * к разделу; куда встаёт раздел, задаёт проп align (start/center/end).
 * Прокручиваемая зона — окно или контейнер из пропа container: с контейнером
 * клик крутит его содержимое, а страница остаётся на месте (и хеш в адрес
 * не пишется). Заданный v-model старше внутреннего значения, поэтому
 * подсветка работает и без биндинга v-model.
 */
interface Props {
  /** Пункты оглавления; id — id целевых элементов без # */
  items: SkAnchorItem[]
  /** Значение активного пункта (id раздела) */
  modelValue?: string
  /** Отступ линии подсветки от верхней кромки вьюпорта, px (липкая шапка) */
  offset?: number
  /** Куда встаёт раздел после клика: start — верх на линию offset,
   * center — центр видимой зоны, end — низ на нижнюю кромку */
  align?: 'start' | 'center' | 'end'
  /** Прокручиваемый контейнер с разделами; не задан — прокручивается окно */
  container?: HTMLElement | null
  /** PassThrough-секции поверх пресета */
  pt?: SkAnchorPt
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: undefined,
  offset: 0,
  align: 'start',
  container: undefined,
  pt: undefined,
})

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

/** Пин подсветки после клика: во время плавной прокрутки scroll-spy молчит
 * (у center/end верх раздела остаётся ниже линии offset — spy посчитал бы
 * активным предыдущий раздел). Снимается таймером-страховкой без ресинка:
 * подсветку перебирает только следующая реальная прокрутка пользователя */
let pinned = false
let unpinTimer: ReturnType<typeof setTimeout> | undefined

function unpin() {
  unpinTimer = undefined
  pinned = false
}

/** Контейнер из пропа, к которому привязан слушатель прокрутки */
let containerEl: HTMLElement | null = null

/** Привязка слушателя к контейнеру из пропа. Окно слушается всегда —
 * страница может прокручиваться и при контейнерном режиме, тогда линии
 * подсветки и разделы смещаются вместе */
function bindContainer() {
  if (containerEl) containerEl.removeEventListener('scroll', requestSync)
  containerEl = props.container ?? null
  if (containerEl) containerEl.addEventListener('scroll', requestSync, { passive: true })
}

/** Достигнута нижняя кромка прокрутки (документа или контейнера) */
function atBottom(): boolean {
  if (containerEl) return skAnchorAtBottom(containerEl.scrollTop, containerEl.clientHeight, containerEl.scrollHeight)
  return skAnchorAtBottom(window.scrollY, window.innerHeight, document.documentElement.scrollHeight)
}

/** Пересчёт активного раздела: последний, чья верхняя кромка пересекла
 * линию offset от верхней кромки видимой зоны (окна или контейнера) */
function syncActive() {
  if (pinned) return
  const lineTop = containerEl ? containerEl.getBoundingClientRect().top : 0
  let current: string | undefined
  for (const item of props.items) {
    const el = document.getElementById(item.id)
    if (!el) continue
    if (el.getBoundingClientRect().top <= lineTop + props.offset + 1) current = item.id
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
  bindContainer()
  syncActive()
})

// Контейнер приходит пропом (template-ref родителя): элемент может
// появиться уже после монтирования — перепривязываемся на смену
watch(
  () => props.container,
  () => {
    bindContainer()
    void nextTick(requestSync)
  },
)

onBeforeUnmount(() => {
  window.removeEventListener('scroll', requestSync)
  window.removeEventListener('resize', requestSync)
  if (containerEl) containerEl.removeEventListener('scroll', requestSync)
  clearTimeout(unpinTimer)
})

// Состав оглавления изменился — разделы могли добавиться или исчезнуть
watch(
  () => props.items,
  () => {
    void nextTick(requestSync)
  },
)

/** Клик по пункту: активный id сразу, дальше плавная прокрутка по align.
 * Активность пинится на время прокрутки — иначе scroll-spy вернул бы
 * подсветку на промежуточный раздел */
function onItem(e: MouseEvent, item: SkAnchorItem) {
  e.preventDefault() // свою прокрутку делает компонент, нативный прыжок не нужен
  const el = document.getElementById(item.id)
  if (!el) return
  inner.value = item.id
  emit('update:modelValue', item.id)
  emit('select', item)
  pinned = true
  clearTimeout(unpinTimer)
  unpinTimer = setTimeout(unpin, 1600)
  const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
  if (containerEl) {
    const box = containerEl.getBoundingClientRect()
    const top = skAnchorTargetScroll({
      align: props.align,
      offset: props.offset,
      viewportHeight: containerEl.clientHeight,
      targetTop: el.getBoundingClientRect().top - box.top + containerEl.scrollTop,
      targetHeight: el.offsetHeight,
    })
    containerEl.scrollTo({ top, behavior })
    return
  }
  const top = skAnchorTargetScroll({
    align: props.align,
    offset: props.offset,
    viewportHeight: window.innerHeight,
    targetTop: el.getBoundingClientRect().top + window.scrollY,
    targetHeight: el.offsetHeight,
  })
  window.scrollTo({ top, behavior })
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
          :class="skTwMerge(resolved.item.class, isActive(item) ? resolved.itemActive.class : '')"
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
