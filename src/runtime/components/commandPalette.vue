<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import type { SkCommandItem, SkCommandPalettePt } from '../utils/passThrough'
import { commandPalettePreset, resolveCommandPalettePt } from '../utils/passThrough'
import { useSkLocale } from '../composables/useSkLocale'
import { useSkModalLock } from '../composables/useSkModalLock'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'

/**
 * SkCommandPalette — модальная палитра команд с поиском (как Ctrl+K в
 * редакторах). Открытость — v-model; проп hotkey добавляет глобальную
 * горячую клавишу Ctrl+K (Cmd+K на macOS). Пункты фильтруются по
 * подписи и идентификатору без учёта регистра; группы — заголовок над
 * первым пунктом группы в порядке появления. Стрелки ходят по включённым
 * пунктам, Enter выбирает, Escape и Tab закрывают, клик по затемнению
 * закрывает. Пока палитра открыта, прокрутка страницы заблокирована —
 * замок общий со всеми модалками пака (useSkModalLock); при закрытии
 * фокус возвращается на элемент, открывший палитру.
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Открыта ли палитра */
  modelValue?: boolean
  /** Пункты палитры */
  items?: SkCommandItem[]
  /** Глобальная горячая клавиша Ctrl+K / Cmd+K открывает и закрывает палитру */
  hotkey?: boolean
  /** Подсказка поля поиска; по умолчанию — словарь локали */
  placeholder?: string
  /** Секции { class, style } поверх пресета; конфликты решает tailwind-merge */
  pt?: SkCommandPalettePt
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: false,
  items: () => [],
  hotkey: false,
  placeholder: undefined,
  pt: undefined,
})

const emit = defineEmits<{
  /** Палитра просит открыться или закрыться: горячая клавиша, Escape, затемнение */
  (e: 'update:modelValue', value: boolean): void
  /** Выбранный пункт — полный объект из items */
  (e: 'select', item: SkCommandItem): void
}>()

/* ── Локаль: подсказка поля, пустой список, aria-метка диалога ── */

const { dict } = useSkLocale()

/** Подсказка поля: проп или словарный дефолт */
const placeholderResolved = computed(() => props.placeholder ?? dict.value.commandPalette.placeholder)

const resolved = computed(() => resolveCommandPalettePt(props.pt))

/** Панель — внутри неё ходит фокус и ловится клавиатура */
const panelRef = ref<HTMLElement | null>(null)
/** Поле поиска — получает фокус при открытии */
const searchRef = ref<HTMLInputElement | null>(null)

/** Запрос поиска; сбрасывается при каждом открытии */
const query = ref('')

/** Пункты после фильтра: подпись или идентификатор содержит запрос без учёта регистра */
const filtered = computed<SkCommandItem[]>(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return props.items
  return props.items.filter(
    (item) => item.label.toLowerCase().includes(q) || (item.value ?? '').toLowerCase().includes(q),
  )
})

/** Включённые пункты после фильтра — по ним ходят стрелки и Enter */
const enabled = computed(() => filtered.value.filter((item) => !item.disabled))

/** Активный пункт — индекс в списке включённых */
const activeIndex = ref(0)

const activeItem = computed(() => enabled.value[activeIndex.value])

watch(filtered, () => {
  activeIndex.value = 0
})

/** Идентификатор пункта: value, иначе label — как у пунктов навигации */
const itemId = (item: SkCommandItem): string => item.value ?? item.label

/** Заголовок группы рисуется перед первым пунктом группы подряд */
const isGroupStart = (item: SkCommandItem, index: number): boolean =>
  !!item.group && filtered.value[index - 1]?.group !== item.group

const close = () => {
  emit('update:modelValue', false)
}

/** Выбор активного пункта Enter'ом */
const selectActive = () => {
  const item = activeItem.value
  if (!item) return
  emit('select', item)
  close()
}

/** Клавиатура в панели: поиск, стрелки по включённым пунктам, Enter, Escape, Tab */
const onKeydown = (event: KeyboardEvent) => {
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    if (enabled.value.length) activeIndex.value = (activeIndex.value + 1) % enabled.value.length
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    if (enabled.value.length) activeIndex.value = (activeIndex.value - 1 + enabled.value.length) % enabled.value.length
  } else if (event.key === 'Home') {
    event.preventDefault()
    activeIndex.value = 0
  } else if (event.key === 'End') {
    event.preventDefault()
    activeIndex.value = Math.max(0, enabled.value.length - 1)
  } else if (event.key === 'Enter') {
    event.preventDefault()
    selectActive()
  } else if (event.key === 'Escape' || event.key === 'Tab') {
    event.preventDefault()
    close()
  }
}

/** Активный пункт доскроллится в видимую зону списка */
watch(activeIndex, () => {
  nextTick(() => {
    panelRef.value?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' })
  })
})

/** Замок прокрутки фона: счётчик общий со всеми модалками пака */
const { lock, unlock } = useSkModalLock()

/** Куда вернуть фокус при закрытии */
let opener: HTMLElement | null = null

const unregister = () => {
  unlock()
}

const activate = () => {
  lock()
  opener = document.activeElement as HTMLElement | null
  query.value = ''
  activeIndex.value = 0
  nextTick(() => searchRef.value?.focus())
}

watch(
  () => props.modelValue,
  (isOpen, was) => {
    if (isOpen === was) return
    if (isOpen) activate()
    else {
      unregister()
      opener?.focus()
      opener = null
    }
  },
)

/** Горячая клавиша Ctrl+K / Cmd+K — переключает палитру */
const onHotkey = (event: KeyboardEvent) => {
  if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey)) return
  event.preventDefault()
  emit('update:modelValue', !props.modelValue)
}

/** Переключение hotkey в рантайме (только клиент — подписка ставится в onMounted) */
watch(
  () => props.hotkey,
  (on) => {
    if (on) window.addEventListener('keydown', onHotkey)
    else window.removeEventListener('keydown', onHotkey)
  },
)

onMounted(() => {
  if (props.hotkey) window.addEventListener('keydown', onHotkey)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onHotkey)
  if (props.modelValue) unregister()
})
</script>

<template>
  <Teleport to="body">
    <!-- Затемнение: клик по нему закрывает палитру -->
    <Transition
      :enter-active-class="commandPalettePreset.transition.backdrop.enterActive"
      :enter-from-class="commandPalettePreset.transition.backdrop.enterFrom"
      :enter-to-class="commandPalettePreset.transition.backdrop.enterTo"
      :leave-active-class="commandPalettePreset.transition.backdrop.leaveActive"
      :leave-from-class="commandPalettePreset.transition.backdrop.leaveFrom"
      :leave-to-class="commandPalettePreset.transition.backdrop.leaveTo"
    >
      <div
        v-if="modelValue"
        aria-hidden="true"
        :class="resolved.backdrop.class"
        :style="resolved.backdrop.style"
        @click="close"
      />
    </Transition>

    <!-- Панель: обёртка-центровщик — служебная, вне pt -->
    <Transition
      :enter-active-class="commandPalettePreset.transition.panel.enterActive"
      :enter-from-class="commandPalettePreset.transition.panel.enterFrom"
      :enter-to-class="commandPalettePreset.transition.panel.enterTo"
      :leave-active-class="commandPalettePreset.transition.panel.leaveActive"
      :leave-from-class="commandPalettePreset.transition.panel.leaveFrom"
      :leave-to-class="commandPalettePreset.transition.panel.leaveTo"
    >
      <div v-if="modelValue" :class="commandPalettePreset.panelWrapper">
        <div
          ref="panelRef"
          role="dialog"
          aria-modal="true"
          :aria-label="dict.commandPalette.aria"
          :class="resolved.panel.class"
          :style="resolved.panel.style"
          @keydown="onKeydown"
        >
          <input
            ref="searchRef"
            v-model="query"
            type="text"
            :placeholder="placeholderResolved"
            :class="resolved.search.class"
            :style="resolved.search.style"
          >
          <div :class="resolved.list.class" :style="resolved.list.style">
            <template v-for="(item, index) in filtered" :key="itemId(item) + index">
              <div
                v-if="isGroupStart(item, index)"
                :class="resolved.group.class"
                :style="resolved.group.style"
              >
                {{ item.group }}
              </div>
              <button
                v-if="item.disabled"
                type="button"
                :aria-disabled="true"
                :class="[resolved.item.class, resolved.disabled.class]"
                :style="resolved.item.style"
              >
                <SkIcon
                  v-if="item.icon"
                  :name="item.icon"
                  :class="resolved.itemIcon.class"
                  :style="resolved.itemIcon.style"
                />
                <span :class="resolved.itemLabel.class" :style="resolved.itemLabel.style">{{ item.label }}</span>
                <span v-if="item.hint" :class="resolved.itemHint.class" :style="resolved.itemHint.style">{{ item.hint }}</span>
              </button>
              <button
                v-else
                type="button"
                :data-active="activeItem === item"
                :class="[resolved.item.class, activeItem === item ? resolved.itemActive.class : '']"
                :style="resolved.item.style"
                @mouseenter="activeIndex = enabled.indexOf(item)"
                @click="selectActive"
              >
                <SkIcon
                  v-if="item.icon"
                  :name="item.icon"
                  :class="resolved.itemIcon.class"
                  :style="resolved.itemIcon.style"
                />
                <span :class="resolved.itemLabel.class" :style="resolved.itemLabel.style">{{ item.label }}</span>
                <span v-if="item.hint" :class="resolved.itemHint.class" :style="resolved.itemHint.style">{{ item.hint }}</span>
              </button>
            </template>
            <p v-if="!filtered.length" :class="resolved.empty.class" :style="resolved.empty.style">
              {{ dict.commandPalette.empty }}
            </p>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
