<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, useSlots, watch } from 'vue'
import type { SkPopoverPt } from '../utils/passThrough'
import { resolvePopoverPt } from '../utils/passThrough'

/**
 * SkPopover — панель у элемента-триггера по клику.
 * Оборачивает триггер (слот по умолчанию): клик по триггеру открывает панель
 * рядом, клик повторно — закрывает. Содержимое панели — слот content (без
 * него панель не открывается, как text у тултипа). Панель телепортируется в
 * body и позиционируется fixed у триггера — не обрезается overflow родителя.
 * Позиция задаётся пропом position (bottom по умолчанию). Escape закрывает
 * открытую панель (слушатель на window — фокус может быть внутри панели),
 * клик вне триггера и панели — тоже закрывает. Анимация только transform
 * (translate + scale), фон панели сплошной. Панель — role="dialog",
 * триггер ссылается на неё через aria-expanded/aria-controls. Слой z-[9985]:
 * выше тултипа (9980), ниже тостера (9990). Программное управление — через
 * ref на компонент, exposed-методы open(), close() и toggle(): открытие
 * уважает disabled и наличие слота content, close() закрывает панель и
 * снимает слушатели так же, как клик мимо или Escape.
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Сторона, с которой панель появляется у триггера */
  position?: 'top' | 'bottom' | 'left' | 'right'
  /** Отключённый поповер: триггер не реагирует, открытая панель закрывается */
  disabled?: boolean
  /** Доступное имя панели (aria-label); пустое — атрибут не ставится */
  label?: string
  /** Секции { class, style } поверх шкурки; секция дополняет строку по умолчанию, конфликты классов разрешает tailwind-merge */
  pt?: SkPopoverPt
}

const props = withDefaults(defineProps<Props>(), {
  position: 'bottom',
  disabled: false,
  label: '',
  pt: undefined,
})

const slots = useSlots()

/** Уникальный id панели для aria-controls триггера */
const popoverId = useId()

/** Есть ли содержимое: слот content непуст */
const hasContent = computed(() => Boolean(slots.content))

const resolved = computed(() => resolvePopoverPt({ position: props.position }, props.pt))

/** Обёртка-триггер: источник событий и точка отсчёта для панели */
const triggerRef = ref<HTMLElement | null>(null)

/** Панель — из Teleport, тот же узел, что в DOM (для клика вне и измерения) */
const panelRef = ref<HTMLElement | null>(null)

/** Панель открыта */
const open = ref(false)

/** Координаты панели в fixed-пространстве; пересчитываются при открытии и на scroll/resize */
const coords = ref<{ x: number; y: number }>({ x: 0, y: 0 })

let ensureListenersAttached = false
const ensureListeners = () => {
  if (ensureListenersAttached) return
  ensureListenersAttached = true
  window.addEventListener('scroll', measure, true)
  window.addEventListener('resize', measure)
}
const removeListeners = () => {
  if (!ensureListenersAttached) return
  ensureListenersAttached = false
  window.removeEventListener('scroll', measure, true)
  window.removeEventListener('resize', measure)
}

/** Смещения панели: x/y — доля триггера (точка крепления), ox/oy — доля панели (центрирование), gx/gy — пиксельный зазор */
const placement = computed(() => {
  const pos = props.position
  if (pos === 'bottom') return { x: 0.5, y: 1, ox: -50, oy: 0, gx: 0, gy: 8 }
  if (pos === 'top') return { x: 0.5, y: 0, ox: -50, oy: -100, gx: 0, gy: -8 }
  if (pos === 'left') return { x: 0, y: 0.5, ox: -100, oy: -50, gx: -8, gy: 0 }
  // right
  return { x: 1, y: 0.5, ox: 0, oy: -50, gx: 8, gy: 0 }
})

/** Измерить триггер и панель и положить fixed-координаты, прижимая к экрану */
const measure = () => {
  const el = triggerRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const p = placement.value
  const left = rect.left + rect.width * p.x
  const top = rect.top + rect.height * p.y
  const vw = window.innerWidth
  const vh = window.innerHeight
  let pw = 360
  let ph = 240
  const panel = panelRef.value
  if (panel) {
    // offsetWidth/offsetHeight — размеры раскладки без transform: панель
    // меряется честно даже в момент scale-анимации появления
    pw = panel.offsetWidth
    ph = panel.offsetHeight
  }
  let x = left + (p.ox / 100) * pw + p.gx
  let y = top + (p.oy / 100) * ph + p.gy
  x = Math.max(8, Math.min(x, vw - pw - 8))
  y = Math.max(8, Math.min(y, vh - ph - 8))
  coords.value = { x, y }
}

const close = () => {
  open.value = false
  removeListeners()
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('mousedown', onOutsideMousedown)
}

const openNow = () => {
  if (props.disabled || !hasContent.value) return
  open.value = true
  nextTick(() => {
    measure()
    ensureListeners()
    window.addEventListener('keydown', onKeydown)
    window.addEventListener('mousedown', onOutsideMousedown)
  })
}

const toggle = () => {
  if (open.value) {
    close()
  } else {
    openNow()
  }
}

/** Наружу (ref на компонент): open/close/toggle через внутренние обработчики */
defineExpose({ open: openNow, close, toggle })

/** Клавиатура: Escape закрывает открытую панель (слушатель на window) */
const onKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape' && open.value) {
    event.preventDefault()
    close()
  }
}

/** Клик вне триггера и панели — закрыть */
const onOutsideMousedown = (event: MouseEvent) => {
  const t = triggerRef.value
  const p = panelRef.value
  if (!t || !p) return
  const target = event.target
  if (!(target instanceof Node)) return
  if (t.contains(target) || p.contains(target)) return
  close()
}

watch(
  () => props.disabled,
  (disabled) => {
    if (disabled) close()
  },
)

onBeforeUnmount(() => {
  close()
})
</script>

<template>
  <span
    ref="triggerRef"
    :aria-expanded="open"
    :aria-controls="open ? popoverId : undefined"
    :class="resolved.root.class"
    :style="resolved.root.style"
    @click="toggle"
    @keydown="onKeydown"
  >
    <slot />
    <Teleport to="body" :disabled="!open">
      <Transition
        :enter-active-class="resolved.transition.enterActive"
        :enter-from-class="resolved.transition.enterFrom"
        :enter-to-class="resolved.transition.enterTo"
        :leave-active-class="resolved.transition.leaveActive"
        :leave-from-class="resolved.transition.leaveFrom"
        :leave-to-class="resolved.transition.leaveTo"
      >
        <div
          v-if="open && hasContent"
          :id="popoverId"
          ref="panelRef"
          role="dialog"
          aria-modal="false"
          :aria-label="label || undefined"
          :style="{ position: 'fixed', left: `${coords.x}px`, top: `${coords.y}px` }"
          :class="resolved.panel.class"
        >
          <div :class="resolved.content.class" :style="resolved.content.style">
            <slot name="content" />
          </div>
          <span aria-hidden="true" :class="resolved.arrow.class" />
        </div>
      </Transition>
    </Teleport>
  </span>
</template>