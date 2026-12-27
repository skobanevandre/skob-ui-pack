<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, useId, useSlots, watch } from 'vue'
import type { SkConfirmDialogPt, SkSeverity } from '../utils/passThrough'
import { resolveConfirmDialogPt } from '../utils/passThrough'
import { useSkLocale } from '../composables/useSkLocale'
import { useSkModalLock } from '../composables/useSkModalLock'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkButton from './button.vue'
import SkIcon from './icon.vue'

/**
 * SkConfirmDialog — модальный диалог подтверждения действия.
 * Заменяет нативный confirm(): заголовок, сообщение (проп или слот) и
 * две кнопки — отмена (secondary) и подтверждение (severity; для
 * деструктивных действий — error).
 * Нажатие подтверждения диалог не закрывает: действие часто асинхронное,
 * когда его снимать — решаете вы, закрыв v-model в обработчике confirm.
 * Отменяют диалог кнопка отмены, крестик, Escape и клик по затемнению
 * (последнее — если не отключён проп closeOnBackdrop).
 * Панель телепортируется в body: затемнение слоем 7990, панель 8000 —
 * выше шапки приложения, ниже тостера (9990), поэтому тосты видны
 * поверх диалога. Панель анимируется только transform (scale),
 * затемнение — фейдом.
 * Диалог ловит фокус: при открытии он уходит в кнопку отмены (безопасное
 * действие), Tab ходит по кругу внутри панели, при закрытии фокус
 * возвращается на элемент, открывший диалог. Открытые диалоги образуют
 * стек: Escape закрывает только верхний. Пока открыт хотя бы один диалог,
 * прокрутка страницы под ним заблокирована — замок общий со всеми модалками
 * пака (useSkModalLock) и снимается закрытием последнего. Панель —
 * alertdialog с aria-modal: скринридер объявляет заголовок и сообщение
 * как оповещение.
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Открыт ли диалог */
  modelValue?: boolean
  /** Заголовок; пустая строка убирает заголовок и aria-labelledby; по умолчанию — словарь локали */
  title?: string
  /** Текст сообщения; слот перекрывает его */
  message?: string
  /** Текст кнопки подтверждения; по умолчанию — словарь локали */
  confirmText?: string
  /** Текст кнопки отмены; по умолчанию — словарь локали */
  cancelText?: string
  /** Смысл кнопки подтверждения — severity SkButton */
  severity?: SkSeverity
  /** Крестик закрытия в углу панели */
  closable?: boolean
  /** Клик по затемнению отменяет диалог */
  closeOnBackdrop?: boolean
  /** Секции { class, style } поверх шкурки; секция дополняет строку по умолчанию, конфликты классов разрешает tailwind-merge */
  pt?: SkConfirmDialogPt
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: false,
  title: undefined,
  message: undefined,
  confirmText: undefined,
  cancelText: undefined,
  severity: 'default',
  closable: true,
  closeOnBackdrop: true,
  pt: undefined,
})

/* ── Локаль: словарные дефолты заголовка и кнопок ── */

const { dict } = useSkLocale()

/** Заголовок: проп или словарный дефолт; пустая строка по-прежнему убирает заголовок */
const titleText = computed(() => props.title ?? dict.value.confirmDialog.title)

const emit = defineEmits<{
  /** Диалог просит закрыться: отмена, крестик, Escape или клик по затемнению */
  (e: 'update:modelValue', value: boolean): void
  /** Нажато подтверждение; диалог не закрывается сам — закройте его из обработчика */
  (e: 'confirm'): void
}>()

/** Шкурка: пресет + тема + pt (кнопочные секции уходят во внутренние SkButton) */
const resolved = computed(() => resolveConfirmDialogPt(props.pt))

/** id заголовка и сообщения для aria-labelledby / aria-describedby */
const titleId = useId()
const messageId = useId()

const slots = useSlots()

/** Есть ли сообщение: проп message или содержимое слота */
const hasMessage = computed(() => Boolean(props.message) || Boolean(slots.default))

/** Отмена: диалог просит закрыться */
const cancel = () => {
  emit('update:modelValue', false)
}

/** Замок прокрутки фона: счётчик общий со всеми модалками пака */
const { lock, unlock } = useSkModalLock()

/** Клик по затемнению — отмена, если она разрешена пропом */
const onBackdropClick = () => {
  if (props.closeOnBackdrop) cancel()
}

/** Панель — внутри неё ходит фокус и ловится клавиатура */
const panelRef = ref<HTMLElement | null>(null)

/** Фокусируемые элементы панели в порядке DOM */
const focusables = (): HTMLElement[] =>
  panelRef.value
    ? Array.from(
        panelRef.value.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      )
    : []

/** Кнопка отмены: получает фокус при открытии */
const cancelButtonRef = ref<{ $el?: HTMLButtonElement } | null>(null)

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

/** Клавиатура в панели: Escape отменяет верхний диалог стека, Tab ходит по кругу */
const onKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') {
    event.preventDefault()
    if (dialogStack[dialogStack.length - 1] === cancel) cancel()
  } else if (event.key === 'Tab') {
    trapTab(event)
  }
}

/** Куда вернуть фокус при закрытии */
let opener: HTMLElement | null = null

/** Убирает диалог из стека открытых и снимает замок, если он был поставлен */
const unregister = () => {
  const index = dialogStack.indexOf(cancel)
  if (index === -1) return
  dialogStack.splice(index, 1)
  unlock()
}

/** Открытие: в стек, замок на прокрутку фона, фокус — в кнопку отмены */
const activate = () => {
  dialogStack.push(cancel)
  lock()
  opener = document.activeElement as HTMLElement | null
  nextTick(() => cancelButtonRef.value?.$el?.focus())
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
    <!-- Затемнение: фейд, клик по нему — отмена -->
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
      <!-- Панель: scale-анимация; обёртка-центровщик — служебная, вне pt -->
      <div v-if="modelValue" :class="resolved.wrapper.class">
        <div
          ref="panelRef"
          role="alertdialog"
          aria-modal="true"
          :aria-labelledby="titleText ? titleId : undefined"
          :aria-describedby="hasMessage ? messageId : undefined"
          :class="resolved.panel.class"
          :style="resolved.panel.style"
          @keydown="onKeydown"
        >
          <h3
            v-if="titleText"
            :id="titleId"
            :class="resolved.title.class"
            :style="resolved.title.style"
          >
            {{ titleText }}
          </h3>
          <button
            v-if="closable"
            type="button"
            :aria-label="dict.common.close"
            :class="resolved.close.class"
            :style="resolved.close.style"
            @click="cancel"
          >
            <SkIcon name="close" />
          </button>
          <div
            v-if="hasMessage"
            :id="messageId"
            :class="resolved.message.class"
            :style="resolved.message.style"
          >
            <slot>{{ message }}</slot>
          </div>
          <div :class="resolved.footer.class" :style="resolved.footer.style">
            <SkButton
              ref="cancelButtonRef"
              severity="secondary"
              :pt="resolved.cancelButton"
              @click="cancel"
            >
              {{ cancelText ?? dict.confirmDialog.cancel }}
            </SkButton>
            <SkButton
              :severity="severity"
              :pt="resolved.confirmButton"
              @click="emit('confirm')"
            >
              {{ confirmText ?? dict.confirmDialog.confirm }}
            </SkButton>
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
 * Блок ниже setup: ESLint import/first требует импорты в начале модуля.
 */
const dialogStack: (() => void)[] = []
</script>
