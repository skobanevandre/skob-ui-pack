<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, useId, watch } from 'vue'
import type { SkLabelPosition, SkSuggestInputPt } from '../utils/passThrough'
import { useSkSkin } from '../composables/useSkSkin'
import { resolveSuggestInputOption, resolveSuggestInputPt } from '../utils/passThrough'
import { useSkLocale } from '../composables/useSkLocale'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'
const skin = computed(() => useSkSkin().suggestInput)

/**
 * SkSuggestInput — поле со свободным вводом и панелью подсказок.
 * Дополнение к SkAutocomplete с обратным контрактом: введённый текст —
 * само по себе значение (v-model — строка, ничто его не откатывает),
 * а система помогает опознать ввод — адресные подсказки, поиск, любые
 * «грязные» строки, которые не обязаны совпадать ни с одной опцией.
 * Подсказки — произвольные значения (проп options); их содержимое
 * рисует потребитель слотом option (любая разметка — карточки, строки);
 * без слота показывается String(option). Компонент ничего не фильтрует —
 * список приносит потребитель. На изменение текста уходит событие
 * update:query с задержкой debounce; состояние загрузки сообщает проп
 * loading — на время загрузки в поле крутится спиннер, в панели видно
 * «Загрузка…», при пустом списке — «Ничего не найдено» (проп emptyText
 * перекрывает словарь). Выбор только явный: клик по подсказке или Enter
 * на активной; автовыбора первого нет, событие select отдаёт значение
 * опции, а текст поля компонент не меняет — что с ним делать, решает
 * потребитель. Панель телепортируется в body и позиционируется fixed
 * по координатам поля: не клипается overflow-контейнерами, при нехватке
 * места снизу открывается вверх, держится у поля на scroll/resize.
 * Фокус всегда остаётся в поле: стрелки ходят по подсказкам (панель
 * не закрывается), Escape/Tab/клик мимо закрывают панель, текст
 * сохраняется. Подпись — проп label или слот; поле — role=combobox
 * с aria-expanded и aria-activedescendant, панель — role=listbox,
 * подсказки — role=option (aria-selected у последней выбранной).
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Текст поля: свободный ввод, пишется и читается как есть */
  modelValue?: string
  /** Подсказки: любые значения; содержимое каждой рисует слот option */
  options?: unknown[]
  /** Задержка события update:query в миллисекундах */
  debounce?: number
  /** Идёт загрузка подсказок: спиннер в поле и «Загрузка…» в панели */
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
  /** Крестик очистки текста */
  clearable?: boolean
  /** Отключено: приглушено и не отвечает */
  disabled?: boolean
  /** Секции { class, style } поверх шкурки; секция дополняет строку по умолчанию, конфликты классов разрешает tailwind-merge */
  pt?: SkSuggestInputPt
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  options: () => [],
  debounce: 300,
  loading: false,
  emptyText: undefined,
  placeholder: undefined,
  label: undefined,
  labelPosition: 'right',
  stretch: false,
  clearable: false,
  disabled: false,
  pt: undefined,
})

const emit = defineEmits<{
  /** Текст поля; update:modelValue уходит с каждым вводом, update:query — с задержкой debounce */
  (e: 'update:modelValue' | 'update:query', value: string): void
  /** Выбранная подсказка; текст поля компонент не меняет */
  (e: 'select', option: unknown): void
}>()

/* ── Локаль: пустой список, «Загрузка…», aria-метка крестика ── */

const { dict } = useSkLocale()

/** Текст пустого списка: проп или словарный дефолт */
const emptyTextResolved = computed(() => props.emptyText ?? dict.value.suggestInput.empty)

/** Есть ли текст в поле (для крестика) */
const hasValue = computed(() => props.modelValue !== '')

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

/** Активная подсказка — индекс в options */
const activeIndex = ref(0)

/** Последняя выбранная подсказка — aria-selected и слот-проп selected; ввод текста её сбрасывает */
const selectedIndex = ref<number | null>(null)

watch(() => props.options, () => {
  activeIndex.value = 0
})

/** id подсказки: по нему aria-activedescendant указывает активную */
const optionId = (index: number) => `${listboxId}-option-${index}`

const activeOptionId = computed(() =>
  isOpen.value && props.options[activeIndex.value] !== undefined ? optionId(activeIndex.value) : undefined,
)

/** Активная подсказка доскроллится в видимую зону списка */
watch(activeIndex, () => {
  nextTick(() => {
    listRef.value?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' })
  })
})

/** Сборка пресета + pt (состояния поля собирает resolveSuggestInputPt) */
const resolved = computed(() =>
  resolveSuggestInputPt(
    {
      open: isOpen.value,
      disabled: props.disabled,
      labelPosition: props.labelPosition,
      stretch: props.stretch,
    },
    props.pt,
  ),
)

/** Обёртка подсказки: активность собирает resolveSuggestInputOption */
const optionResolved = (index: number) =>
  resolveSuggestInputOption({ active: index === activeIndex.value }, props.pt)

/** Ставит панель под поле; при нехватке места снизу — над ним */
const updatePosition = () => {
  const field = fieldRef.value
  if (!field) return
  const rect = field.getBoundingClientRect()
  const panelHeight = panelRef.value?.offsetHeight ?? 240
  const spaceBelow = window.innerHeight - rect.bottom
  const openUp = spaceBelow < panelHeight + 8 && rect.top > panelHeight + 8
  panelStyle.value = {
    top: `${openUp ? rect.top - panelHeight - 4 : rect.bottom + 4}px`,
    left: `${rect.left}px`,
    minWidth: `${rect.width}px`,
  }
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
  if (!props.options.length && !props.loading) return
  open()
}

/** Закрывает панель; текст поля не трогает — свободный ввод */
const close = () => {
  isOpen.value = false
}

/** Явный выбор подсказки: событие select, панель закрывается; текст не меняется */
const select = (option: unknown, index: number) => {
  selectedIndex.value = index
  emit('select', option)
  close()
}

/** Крестик: очищает текст, панель не трогает */
const clear = () => {
  if (props.disabled) return
  selectedIndex.value = null
  emit('update:modelValue', '')
}

/** Таймер дебаунса update:query */
let debounceTimer: ReturnType<typeof setTimeout> | undefined

/** Уходит с событием update:query после паузы debounce */
const scheduleQuery = (value: string) => {
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => emit('update:query', value), props.debounce)
}

/** Ввод текста: значение и активный выбор сбрасываются, панель открывается */
const onInput = (event: Event) => {
  const value = (event.target as HTMLInputElement).value
  selectedIndex.value = null
  emit('update:modelValue', value)
  open()
  scheduleQuery(value)
}

/**
 * Клавиатура в поле: стрелки открывают панель и ходят по подсказкам,
 * Enter выбирает активную (автовыбора первого нет), Escape закрывает
 * панель — текст сохраняется, Tab закрывает и уходит по форме.
 * Home/End не отбираем — они двигают курсор в тексте.
 */
const onKeydown = (event: KeyboardEvent) => {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    if (!isOpen.value) {
      open()
      return
    }
    const total = props.options.length
    if (!total) return
    if (event.key === 'ArrowDown') activeIndex.value = (activeIndex.value + 1) % total
    else activeIndex.value = (activeIndex.value - 1 + total) % total
  } else if (event.key === 'Enter') {
    if (!isOpen.value) return
    event.preventDefault()
    const option = props.options[activeIndex.value]
    if (option !== undefined) select(option, activeIndex.value)
  } else if (event.key === 'Escape') {
    close()
  } else if (event.key === 'Tab' && isOpen.value) {
    close()
  }
}

/** Клик по подписи ставит фокус в поле (фокус открывает панель сам) */
const focusInput = () => {
  inputRef.value?.focus()
}

/** Клик вне поля и панели закрывает панель; текст сохраняется */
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
          :value="modelValue"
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
          :aria-label="dict.common.clear"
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
            :style="resolved.list.style"
          >
            <div
              v-for="(option, index) in options"
              :id="optionId(index)"
              :key="index"
              role="option"
              :aria-selected="index === selectedIndex"
              :data-active="index === activeIndex"
              :class="optionResolved(index).class"
              :style="optionResolved(index).style"
              @mousedown.prevent
              @click="select(option, index)"
            >
              <slot
                name="option"
                :option="option"
                :active="index === activeIndex"
                :selected="index === selectedIndex"
                :index="index"
              >
                {{ option }}
              </slot>
            </div>
          </div>
          <p v-if="loading" :class="resolved.empty.class" :style="resolved.empty.style">
            {{ dict.suggestInput.loading }}
          </p>
          <p v-else-if="!options.length" :class="resolved.empty.class" :style="resolved.empty.style">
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
