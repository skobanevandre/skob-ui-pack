<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, useId, watch } from 'vue'
import type { SkDropdownMenuItem, SkDropdownMenuPt } from '../utils/passThrough'
import { useSkSkin } from '../composables/useSkSkin'
import { resolveDropdownMenuItem, resolveDropdownMenuPt } from '../utils/passThrough'
import { useSkLocale } from '../composables/useSkLocale'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'
const skin = computed(() => useSkSkin().dropdownMenu)

/**
 * SkDropdownMenu — выпадающее меню действий над объектом.
 * Триггер — слот по умолчанию (кнопка потребителя, например SkButton);
 * без слота рисуется встроенная икон-кнопка с многоточием. Клик по триггеру
 * открывает панель с пунктами из пропа items, повторный клик и клик вне
 * триггера и панели закрывают её. Панель телепортируется в body и
 * позиционируется fixed под триггером: не клипается overflow-контейнерами,
 * при нехватке места снизу открывается вверх, держится у триггера на
 * scroll/resize. Проп visibleItems ограничивает высоту панели: видно
 * столько пунктов, сколько задано (разделитель считается строкой наравне
 * с пунктами), остальное скроллится внутри; без пропа потолка нет.
 * Слой z-[9985]: выше диалогов (7990/8000) — меню работает
 * и внутри них, ниже тостера (9990).
 * Пункт — данные: label, иконка из реестра SkIcon, value (identity события
 * select; по умолчанию label), disabled, danger (разрушительное действие
 * красным) и separator (линия-разделитель вместо пункта). Клик по пункту
 * эмитит select(item) и закрывает панель, возвращая фокус на триггер.
 * Меню ничего не выбирает и состояния не хранит — v-model у него нет;
 * программное управление — через ref на компонент, exposed-методы
 * open(), close() и toggle() (close(refocus) — с необязательным возвратом
 * фокуса на триггер; по умолчанию фокус не переносится).
 * Фокус при открытии уходит в панель: стрелки ходят по включённым пунктам
 * (разделители и disabled пропускаются), Enter активирует, Escape возвращает
 * фокус на триггер, Tab закрывает меню и переводит фокус на следующий
 * элемент формы (Shift+Tab — на предыдущий). Роли: панель role="menu",
 * пункты role="menuitem", разделители role="separator"; обёртка триггера
 * держит aria-expanded/aria-haspopup="menu" (как у Popover — атрибуты
 * на обёртке, потому что при своём триггере компонент не знает, что в слоте).
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Пункты меню; separator рисует линию-разделитель вместо пункта */
  items?: SkDropdownMenuItem[]
  /** Меню отключено: триггер не отвечает, открытая панель закрывается */
  disabled?: boolean
  /** Сколько пунктов видно в панели без прокрутки; разделитель считается строкой наравне с пунктами */
  visibleItems?: number
  /** Секции { class, style } поверх шкурки; секция дополняет строку по умолчанию, конфликты классов разрешает tailwind-merge */
  pt?: SkDropdownMenuPt
}

const props = withDefaults(defineProps<Props>(), {
  items: () => [],
  disabled: false,
  visibleItems: undefined,
  pt: undefined,
})

const emit = defineEmits<{
  /** Активированный пункт — полный объект из items */
  (e: 'select', item: SkDropdownMenuItem): void
}>()

/** Открыто ли меню */
const isOpen = ref(false)

/** Корень: обёртка триггера — точка отсчёта панели и граница клика вне */
const rootRef = ref<HTMLElement | null>(null)
/** Встроенная кнопка триггера; при слоте потребителя остаётся пустой */
const triggerRef = ref<HTMLButtonElement | null>(null)
/** Телепортированная панель */
const panelRef = ref<HTMLElement | null>(null)
/** id панели для aria-controls */
const panelId = useId()

/** Элемент-триггер: встроенная кнопка или первый фокусируемый в обёртке */
const triggerElement = (): HTMLElement | null =>
  triggerRef.value ??
  rootRef.value?.querySelector<HTMLElement>('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])') ??
  null

/** Сборка пресета + pt (пункты собирает resolveDropdownMenuItem) */
const resolved = computed(() => resolveDropdownMenuPt(props.pt))

/** Локаль: aria-метка встроенной икон-кнопки-триггера */
const { dict } = useSkLocale()

/** Пункт целиком: danger красит текстом error, disabled приглушает */
const itemResolved = (item: SkDropdownMenuItem) =>
  resolveDropdownMenuItem({ danger: item.danger, disabled: item.disabled }, props.pt)

/** Ключ пункта в v-for: value, затем label, затем индекс (у разделителей) */
const itemKey = (item: SkDropdownMenuItem, index: number) => String(item.value ?? item.label ?? index)

/** Fixed-позиция панели: считается от триггера при открытии; visibleItems задаёт высоту в строках */
const panelStyle = ref<Record<string, string>>({ top: '-9999px', left: '-9999px' })

/** Ставит панель под триггер, прижимая к краям экрана; при нехватке места снизу — над ним */
const updatePosition = () => {
  const anchor = rootRef.value
  if (!anchor) return
  const rect = anchor.getBoundingClientRect()
  const panelWidth = panelRef.value?.offsetWidth ?? 180
  // Высоту панели берём с учётом лимита visibleItems: замер DOM-высоты до
  // применения inline-maxHeight дал бы натуральную (полную) высоту, и решение
  // «открыть вверх» считалось бы по неверной высоте
  const naturalHeight = panelRef.value?.offsetHeight ?? 0
  const maxHeight = props.visibleItems ? props.visibleItems * 36 + 8 : null
  const panelHeight = maxHeight === null ? naturalHeight : Math.min(naturalHeight, maxHeight)
  const spaceBelow = window.innerHeight - rect.bottom
  const openUp = spaceBelow < panelHeight + 8 && rect.top > panelHeight + 8
  const left = Math.max(8, Math.min(rect.left, window.innerWidth - panelWidth - 8))
  panelStyle.value = {
    top: `${openUp ? rect.top - panelHeight - 4 : rect.bottom + 4}px`,
    left: `${left}px`,
    // Потолок высоты — инлайном на панели: панель телепортируется в body, а
    // секция pt panel дополняет классы пресета, инлайн-стиль доходит
    // при любом pt; overflow даёт скролл внутри панели (в пресете его нет)
    ...(maxHeight === null ? {} : { maxHeight: `${maxHeight}px`, overflowY: 'auto' }),
  }
}

/** Держит панель у триггера на scroll/resize, пока она открыта */
const handleReposition = () => {
  if (isOpen.value) updatePosition()
}

/** Включённые пункты-кнопки панели в порядке DOM */
const enabledItemButtons = (): HTMLButtonElement[] =>
  panelRef.value
    ? Array.from(panelRef.value.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]:not(:disabled)'))
    : []

/** Открывает меню и ставит фокус на первый включённый пункт */
const open = () => {
  if (props.disabled || isOpen.value) return
  isOpen.value = true
  nextTick(() => {
    updatePosition()
    enabledItemButtons()[0]?.focus()
  })
}

/** Закрывает меню; фокус по желанию возвращается на триггер */
const close = (refocus = false) => {
  if (!isOpen.value) return
  isOpen.value = false
  if (refocus) triggerElement()?.focus()
}

/**
 * Фокус на соседний с триггером фокусируемый элемент документа
 * (назад при backward). Скрытые элементы не считаются; закрывающаяся
 * панель исключена, чтобы по Tab не остаться в её пунктах.
 */
const focusNextTabbable = (backward = false) => {
  const trigger = triggerElement()
  if (!trigger) return
  const tabbables = Array.from(
    document.querySelectorAll<HTMLElement>(
      'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter(
    (el) =>
      (el.offsetWidth > 0 || el.offsetHeight > 0 || el === document.activeElement) &&
      !(panelRef.value?.contains(el) ?? false),
  )
  const index = tabbables.indexOf(trigger)
  if (index === -1) {
    trigger.focus()
    return
  }
  const neighbor = backward ? tabbables[index - 1] : tabbables[index + 1]
  if (neighbor) neighbor.focus()
  else trigger.focus()
}

/** Клик по триггеру (своему или встроенному) */
const toggle = () => {
  if (props.disabled) return
  if (isOpen.value) close(true)
  else open()
}

/** Наружу (ref на компонент): open/close/toggle через внутренние обработчики */
defineExpose({ open, close, toggle })

/** Активация пункта: событие с полным объектом и закрытие с возвратом фокуса */
const selectItem = (item: SkDropdownMenuItem) => {
  if (item.disabled) return
  emit('select', item)
  close(true)
}

/** Клавиатура на триггере: стрелки открывают меню */
const onTriggerKeydown = (event: KeyboardEvent) => {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    open()
  }
}

/** Клавиатура в панели: ход по включённым пунктам, Escape — закрыть, Tab — закрыть и уйти по форме */
const onPanelKeydown = (event: KeyboardEvent) => {
  const buttons = enabledItemButtons()
  const current = buttons.findIndex((b) => b === document.activeElement)
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    buttons[current + 1 < buttons.length ? current + 1 : 0]?.focus()
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    buttons[current - 1 >= 0 ? current - 1 : buttons.length - 1]?.focus()
  } else if (event.key === 'Home') {
    event.preventDefault()
    buttons[0]?.focus()
  } else if (event.key === 'End') {
    event.preventDefault()
    buttons[buttons.length - 1]?.focus()
  } else if (event.key === 'Escape') {
    close(true)
  } else if (event.key === 'Tab') {
    // Tab — закрытие меню и переход к соседу триггера по форме, как у SkSelect
    event.preventDefault()
    close()
    focusNextTabbable(event.shiftKey)
  }
}

/** Клик вне триггера и панели закрывает меню */
const handleClickOutside = (event: MouseEvent) => {
  const target = event.target as Node
  if (rootRef.value?.contains(target)) return
  if (panelRef.value?.contains(target)) return
  close()
}

watch(
  () => props.disabled,
  (disabled) => {
    if (disabled) close()
  },
)

onMounted(() => {
  document.addEventListener('click', handleClickOutside)
  window.addEventListener('resize', handleReposition)
  document.addEventListener('scroll', handleReposition, true)
})

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)
  document.removeEventListener('resize', handleReposition)
  document.removeEventListener('scroll', handleReposition, true)
})
</script>

<template>
  <span
    ref="rootRef"
    :aria-controls="isOpen ? panelId : undefined"
    :aria-expanded="isOpen"
    aria-haspopup="menu"
    :class="resolved.root.class"
    :style="resolved.root.style"
    v-bind="$attrs"
    @click="toggle"
    @keydown="onTriggerKeydown"
  >
    <!-- Свой триггер потребителя; без него — встроенная икон-кнопка с многоточием -->
    <slot>
      <button
        ref="triggerRef"
        type="button"
        :aria-label="dict.dropdownMenu.aria"
        :class="resolved.trigger.class"
        :style="resolved.trigger.style"
        :disabled="disabled"
      >
        <SkIcon name="ellipsisVertical" />
      </button>
    </slot>

    <Teleport to="body">
      <Transition
        :enter-active-class="skin.transition.enterActive"
        :enter-from-class="skin.transition.enterFrom"
        :enter-to-class="skin.transition.enterTo"
        :leave-active-class="skin.transition.leaveActive"
        :leave-from-class="skin.transition.leaveFrom"
        :leave-to-class="skin.transition.leaveTo"
      >
        <div
          v-if="isOpen"
          :id="panelId"
          ref="panelRef"
          role="menu"
          :class="resolved.panel.class"
          :style="[{ ...panelStyle }, resolved.panel.style]"
          @keydown="onPanelKeydown"
        >
          <template v-for="(item, index) in items" :key="itemKey(item, index)">
            <div
              v-if="item.separator"
              role="separator"
              :class="resolved.separator.class"
              :style="resolved.separator.style"
            />
            <button
              v-else
              type="button"
              role="menuitem"
              :aria-disabled="item.disabled || undefined"
              :disabled="item.disabled"
              :class="itemResolved(item).class"
              :style="itemResolved(item).style"
              @click="selectItem(item)"
            >
              <SkIcon
                v-if="item.icon"
                :name="item.icon"
                :class="resolved.itemIcon.class"
                :style="resolved.itemIcon.style"
              />
              <span :class="resolved.itemLabel.class" :style="resolved.itemLabel.style">{{ item.label }}</span>
            </button>
          </template>
        </div>
      </Transition>
    </Teleport>
  </span>
</template>
