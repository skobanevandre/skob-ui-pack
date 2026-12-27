<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, useId, watch } from 'vue'
import type { SkContextMenuPt, SkDropdownMenuItem } from '../utils/passThrough'
import { useSkSkin } from '../composables/useSkSkin'
import { resolveContextMenuItem, resolveContextMenuPt } from '../utils/passThrough'
import { useSkLocale } from '../composables/useSkLocale'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'
const skin = computed(() => useSkSkin().contextMenu)

/**
 * SkContextMenu — меню по правому клику на обёрнутой зоне. Слот по
 * умолчанию — сама зона: contextmenu на ней открывает панель у курсора
 * (браузерное меню подавляется), пункты — те же данные, что у
 * SkDropdownMenu (label, иконка, value, disabled, danger, separator).
 * Панель телепортируется в body и позиционируется fixed от точки клика,
 * прижимаясь к краям экрана; слой z-[9985] — как у DropdownMenu.
 * Закрытие: клик вне панели (в том числе левый клик по зоне), Escape,
 * прокрутка страницы, выбор пункта. Открытие мышью — для доступа с
 * клавиатуры потребителю лучше SkDropdownMenu.
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Пункты меню; separator рисует линию-разделитель вместо пункта */
  items?: SkDropdownMenuItem[]
  /** Меню отключено: правый клик не открывает панель */
  disabled?: boolean
  /** Секции { class, style } поверх шкурки; секция дополняет строку по умолчанию, конфликты классов разрешает tailwind-merge */
  pt?: SkContextMenuPt
}

const props = withDefaults(defineProps<Props>(), {
  items: () => [],
  disabled: false,
  pt: undefined,
})

const emit = defineEmits<{
  /** Активированный пункт — полный объект из items */
  (e: 'select', item: SkDropdownMenuItem): void
}>()

/** Открыто ли меню */
const isOpen = ref(false)

/** Обёртка зоны правого клика */
const rootRef = ref<HTMLElement | null>(null)
/** Телепортированная панель */
const panelRef = ref<HTMLElement | null>(null)
/** id панели для aria */
const panelId = useId()

/** Сборка пресета + pt (пункты собирает resolveContextMenuItem) */
const resolved = computed(() => resolveContextMenuPt(props.pt))

/** Локаль: aria-метка меню */
const { dict } = useSkLocale()

/** Пункт целиком: danger красит текстом error, disabled приглушает */
const itemResolved = (item: SkDropdownMenuItem) =>
  resolveContextMenuItem({ danger: item.danger, disabled: item.disabled }, props.pt)

/** Ключ пункта в v-for: value, затем label, затем индекс (у разделителей) */
const itemKey = (item: SkDropdownMenuItem, index: number) => String(item.value ?? item.label ?? index)

/** Fixed-позиция панели: точка курсора, прижатая к краям экрана */
const panelStyle = ref<Record<string, string>>({ top: '-9999px', left: '-9999px' })

/** Ставит панель у точки курсора, не выпуская за края экрана */
const updatePosition = (x: number, y: number) => {
  const panelWidth = panelRef.value?.offsetWidth ?? 180
  const panelHeight = panelRef.value?.offsetHeight ?? 0
  const left = Math.max(8, Math.min(x, window.innerWidth - panelWidth - 8))
  const top = Math.max(8, Math.min(y, window.innerHeight - panelHeight - 8))
  panelStyle.value = { top: `${top}px`, left: `${left}px` }
}

/** Включённые пункты-кнопки панели в порядке DOM */
const enabledItemButtons = (): HTMLButtonElement[] =>
  panelRef.value
    ? Array.from(panelRef.value.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]:not(:disabled)'))
    : []

/** Правый клик по зоне: браузерное меню подавляется, панель открывается у курсора */
const onContextmenu = (event: MouseEvent) => {
  if (props.disabled) return
  event.preventDefault()
  isOpen.value = true
  nextTick(() => updatePosition(event.clientX, event.clientY))
  nextTick(() => enabledItemButtons()[0]?.focus())
}

/** Закрывает меню */
const close = () => {
  if (!isOpen.value) return
  isOpen.value = false
}

/** Активация пункта: событие с полным объектом и закрытие */
const selectItem = (item: SkDropdownMenuItem) => {
  if (item.disabled) return
  emit('select', item)
  close()
}

/** Клавиатура в панели: ход по включённым пунктам, Escape — закрыть, Tab — закрыть и уйти */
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
  } else if (event.key === 'Escape' || event.key === 'Tab') {
    close()
  }
}

/** Клик вне панели закрывает меню — левый клик и по зоне тоже; правый клик панель не закрывает */
const handleClick = (event: MouseEvent) => {
  if (panelRef.value?.contains(event.target as Node)) return
  close()
}

/** Прокрутка страницы уводит точку курсора — меню закрывается */
const handleScroll = () => close()

watch(
  () => props.disabled,
  (disabled) => {
    if (disabled) close()
  },
)

onMounted(() => {
  document.addEventListener('click', handleClick)
  document.addEventListener('scroll', handleScroll, true)
})

onUnmounted(() => {
  document.removeEventListener('click', handleClick)
  document.removeEventListener('scroll', handleScroll, true)
})
</script>

<template>
  <span
    ref="rootRef"
    :class="resolved.root.class"
    :style="resolved.root.style"
    v-bind="$attrs"
    @contextmenu="onContextmenu"
  >
    <!-- Зона правого клика -->
    <slot />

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
          :aria-label="dict.contextMenu.aria"
          :class="resolved.panel.class"
          :style="[{ ...panelStyle }, resolved.panel.style]"
          @keydown="onPanelKeydown"
          @contextmenu.prevent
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
