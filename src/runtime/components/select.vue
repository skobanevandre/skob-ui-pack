<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, useId } from 'vue'
import type { SkLabelPosition, SkSelectOption, SkSelectPt } from '../utils/passThrough'
import { useSkSkin } from '../composables/useSkSkin'
import { resolveSelectOption, resolveSelectPt } from '../utils/passThrough'
import { useSkLocale } from '../composables/useSkLocale'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'
const skin = computed(() => useSkSkin().select)

/**
 * SkSelect — выпадающий выбор из списка.
 * По умолчанию выбирается одно значение. Проп multiple включает мульти-режим:
 * v-model становится массивом, клик по опции переключает её и не закрывает
 * панель, выбранные значения показываются чипсами с крестиком в триггере.
 * Пункт null-label в мульти-режиме очищает весь выбор.
 * Триггер — настоящая кнопка в стиле поля; панель телепортируется в body
 * и позиционируется fixed по координатам триггера: не клипается
 * overflow-контейнерами, при нехватке места снизу открывается вверх,
 * держится у триггера на scroll/resize.
 * Фокус при открытии уходит в панель: стрелки ходят по опциям,
 * Enter выбирает, Escape возвращает фокус на триггер, Tab закрывает
 * список и переводит фокус на следующий элемент формы (Shift+Tab — на
 * предыдущий).
 * Подпись — проп label или слот (слот перекрывает проп); связана с
 * триггером через aria-labelledby, так что доступное имя кнопки —
 * подпись поля, а не выбранное значение.
 */
defineOptions({ inheritAttrs: false })

/** Значение: одиночное или массив в мульти-режиме */
type SkSelectValue = string | number | null | (string | number)[]

interface Props {
  /** Текущее значение; в мульти-режиме — массив значений */
  modelValue?: SkSelectValue
  /** Мульти-режим: несколько значений, панель не закрывается по выбору */
  multiple?: boolean
  /** Список опций: строки и числа (строка/число — сразу подпись и значение) или любые объекты — поля для показа и значения выбирают optionLabel и optionValue */
  options?: (object | string | number)[]
  /** Поле объекта опции, которое показывать в списке и на триггере */
  optionLabel?: string
  /** Поле объекта опции, которое отдавать в v-model */
  optionValue?: string
  /** Первый пункт списка с обнуляющим значением; показывает эту строку */
  nullLabel?: string
  /** Значение null-пункта; по умолчанию null */
  nullValue?: string | number | null
  /** Сколько пунктов видно в панели без прокрутки */
  visibleItems?: number
  /** Текст, когда значение не выбрано */
  placeholder?: string
  /** Подпись строкой; слот перекрывает её */
  label?: string
  /** Где подпись: справа, слева, сверху или снизу */
  labelPosition?: SkLabelPosition
  /** Триггер и строка растягиваются на всю ширину обрамляющего блока */
  stretch?: boolean
  /** Крестик обнуления: при выбранном значении очищает выбор */
  clearable?: boolean
  /** Отключено: приглушено и не отвечает */
  disabled?: boolean
  /** Секции { class, style } поверх шкурки; секция дополняет строку по умолчанию, конфликты классов разрешает tailwind-merge */
  pt?: SkSelectPt
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: null,
  multiple: false,
  options: () => [],
  optionLabel: 'label',
  optionValue: 'value',
  nullLabel: undefined,
  nullValue: null,
  visibleItems: undefined,
  placeholder: undefined,
  label: undefined,
  labelPosition: 'right',
  stretch: false,
  clearable: false,
  disabled: false,
  pt: undefined,
})

const emit = defineEmits<{
  /** Новое выбранное значение; в мульти-режиме — массив */
  (e: 'update:modelValue', value: SkSelectValue): void
}>()

/* ── Локаль: запасной текст триггера и aria-метки крестиков ── */

const { dict } = useSkLocale()

/** Ровный список опций: null-пункт (если задан nullLabel) + опции из массива */
const list = computed<SkSelectOption[]>(() => {
  const mapped = props.options.map((option) => {
    // Строка/число — сразу подпись и значение (манифест обещает оба вида)
    if (typeof option === 'string' || typeof option === 'number') {
      return { label: String(option), value: option }
    }
    const record = option as Record<string, unknown>
    return {
      label: String(record[props.optionLabel] ?? ''),
      value: record[props.optionValue] as string | number | null,
    }
  })
  return props.nullLabel !== undefined
    ? [{ label: props.nullLabel, value: props.nullValue }, ...mapped]
    : mapped
})

/** Массив значений в мульти-режиме (в одиночном — пустой) */
const valueArray = computed<(string | number)[]>(() => {
  if (!props.multiple || !Array.isArray(props.modelValue)) return []
  return props.modelValue.filter((v): v is string | number => v !== null)
})

/** Это null-пункт (пункт «Все»)? */
const isNullItem = (value: string | number | null) =>
  props.nullLabel !== undefined && value === props.nullValue

/** Открыт ли список */
const isOpen = ref(false)

/** Корень (для клика вне) и триггер (для возврата фокуса) */
const rootRef = ref<HTMLElement | null>(null)
const triggerRef = ref<HTMLButtonElement | null>(null)
/** Телепортированная панель */
const panelRef = ref<HTMLElement | null>(null)
/** id подписи: триггер ссылается на неё через aria-labelledby */
const labelId = useId()

/** Fixed-позиция панели: считается от триггера при открытии; visibleItems задаёт высоту в строках */
const panelStyle = ref<Record<string, string>>({ top: '-9999px', left: '-9999px', minWidth: '0px' })

/** Есть ли выбор вообще (для крестика и цвета текста триггера) */
const hasValue = computed(() =>
  props.multiple ? valueArray.value.length > 0 : props.modelValue !== null && props.modelValue !== undefined,
)

/** Текст триггера в одиночном режиме: подпись выбранной опции или placeholder */
const selectedLabel = computed(() => {
  const option = list.value.find((o) => o.value === props.modelValue)
  return option?.label ?? props.placeholder ?? dict.value.select.empty
})

/** Чипсы триггера в мульти-режиме: полные объекты выбранных опций */
const selectedTags = computed<SkSelectOption[]>(() => {
  return valueArray.value
    .map((value) => list.value.find((o) => o.value === value))
    .filter((o): o is SkSelectOption => Boolean(o))
})

/** Сборка пресета + pt (опции собирает resolveSelectOption) */
const resolved = computed(() =>
  resolveSelectPt(
    {
      open: isOpen.value,
      hasValue: hasValue.value,
      clearable: props.clearable,
      disabled: props.disabled,
      labelPosition: props.labelPosition,
      stretch: props.stretch,
      multiple: props.multiple,
    },
    props.pt,
  ),
)

/** Опция целиком: выбранная — серебром, остальные — с hover-подложкой */
const optionResolved = (value: string | number | null) =>
  resolveSelectOption({ selected: isOptionSelected(value) }, props.pt)

/** Выбрана ли опция: одиночное значение или вхождение в массив; «Все» выбрано при пустом выборе */
const isOptionSelected = (value: string | number | null) => {
  if (props.multiple) {
    if (isNullItem(value)) return valueArray.value.length === 0
    return valueArray.value.includes(value as string | number)
  }
  return value === props.modelValue
}

/** Ставит панель под триггер; при нехватке места снизу — над ним */
const updatePosition = () => {
  const trigger = triggerRef.value
  if (!trigger) return
  const rect = trigger.getBoundingClientRect()
  // Высоту панели берём с учётом лимита visibleItems: замер DOM-высоты до
  // применения inline-maxHeight дал бы натуральную (полную) высоту, и решение
  // «открыть вверх» считалось бы по неверной высоте
  const naturalHeight = panelRef.value?.offsetHeight ?? 240
  const maxHeight = props.visibleItems ? props.visibleItems * 36 + 8 : null
  const panelHeight = maxHeight === null ? naturalHeight : Math.min(naturalHeight, maxHeight)
  const spaceBelow = window.innerHeight - rect.bottom
  const openUp = spaceBelow < panelHeight + 8 && rect.top > panelHeight + 8
  panelStyle.value = {
    top: `${openUp ? rect.top - panelHeight - 4 : rect.bottom + 4}px`,
    left: `${rect.left}px`,
    minWidth: `${rect.width}px`,
    ...(maxHeight === null ? {} : { maxHeight: `${maxHeight}px` }),
  }
}

/** Держит панель у триггера на scroll/resize, пока она открыта */
const handleReposition = () => {
  if (isOpen.value) updatePosition()
}

/** Кнопки-опции панели в порядке DOM */
const optionButtons = (): HTMLButtonElement[] =>
  panelRef.value ? Array.from(panelRef.value.querySelectorAll<HTMLButtonElement>('button')) : []

/** Открывает список и переезжает визуально к выбранной (или первой) опции */
const open = () => {
  if (props.disabled || isOpen.value) return
  isOpen.value = true
  nextTick(() => {
    updatePosition()
    const firstSelected = props.multiple
      ? list.value.findIndex((o) => valueArray.value.includes(o.value as string | number))
      : list.value.findIndex((o) => o.value === props.modelValue)
    const target = optionButtons()[firstSelected >= 0 ? firstSelected : 0]
    target?.focus()
    target?.scrollIntoView({ block: 'nearest' })
  })
}

/** Закрывает список; фокус по желанию возвращается на триггер */
const close = (refocus = false) => {
  if (!isOpen.value) return
  isOpen.value = false
  if (refocus) triggerRef.value?.focus()
}

/**
 * Фокус на соседний с триггером фокусируемый элемент документа
 * (назад при backward). Скрытые элементы не считаются; закрывающаяся
 * панель исключена, чтобы по Tab не остаться в её кнопках.
 */
const focusNextTabbable = (backward = false) => {
  const trigger = triggerRef.value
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

/** Клик по триггеру или по подписи */
const toggle = () => {
  if (isOpen.value) close(true)
  else open()
}

/** Выбор опции: в одиночном режиме — значение и закрыть; в мульти — переключить и остаться открытым */
const select = (value: string | number | null) => {
  if (!props.multiple) {
    emit('update:modelValue', value)
    close(true)
    return
  }
  if (isNullItem(value)) {
    emit('update:modelValue', [])
    return
  }
  const current = [...valueArray.value]
  const index = current.indexOf(value as string | number)
  if (index === -1) current.push(value as string | number)
  else current.splice(index, 1)
  emit('update:modelValue', current)
}

/** Крестик чипса: убирает одно значение, панель не трогает */
const removeTag = (value: string | number | null) => {
  emit('update:modelValue', valueArray.value.filter((v) => v !== value))
}

/** Крестик: обнуляет выбор, фокус возвращается на триггер */
const clear = () => {
  if (props.disabled) return
  emit('update:modelValue', props.multiple ? [] : null)
  triggerRef.value?.focus()
}

/** Клавиатура на триггере: стрелки открывают список, Delete/Backspace очищают выбор */
const onTriggerKeydown = (event: KeyboardEvent) => {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    open()
  } else if ((event.key === 'Delete' || event.key === 'Backspace') && hasValue.value) {
    event.preventDefault()
    clear()
  }
}

/** Клавиатура в панели: ход по опциям, Escape — закрыть, Tab — закрыть и уйти по форме */
const onPanelKeydown = (event: KeyboardEvent) => {
  const buttons = optionButtons()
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
    // Tab — не возврат на триггер (ловушка: уход дальше требовал второго
    // нажатия), а закрытие списка и переход к соседу триггера по форме
    event.preventDefault()
    close()
    focusNextTabbable(event.shiftKey)
  }
}

/** Клик вне триггера и панели закрывает список */
const handleClickOutside = (event: MouseEvent) => {
  const target = event.target as Node
  if (rootRef.value?.contains(target)) return
  if (panelRef.value?.contains(target)) return
  close()
}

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
  <span ref="rootRef" :class="resolved.root.class" :style="resolved.root.style">
    <span :class="resolved.wrapper.class" :style="resolved.wrapper.style">
      <button
        v-bind="$attrs"
        ref="triggerRef"
        type="button"
        :class="resolved.trigger.class"
        :style="resolved.trigger.style"
        :disabled="disabled"
        :aria-expanded="isOpen"
        aria-haspopup="listbox"
        :aria-labelledby="$slots.default || label ? labelId : undefined"
        @click="toggle"
        @keydown="onTriggerKeydown"
      >
        <!-- Блок данных: чипсы в мульти-режиме или текст выбранной опции -->
        <span :class="resolved.data.class">
          <template v-if="multiple">
            <span v-if="!selectedTags.length" class="truncate">{{ selectedLabel }}</span>
            <span
              v-for="tag in selectedTags"
              :key="String(tag.value)"
              :class="resolved.tag.class"
              :style="resolved.tag.style"
            >
              {{ tag.label }}
              <span
                role="button"
                tabindex="-1"
                :aria-label="dict.select.remove"
                :class="resolved.tagClear.class"
                @click.stop="removeTag(tag.value)"
              >
                <SkIcon name="close" />
              </span>
            </span>
          </template>
          <template v-else>{{ selectedLabel }}</template>
        </span>
        <!-- Блок иконок: крестик очистки и стрелка — обычные флекс-соседи, налегать не могут -->
        <span :class="resolved.icons.class">
          <span
            v-if="clearable && hasValue"
            role="button"
            tabindex="-1"
            :aria-label="dict.select.clear"
            aria-keyshortcuts="Delete"
            :class="resolved.clear.class"
            :style="resolved.clear.style"
            @click.stop="clear"
          >
            <SkIcon name="close" />
          </span>
          <SkIcon
            name="arrowDown"
            :class="resolved.arrow.class"
            :style="resolved.arrow.style"
          />
        </span>
      </button>
    </span>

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
          ref="panelRef"
          role="listbox"
          :aria-multiselectable="multiple ? 'true' : undefined"
          :class="resolved.panel.class"
          :style="[{ ...panelStyle }, resolved.panel.style]"
          @keydown="onPanelKeydown"
        >
          <button
            v-for="option in list"
            :key="String(option.value)"
            type="button"
            role="option"
            :aria-selected="isOptionSelected(option.value)"
            :class="optionResolved(option.value).class"
            :style="optionResolved(option.value).style"
            @click="select(option.value)"
          >
            <span :class="optionResolved(option.value).check.class">
              <SkIcon v-if="isOptionSelected(option.value)" name="check" />
            </span>
            <span :class="optionResolved(option.value).text.class">{{ option.label }}</span>
          </button>
        </div>
      </Transition>
    </Teleport>

    <span
      v-if="$slots.default || label"
      :id="labelId"
      :class="resolved.label.class"
      :style="resolved.label.style"
      @click="toggle"
    >
      <slot>{{ label }}</slot>
    </span>
  </span>
</template>
