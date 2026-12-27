<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, useSlots, watch } from 'vue'
import type { SkTooltipPt } from '../utils/passThrough'
import { resolveTooltipPt } from '../utils/passThrough'

/**
 * SkTooltip — всплывающая подсказка у элемента-триггера.
 * Оборачивает триггер (слот по умолчанию): на hover и фокус триггера
 * панель появляется рядом, на mouseleave/focusout — уходит. Текст панели —
 * проп text, либо слот message (перекрывает text). Панель телепортируется
 * в body и позиционируется fixed у триггера — не обрезается overflow
 * родителя. Позиция задаётся пропом position (top по умолчанию). Задержка
 * показа — delay (мс). Escape закрывает открытую панель. Анимация только
 * transform (translate + scale), фон панели сплошной. Панель — role
 * ="tooltip", триггер ссылается на неё через aria-describedby.
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Текст подсказки; пустой — панель не показывается */
  text?: string
  /** Сторона, с которой панель появляется у триггера */
  position?: 'top' | 'bottom' | 'left' | 'right'
  /** Задержка показа в миллисекундах */
  delay?: number
  /** Отключённая подсказка: триггер не реагирует */
  disabled?: boolean
  /** Секции { class, style } поверх шкурки; секция дополняет строку по умолчанию, конфликты классов разрешает tailwind-merge */
  pt?: SkTooltipPt
}

const props = withDefaults(defineProps<Props>(), {
  text: '',
  position: 'top',
  delay: 300,
  disabled: false,
  pt: undefined,
})

const slots = useSlots()

/** Уникальный id панели для aria-describedby триггера */
const tooltipId = useId()

/** Есть ли содержимое: проп text или слот message */
const hasContent = computed(() => Boolean(props.text) || Boolean(slots.message))

const resolved = computed(() => resolveTooltipPt({ position: props.position }, props.pt))

/** Обёртка-триггер: источник событий и точка отсчёта для панели */
const triggerRef = ref<HTMLElement | null>(null)

/** Панель — из Teleport, тот же узел, что в DOM (для измерения) */
const panelRef = ref<HTMLElement | null>(null)

/** Панель открыта */
const open = ref(false)

/** Координаты панели в fixed-пространстве; пересчитываются при открытии и на scroll/resize */
const coords = ref<{ x: number; y: number }>({ x: 0, y: 0 })

let showTimer: ReturnType<typeof setTimeout> | undefined

const clearShowTimer = () => {
  clearTimeout(showTimer)
  showTimer = undefined
}

const listenersAttached = ref(false)
const ensureListeners = () => {
  if (listenersAttached.value) return
  listenersAttached.value = true
  window.addEventListener('scroll', measure, true)
  window.addEventListener('resize', measure)
}
const removeListeners = () => {
  if (!listenersAttached.value) return
  listenersAttached.value = false
  window.removeEventListener('scroll', measure, true)
  window.removeEventListener('resize', measure)
}

/** Смещения панели: x/y — доля триггера (точка крепления), ox/oy — доля панели (центрирование), gx/gy — пиксельный зазор */
const placement = computed(() => {
  const pos = props.position
  if (pos === 'bottom') return { x: 0.5, y: 1, ox: -50, oy: 0, gx: 0, gy: 8 }
  if (pos === 'left') return { x: 0, y: 0.5, ox: -100, oy: -50, gx: -8, gy: 0 }
  if (pos === 'right') return { x: 1, y: 0.5, ox: 0, oy: -50, gx: 8, gy: 0 }
  // top
  return { x: 0.5, y: 0, ox: -50, oy: -100, gx: 0, gy: -8 }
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
  // Реальные размеры панели: ширина зависит от текста; offsetWidth/
  // offsetHeight — размеры раскладки, transform-анимация их не занижает
  let pw = 240
  let ph = 48
  const panel = panelRef.value
  if (panel) {
    pw = panel.offsetWidth
    ph = panel.offsetHeight
  }
  let x = left + (p.ox / 100) * pw + p.gx
  let y = top + (p.oy / 100) * ph + p.gy
  x = Math.max(8, Math.min(x, vw - pw - 8))
  y = Math.max(8, Math.min(y, vh - ph - 8))
  coords.value = { x, y }
}

const showSoon = () => {
  if (props.disabled || !hasContent.value) return
  clearShowTimer()
  showTimer = setTimeout(() => {
    open.value = true
    nextTick(() => {
      measure()
      ensureListeners()
    })
  }, props.delay)
}

const hideNow = () => {
  clearShowTimer()
  open.value = false
  removeListeners()
}

/** Клавиатура: Escape закрывает открытую панель */
const onKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape' && open.value) {
    event.preventDefault()
    hideNow()
  }
}

watch(
  () => props.disabled,
  (disabled) => {
    if (disabled) hideNow()
  },
)

onBeforeUnmount(() => {
  hideNow()
})
</script>

<template>
  <span
    ref="triggerRef"
    :aria-describedby="open && hasContent ? tooltipId : undefined"
    :class="resolved.root.class"
    :style="resolved.root.style"
    @mouseenter="showSoon"
    @mouseleave="hideNow"
    @focusin="showSoon"
    @focusout="hideNow"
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
          :id="tooltipId"
          ref="panelRef"
          role="tooltip"
          :style="{ position: 'fixed', left: `${coords.x}px`, top: `${coords.y}px` }"
          :class="resolved.panel.class"
        >
          <slot name="message">
            <span :class="resolved.message.class" :style="resolved.message.style">{{ text }}</span>
          </slot>
          <span aria-hidden="true" :class="resolved.arrow.class" />
        </div>
      </Transition>
    </Teleport>
  </span>
</template>