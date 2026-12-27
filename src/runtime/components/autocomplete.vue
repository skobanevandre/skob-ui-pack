<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, useId, watch } from 'vue'
import type { SkLabelPosition, SkSelectOption, SkAutocompletePt } from '../utils/passThrough'
import { useSkSkin } from '../composables/useSkSkin'
import { resolveAutocompleteOption, resolveAutocompletePt } from '../utils/passThrough'
import { useSkLocale } from '../composables/useSkLocale'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'
const skin = computed(() => useSkSkin().autocomplete)

/**
 * SkAutocomplete — текстовое поле с панелью подсказок (combobox).
 * Значение — строго из списка, одно: v-model как у SkSelect в одиночном
 * режиме. Опции задаются строками (строка — сразу подпись и значение)
 * или объектами — поля выбирают optionLabel и optionValue.
 * Фильтрация двух видов. По умолчанию local: список фильтруется внутри
 * по подписи без учёта регистра. Режим external: компонент список не
 * фильтрует — варианты приносит потребитель (например, запрос к серверу);
 * на изменение текста уходит событие update:query с задержкой debounce,
 * а состояние загрузки сообщает проп loading — на время загрузки в поле
 * крутится спиннер, а панель показывает «Загрузка…».
 * При вводе текста выбранное значение сбрасывается в null: текст и
 * значение не расходятся. Если панель закрылась без выбора (Escape, Tab,
 * клик мимо поля), текст возвращается к подписи выбранного значения —
 * свободного ввода нет.
 * Панель телепортируется в body и позиционируется fixed по координатам
 * поля: не клипается overflow-контейнерами, при нехватке места снизу
 * открывается вверх, держится у поля на scroll/resize; высоту в строках
 * ограничивает visibleItems. Фокус всегда остаётся в поле: стрелки ходят
 * по опциям (панель не закрывается), Enter выбирает активную, Escape
 * закрывает панель и возвращает текст. Подпись — проп label или слот;
 * поле — role=combobox с aria-expanded и aria-activedescendant, панель —
 * role=listbox, опции — role=option.
 */
defineOptions({ inheritAttrs: false })

/** Режим фильтрации: local — внутри компонента, external — список приносит потребитель */
export type SkAutocompleteFilter = 'local' | 'external'

interface Props {
  /** Выбранное значение; null — ничего не выбрано */
  modelValue?: string | number | null
  /** Опции: строки (строка — сразу подпись и значение) или объекты */
  options?: (string | object)[]
  /** Поле объекта опции, которое показывать в списке и в поле */
  optionLabel?: string
  /** Поле объекта опции, которое отдавать в v-model */
  optionValue?: string
  /** Режим фильтрации: local фильтрует по подписи сам, external показывает options как есть */
  filter?: SkAutocompleteFilter
  /** Задержка события update:query в миллисекундах */
  debounce?: number
  /** Идёт загрузка вариантов (для external): спиннер в поле и «Загрузка…» в панели */
  loading?: boolean
  /** Текст пустого списка; по умолчанию — словарь локали */
  emptyText?: string
  /** Подсказка пустого поля */
  placeholder?: string
  /** Подпись строкой; слот перекрывает её */
  label?: string
  /** Где подпись: справа, слева, сверху или снизу */
  labelPosition?: SkLabelPosition
  /** Поле и строка растягиваются на всю ширину обрамляющего блока */
  stretch?: boolean
  /** Крестик обнуления: при выбранном значении очищает выбор */
  clearable?: boolean
  /** Отключено: приглушено и не отвечает */
  disabled?: boolean
  /** Сколько опций видно в панели без прокрутки */
  visibleItems?: number
  /** Секции { class, style } поверх шкурки; секция дополняет строку по умолчанию, конфликты классов разрешает tailwind-merge */
  pt?: SkAutocompletePt
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: null,
  options: () => [],
  optionLabel: 'label',
  optionValue: 'value',
  filter: 'local',
  debounce: 300,
  loading: false,
  emptyText: undefined,
  placeholder: undefined,
  label: undefined,
  labelPosition: 'right',
  stretch: false,
  clearable: false,
  disabled: false,
  visibleItems: undefined,
  pt: undefined,
})

const emit = defineEmits<{
  /** Новое выбранное значение; null — выбор сброшен */
  (e: 'update:modelValue', value: string | number | null): void
  /** Текст запроса; уходит с задержкой debounce */
  (e: 'update:query', query: string): void
  /** Выбранная опция — нормализованный объект { label, value } */
  (e: 'select', option: SkSelectOption): void
}>()

/* ── Локаль: пустой список, «Загрузка…», aria-метка крестика ── */

const { dict } = useSkLocale()

/** Текст пустого списка: проп или словарный дефолт */
const emptyTextResolved = computed(() => props.emptyText ?? dict.value.autocomplete.empty)

/** Ровный список опций: строки и объекты приводятся к одному виду */
const list = computed<SkSelectOption[]>(() =>
  props.options.map((option) => {
    if (typeof option === 'string') return { label: option, value: option }
    const record = option as Record<string, unknown>
    return {
      label: String(record[props.optionLabel] ?? ''),
      value: record[props.optionValue] as string | number | null,
    }
  }),
)

/** Опции после фильтра; external показывает список как есть */
const filtered = computed<SkSelectOption[]>(() => {
  if (props.filter === 'external') return list.value
  const q = query.value.trim().toLowerCase()
  if (!q) return list.value
  return list.value.filter((option) => option.label.toLowerCase().includes(q))
})

/** Есть ли выбранное значение (для крестика и возврата текста) */
const hasValue = computed(() => props.modelValue !== null && props.modelValue !== undefined)

/** Подпись выбранной опции — к ней возвращается текст при закрытии без выбора */
const selectedLabel = computed(() =>
  list.value.find((option) => option.value === props.modelValue)?.label ?? '',
)

/** Текст поля; при выборе показывает подпись, при вводе — сам запрос */
const query = ref(selectedLabel.value)

/**
 * Подавитель синхронизации: наши собственные события update:modelValue
 * возвращаются через watch — текст мы уже выставили сами, перетирать его
 * подписью выбранной опции не нужно.
 */
let suppressSync = false

watch(
  () => props.modelValue,
  () => {
    if (suppressSync) {
      suppressSync = false
      return
    }
    query.value = selectedLabel.value
  },
)

/** Открыта ли панель подсказок */
const isOpen = ref(false)

/** Корень и поле (для клика вне и позиции панели), само поле, панель и её список */
const rootRef = ref<HTMLElement | null>(null)
const fieldRef = ref<HTMLElement | null>(null)
const inputRef = ref<HTMLInputElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const listRef = ref<HTMLElement | null>(null)
/** id подписи и списка: поле ссылается на них через aria */
const labelId = useId()
const listboxId = useId()

/** Fixed-позиция панели: считается от поля при открытии */
const panelStyle = ref<Record<string, string>>({ top: '-9999px', left: '-9999px' })
/** Ограничение высоты списка от visibleItems */
const listboxStyle = ref<Record<string, string>>({})

/** Активная опция — индекс в отфильтрованном списке */
const activeIndex = ref(0)

watch(filtered, () => {
  activeIndex.value = 0
})

/** id опции: по нему aria-activedescendant указывает активную */
const optionId = (index: number) => `${listboxId}-option-${index}`

const activeOptionId = computed(() =>
  isOpen.value && filtered.value[activeIndex.value] ? optionId(activeIndex.value) : undefined,
)

/** Активная опция доскроллится в видимую зону списка */
watch(activeIndex, () => {
  nextTick(() => {
    listRef.value?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' })
  })
})

/** Сборка пресета + pt (состояния поля собирает resolveAutocompletePt) */
const resolved = computed(() =>
  resolveAutocompletePt(
    {
      open: isOpen.value,
      hasValue: hasValue.value,
      clearable: props.clearable,
      disabled: props.disabled,
      labelPosition: props.labelPosition,
      stretch: props.stretch,
      loading: props.loading,
    },
    props.pt,
  ),
)

/** Опция целиком: активность и выбор собирает resolveAutocompleteOption */
const optionResolved = (index: number) =>
  resolveAutocompleteOption(
    { active: index === activeIndex.value, selected: filtered.value[index]?.value === props.modelValue },
    props.pt,
  )

/** Ставит панель под поле; при нехватке места снизу — над ним */
const updatePosition = () => {
  const field = fieldRef.value
  if (!field) return
  const rect = field.getBoundingClientRect()
  // Высоту панели берём с учётом лимита visibleItems: замер DOM-высоты до
  // применения inline-maxHeight дал бы натуральную (полную) высоту, и решение
  // «открыть вверх» считалось бы по неверной высоте
  const maxHeight = props.visibleItems ? props.visibleItems * 36 + 8 : null
  const naturalHeight = panelRef.value?.offsetHeight ?? 240
  const panelHeight = maxHeight === null ? naturalHeight : Math.min(naturalHeight, maxHeight)
  const spaceBelow = window.innerHeight - rect.bottom
  const openUp = spaceBelow < panelHeight + 8 && rect.top > panelHeight + 8
  panelStyle.value = {
    top: `${openUp ? rect.top - panelHeight - 4 : rect.bottom + 4}px`,
    left: `${rect.left}px`,
    minWidth: `${rect.width}px`,
  }
  listboxStyle.value = maxHeight === null ? {} : { maxHeight: `${maxHeight}px` }
}

/** Держит панель у поля на scroll/resize, пока она открыта */
const handleReposition = () => {
  if (isOpen.value) updatePosition()
}

/** Открывает панель; фокус остаётся в поле */
const open = () => {
  if (props.disabled || isOpen.value) return
  isOpen.value = true
  nextTick(updatePosition)
}

/** Открывает по фокусу, только когда есть что показать */
const openOnFocus = () => {
  if (!list.value.length && !props.loading) return
  open()
}

/** Закрывает панель; без выбора текст возвращается к подписи значения */
const close = (revert = true) => {
  if (!isOpen.value) return
  isOpen.value = false
  if (revert) query.value = selectedLabel.value
}

/** Выбор опции: значение, подпись в поле, панель закрывается без сброса текста */
const select = (option: SkSelectOption) => {
  suppressSync = true
  emit('update:modelValue', option.value)
  emit('select', option)
  query.value = option.label
  close(false)
}

/** Крестик: обнуляет выбор и текст, панель не трогает */
const clear = () => {
  if (props.disabled) return
  suppressSync = true
  emit('update:modelValue', null)
  query.value = ''
}

/** Таймер дебаунса update:query */
let debounceTimer: ReturnType<typeof setTimeout> | undefined

/** Уходит с событием update:query после паузы debounce */
const scheduleQuery = () => {
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => emit('update:query', query.value), props.debounce)
}

/** Ввод текста: выбранное значение сбрасывается, панель открывается */
const onInput = () => {
  if (hasValue.value) {
    suppressSync = true
    emit('update:modelValue', null)
  }
  open()
  scheduleQuery()
}

/**
 * Клавиатура в поле: стрелки открывают панель и ходят по опциям,
 * Enter выбирает активную, Escape закрывает с возвратом текста,
 * Tab закрывает и уходит по форме. Home/End не отбираем — они
 * двигают курсор в тексте.
 */
const onKeydown = (event: KeyboardEvent) => {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    if (!isOpen.value) {
      open()
      return
    }
    const total = filtered.value.length
    if (!total) return
    if (event.key === 'ArrowDown') activeIndex.value = (activeIndex.value + 1) % total
    else activeIndex.value = (activeIndex.value - 1 + total) % total
  } else if (event.key === 'Enter') {
    if (!isOpen.value) return
    event.preventDefault()
    const option = filtered.value[activeIndex.value]
    if (option) select(option)
  } else if (event.key === 'Escape') {
    close(true)
  } else if (event.key === 'Tab' && isOpen.value) {
    close(true)
  }
}

/** Клик по подписи ставит фокус в поле (фокус открывает панель сам) */
const focusInput = () => {
  inputRef.value?.focus()
}

/** Клик вне поля и панели закрывает панель с возвратом текста */
const handleClickOutside = (event: MouseEvent) => {
  const target = event.target as Node
  if (rootRef.value?.contains(target)) return
  if (panelRef.value?.contains(target)) return
  close(true)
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
  if (debounceTimer) clearTimeout(debounceTimer)
})
</script>

<template>
  <span ref="rootRef" :class="resolved.root.class" :style="resolved.root.style">
    <span :class="resolved.wrapper.class" :style="resolved.wrapper.style">
      <span ref="fieldRef" :class="resolved.field.class" :style="resolved.field.style">
        <input
          v-bind="$attrs"
          ref="inputRef"
          v-model="query"
          type="text"
          autocomplete="off"
          role="combobox"
          :aria-expanded="isOpen"
          aria-haspopup="listbox"
          :aria-controls="isOpen ? listboxId : undefined"
          :aria-activedescendant="activeOptionId"
          aria-autocomplete="list"
          :aria-labelledby="$slots.default || label ? labelId : undefined"
          :placeholder="placeholder"
          :disabled="disabled"
          :class="resolved.input.class"
          :style="resolved.input.style"
          @input="onInput"
          @focus="openOnFocus"
          @keydown="onKeydown"
        >
        <!-- Крестик очистки: mousedown с prevent не уводит фокус из поля -->
        <span
          v-if="clearable && hasValue"
          role="button"
          tabindex="-1"
          :aria-label="dict.autocomplete.clear"
          :class="resolved.clear.class"
          :style="resolved.clear.style"
          @mousedown.prevent
          @click.stop="clear"
        >
          <SkIcon name="close" />
        </span>
        <!-- Спиннер загрузки заменяет стрелку; у SkIcon нет иконки загрузки — кольцо на CSS -->
        <span
          v-if="loading"
          aria-hidden="true"
          :class="resolved.loader.class"
          :style="resolved.loader.style"
        />
        <SkIcon
          v-else
          name="arrowDown"
          :class="resolved.arrow.class"
          :style="resolved.arrow.style"
        />
      </span>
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
          :class="resolved.panel.class"
          :style="[{ ...panelStyle }, resolved.panel.style]"
        >
          <div
            :id="listboxId"
            ref="listRef"
            role="listbox"
            :class="resolved.list.class"
            :style="[{ ...listboxStyle }, resolved.list.style]"
          >
            <button
              v-for="(option, index) in filtered"
              :id="optionId(index)"
              :key="String(option.value)"
              type="button"
              role="option"
              :aria-selected="option.value === modelValue"
              :data-active="index === activeIndex"
              :class="optionResolved(index).class"
              :style="optionResolved(index).style"
              @mousedown.prevent
              @click="select(option)"
            >
              <span :class="optionResolved(index).check.class">
                <SkIcon v-if="option.value === modelValue" name="check" />
              </span>
              <span :class="optionResolved(index).text.class">{{ option.label }}</span>
            </button>
          </div>
          <p v-if="loading" :class="resolved.empty.class" :style="resolved.empty.style">
            {{ dict.autocomplete.loading }}
          </p>
          <p v-else-if="!filtered.length" :class="resolved.empty.class" :style="resolved.empty.style">
            {{ emptyTextResolved }}
          </p>
        </div>
      </Transition>
    </Teleport>

    <span
      v-if="$slots.default || label"
      :id="labelId"
      :class="resolved.label.class"
      :style="resolved.label.style"
      @click="focusInput"
    >
      <slot>{{ label }}</slot>
    </span>
  </span>
</template>
