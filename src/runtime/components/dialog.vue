<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, useId, watch } from 'vue'
import type { SkDialogPt } from '../utils/passThrough'
import { resolveDialogPt } from '../utils/passThrough'
import { useSkLocale } from '../composables/useSkLocale'
import { useSkModalLock } from '../composables/useSkModalLock'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'

/**
 * SkDialog — модальный диалог произвольного содержимого.
 * Появляется поверх страницы с затемнением и принимает любой контент в
 * слот по умолчанию: формы, тексты, таблицы. Шапка с заголовком и крестиком
 * закреплена сверху, а область контента скроллится, если содержимое не
 * влезает во вьюпорт. Опциональный слот #footer рисуется под областью
 * контента, вне скролла, — для закреплённых кнопок действий.
 * Клик по затемнению диалог не закрывает — закрытие всегда явное: крестик,
 * Escape или ваш код через v-model.
 * Панель телепортируется в body: затемнение слоем 7990, панель 8000 —
 * выше шапки приложения, ниже тостера (9990), поэтому тосты видны
 * поверх диалога. Панель анимируется только transform (scale),
 * затемнение — фейдом.
 * Диалог ловит фокус: при открытии он уходит в первый фокусируемый элемент
 * контента, а если таких нет — в саму панель. Tab и Shift+Tab ходят по
 * кругу внутри панели, при закрытии фокус возвращается на элемент,
 * открывший диалог. Открытые диалоги образуют стек: Escape закрывает
 * только верхний. Пока открыт хотя бы один диалог, прокрутка страницы под
 * ним заблокирована — замок общий со всеми модалками пака (useSkModalLock)
 * и снимается закрытием последнего. Панель — role="dialog" с aria-modal
 * и связью заголовка через aria-labelledby.
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Открыт ли диалог */
  modelValue?: boolean
  /** Заголовок; пустая строка убирает заголовок и aria-labelledby */
  title?: string
  /** Крестик закрытия в углу панели */
  showClose?: boolean
  /** Класс ширины панели (Tailwind): подставляется в секцию panel после пресета */
  maxWidth?: string
  /** Секции { class, style } поверх шкурки; секция дополняет строку по умолчанию, конфликты классов разрешает tailwind-merge */
  pt?: SkDialogPt
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: false,
  title: '',
  showClose: true,
  maxWidth: 'max-w-2xl',
  pt: undefined,
})

const emit = defineEmits<{
  /** Диалог просит закрыться: крестик или Escape */
  (e: 'update:modelValue', value: boolean): void
}>()

/** Шкурка: пресет + ширина из пропа + тема + pt */
const resolved = computed(() => resolveDialogPt(props.pt, props.maxWidth))

/** Локаль: aria-метка крестика закрытия */
const { dict } = useSkLocale()

/** id заголовка для aria-labelledby */
const titleId = useId()

/** Крестик: диалог просит закрыться */
const close = () => {
  emit('update:modelValue', false)
}

/** Замок прокрутки фона: счётчик общий со всеми модалками пака */
const { lock, unlock } = useSkModalLock()

/** Панель — внутри неё ходит фокус и ловится клавиатура */
const panelRef = ref<HTMLElement | null>(null)

/** Фокусируемые элементы панели в порядке DOM */
const focusables = (): HTMLElement[] =>
  panelRef.value
    ? Array.from(
        panelRef.value.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]):not([readonly]), select:not([disabled]), textarea:not([disabled]):not([readonly]), [tabindex]:not([tabindex="-1"])',
        ),
      )
    : []

/** Обёртка контента — scope начального фокуса: крестик шапки в него не попадает */
const contentRef = ref<HTMLElement | null>(null)

/** Фокусируемые внутри контента (крестик шапки не кандидат) */
const contentFocusables = (): HTMLElement[] =>
  contentRef.value
    ? Array.from(
        contentRef.value.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]):not([readonly]), select:not([disabled]), textarea:not([disabled]):not([readonly]), [tabindex]:not([tabindex="-1"])',
        ),
      )
    : []

/** Фокус в первый фокусируемый элемент контента; если таких нет — в панель */
const focusFirstElement = () => {
  nextTick(() => {
    const first = contentFocusables()[0]
    if (first) {
      first.focus()
    } else {
      panelRef.value?.focus()
    }
  })
}

/** Tab не выпускает фокус из диалога (Shift+Tab — в обратную сторону) */
const trapTab = (event: KeyboardEvent) => {
  const elements = focusables()
  if (elements.length === 0) return
  const first = elements[0]!
  const last = elements[elements.length - 1]!
  const active = document.activeElement as HTMLElement | null
  const outside = !active || !elements.includes(active)
  if (event.shiftKey && (active === first || outside)) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && (active === last || outside)) {
    event.preventDefault()
    first.focus()
  }
}

/** Клавиатура в панели: Escape закрывает верхний диалог стека, Tab ходит по кругу */
const onKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') {
    event.preventDefault()
    if (dialogStack[dialogStack.length - 1] === close) close()
  } else if (event.key === 'Tab') {
    trapTab(event)
  }
}

/** Клик по затемнению: диалог не закрывает, но возвращает фокус в панель — клавиатура не теряется */
const onBackdropClick = () => {
  panelRef.value?.focus()
}

/** Куда вернуть фокус при закрытии */
let opener: HTMLElement | null = null

/** Убирает диалог из стека открытых и снимает замок, если он был поставлен */
const unregister = () => {
  const index = dialogStack.indexOf(close)
  if (index === -1) return
  dialogStack.splice(index, 1)
  unlock()
}

/** Открытие: в стек, замок на прокрутку фона, фокус — в панель */
const activate = () => {
  dialogStack.push(close)
  lock()
  opener = document.activeElement as HTMLElement | null
  focusFirstElement()
}

watch(
  () => props.modelValue,
  (isOpen, was) => {
    if (isOpen === was) return
    if (isOpen) {
      activate()
    } else {
      unregister()
      opener?.focus()
      opener = null
    }
  },
)

onMounted(() => {
  if (props.modelValue) activate()
})

onUnmounted(unregister)
</script>

<template>
  <Teleport to="body">
    <!-- Затемнение: фейд; клик по нему диалог не закрывает -->
    <Transition
      :enter-active-class="resolved.transition.backdrop.enterActive"
      :enter-from-class="resolved.transition.backdrop.enterFrom"
      :enter-to-class="resolved.transition.backdrop.enterTo"
      :leave-active-class="resolved.transition.backdrop.leaveActive"
      :leave-from-class="resolved.transition.backdrop.leaveFrom"
      :leave-to-class="resolved.transition.backdrop.leaveTo"
    >
      <div
        v-if="modelValue"
        aria-hidden="true"
        :class="resolved.backdrop.class"
        :style="resolved.backdrop.style"
        @click="onBackdropClick"
      />
    </Transition>

    <!-- Панель: scale-анимация; обёртка-центровщик — служебная, вне pt -->
    <Transition
      :enter-active-class="resolved.transition.panel.enterActive"
      :enter-from-class="resolved.transition.panel.enterFrom"
      :enter-to-class="resolved.transition.panel.enterTo"
      :leave-active-class="resolved.transition.panel.leaveActive"
      :leave-from-class="resolved.transition.panel.leaveFrom"
      :leave-to-class="resolved.transition.panel.leaveTo"
    >
      <div v-if="modelValue" :class="resolved.wrapper.class">
        <div
          ref="panelRef"
          role="dialog"
          aria-modal="true"
          tabindex="-1"
          :aria-labelledby="title ? titleId : undefined"
          :class="resolved.panel.class"
          :style="resolved.panel.style"
          @keydown="onKeydown"
        >
          <h3
            v-if="title"
            :id="titleId"
            :class="resolved.title.class"
            :style="resolved.title.style"
          >
            {{ title }}
          </h3>
          <button
            v-if="showClose"
            type="button"
            :aria-label="dict.common.close"
            :class="resolved.close.class"
            :style="resolved.close.style"
            @click="close"
          >
            <SkIcon name="close" />
          </button>
          <div ref="contentRef" :class="resolved.content.class" :style="resolved.content.style">
            <slot />
          </div>
          <div v-if="$slots.footer" :class="resolved.footer.class" :style="resolved.footer.style">
            <slot name="footer" />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
<script lang="ts">
/**
 * Стек открытых диалогов (общий для всех экземпляров компонента):
 * Escape закрывает только верхний диалог, а не все открытые разом.
 * Обработчик клавиш висит на панели (не на document), поэтому вложенные
 * диалоги разных компонентов (Dialog и ConfirmDialog) не закрываются
 * одним Escape дважды: клавиатуру ловит панель, у которой сейчас фокус.
 * Блок ниже setup: ESLint import/first требует импорты в начале модуля.
 */
const dialogStack: (() => void)[] = []
</script>
