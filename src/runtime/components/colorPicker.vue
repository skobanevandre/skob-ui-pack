<script setup lang="ts">
import { computed, ref, useAttrs, useId, useSlots } from 'vue'
import type { SkColorPickerPt, SkLabelPosition } from '../utils/passThrough'
import { resolveColorPickerOptionPt, resolveColorPickerPt } from '../utils/passThrough'
import { useSkLocale } from '../composables/useSkLocale'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkButton from './button.vue'
import SkPopover from './popover.vue'

/**
 * SkColorPicker — поле выбора цвета skob-ui.
 * Два режима. Без swatches или с пустым массивом — прежний вид: нативный
 * input[type=color] в обводке поля ввода + текст hex-значения рядом.
 * С непустым массивом swatches — палитра готовых цветов: кубик текущего
 * цвета открывает SkPopover (телепортируется в body, слой z-[9985] — выше
 * диалогов 8000), без системного окна браузера и без HEX-поля. Клик по
 * свотчу сразу обновляет модель и оставляет панель открытой. «Отмена»
 * возвращает цвет на момент открытия и закрывает панель; «Сохранить»,
 * клик мимо и Escape оставляют выбранный цвет и закрывают панель.
 * Закрытие кнопок подвала — штатный exposed-метод close() у ref на
 * SkPopover (без пересоздания компонента через :key).
 * v-model строкой #RRGGBB: для настроек, где цвет — данные (цвет метки,
 * карточки, категории), а не интерьер. Подпись — проп label или слот;
 * stretch тянет поле на всю ширину обрамляющего блока. Атрибуты инстанса
 * ($attrs: id, aria-label, disabled…) в обычном режиме уходят на нативный
 * input, в режиме палитры — на кнопку-кубик.
 */
defineOptions({ inheritAttrs: false })

interface Props {
  /** Текущий цвет в формате #RRGGBB */
  modelValue?: string
  /** Подпись строкой; слот перекрывает её */
  label?: string
  /** Где подпись: справа, слева, сверху или снизу */
  labelPosition?: SkLabelPosition
  /** Строка растягивается на всю ширину обрамляющего блока */
  stretch?: boolean
  /** Палитра готовых hex-цветов: непустой массив включает режим свотчей в SkPopover (без системного окна и HEX-поля); пустой или отсутствующий — обычный режим */
  swatches?: string[]
  /** Секции { class, style } поверх шкурки; секция дополняет строку по умолчанию, конфликты классов разрешает tailwind-merge */
  pt?: SkColorPickerPt
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '#000000',
  label: undefined,
  labelPosition: 'right',
  stretch: false,
  swatches: undefined,
  pt: undefined,
})

const emit = defineEmits<{
  /** Новый цвет (#RRGGBB) */
  (e: 'update:modelValue', value: string): void
}>()

/** Словарь локали: «Отмена» переиспользует confirmDialog.cancel, «Сохранить» и aria — раздел colorPicker */
const { dict } = useSkLocale()

/** Атрибуты инстанса: aria-label потребителя перекрывает словарный дефолт */
const attrs = useAttrs()

/** Непустой массив swatches включает режим палитры */
const hasSwatches = computed(() => Array.isArray(props.swatches) && props.swatches.length > 0)

/** Список цветов палитры для v-for (вне режима палитры — пустой массив) */
const paletteColors = computed<string[]>(() => (Array.isArray(props.swatches) ? props.swatches : []))

/** Нативный свотч — вернуть фокус по клику на подпись (обычный режим) */
const swatchRef = ref<HTMLInputElement | null>(null)

/** Кнопка-кубик — вернуть фокус по клику на подпись (режим палитры) */
const triggerButtonRef = ref<HTMLButtonElement | null>(null)

/** ref на SkPopover: штатное закрытие через exposed-метод close() */
const popoverRef = ref<{ close?: () => void } | null>(null)

/** id подписи — связь с контролом для скринридеров */
const labelId = useId()

/** Есть ли подпись (проп или слот) */
const slots = useSlots()
const hasLabel = computed(() => !!props.label || !!slots.default)

/** Сборка пресета + pt */
const resolved = computed(() =>
  resolveColorPickerPt(
    { labelPosition: props.labelPosition, stretch: props.stretch },
    props.pt,
  ),
)

/** Доступное имя кубика и панели: aria-label потребителя или словарный дефолт из локали */
const controlAriaLabel = computed(() => String(attrs['aria-label'] ?? dict.value.colorPicker.aria))

/** Цвет на момент открытия панели — «Отмена» возвращает его */
const startColor = ref(props.modelValue)

/** Клик по кубику запоминает цвет до переключения панели обработчиком SkPopover */
const onTriggerClick = () => {
  startColor.value = props.modelValue
}

/** Совпадение hex без учёта регистра: выбранный свотч получает optionActive */
const isSelected = (color: string) => color.toLowerCase() === props.modelValue.toLowerCase()

/** Классы и стиль одного свотча палитры — сборка в resolveColorPickerOptionPt (skTwMerge) */
const optionResolved = (color: string) =>
  resolveColorPickerOptionPt({ selected: isSelected(color) }, props.pt)

/** Штатное закрытие панели через expose-метод close() у SkPopover; без ref остаётся закрытие по клику мимо/Escape */
const closePalette = () => {
  popoverRef.value?.close?.()
}

/** Выбор свотча: модель обновляется сразу, панель остаётся открытой */
const pick = (color: string) => {
  emit('update:modelValue', color)
}

/** «Отмена»: вернуть цвет на момент открытия (если изменился) и закрыть панель */
const cancelPalette = () => {
  if (props.modelValue !== startColor.value) {
    emit('update:modelValue', startColor.value)
  }
  closePalette()
}

/** «Сохранить»: оставить текущий выбранный цвет и закрыть панель */
const savePalette = () => {
  closePalette()
}

/** Фокус на контрол по клику на подпись */
const focusControl = () => {
  if (hasSwatches.value) triggerButtonRef.value?.focus()
  else swatchRef.value?.focus()
}
</script>

<template>
  <div :class="resolved.root.class" :style="resolved.root.style">
    <SkPopover
      v-if="hasSwatches"
      ref="popoverRef"
      position="bottom"
      :label="controlAriaLabel"
      :pt="{ panel: resolved.panel }"
    >
      <button
        ref="triggerButtonRef"
        v-bind="$attrs"
        type="button"
        :aria-label="controlAriaLabel"
        :aria-labelledby="hasLabel ? labelId : undefined"
        :class="resolved.trigger.class"
        :style="{ ...resolved.trigger.style, backgroundColor: modelValue }"
        @click="onTriggerClick"
      />
      <template #content>
        <div :class="resolved.swatches.class" :style="resolved.swatches.style">
          <button
            v-for="color in paletteColors"
            :key="color"
            type="button"
            :class="optionResolved(color).class"
            :style="{ ...optionResolved(color).style, backgroundColor: color }"
            :aria-label="color"
            :aria-pressed="isSelected(color)"
            @click="pick(color)"
          />
        </div>
        <div :class="resolved.footer.class" :style="resolved.footer.style">
          <SkButton variant="text" severity="secondary" @click="cancelPalette">
            {{ dict.confirmDialog.cancel }}
          </SkButton>
          <SkButton severity="default" @click="savePalette">
            {{ dict.colorPicker.save }}
          </SkButton>
        </div>
      </template>
    </SkPopover>

    <span v-else :class="resolved.wrapper.class" :style="resolved.wrapper.style">
      <input
        v-bind="$attrs"
        ref="swatchRef"
        type="color"
        :value="modelValue"
        :aria-labelledby="hasLabel ? labelId : undefined"
        :class="resolved.swatch.class"
        :style="resolved.swatch.style"
        @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
      />
      <span :class="resolved.value.class" :style="resolved.value.style">{{ modelValue }}</span>
    </span>

    <span
      v-if="hasLabel"
      :id="labelId"
      :class="resolved.label.class"
      :style="resolved.label.style"
      @click="focusControl"
    >
      <slot>{{ label }}</slot>
    </span>
  </div>
</template>
