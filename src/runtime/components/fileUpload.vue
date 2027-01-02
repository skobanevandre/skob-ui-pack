<script setup lang="ts">
import { computed, ref } from 'vue'
import type { SkFileUploadPt } from '../utils/passThrough'
import { resolveFileUploadPt } from '../utils/passThrough'
import { useSkLocale } from '../composables/useSkLocale'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'

/**
 * SkFileUpload — выбор файлов через системный диалог или перетаскивание.
 * Чисто клиентский UI без сети и без чтения файлов в base64: компонент отдаёт
 * выбранные File[] наверх событием select (только непустой массив), а загрузку
 * на сервер и хранение списка выполняет потребитель. Проп uploading показывает
 * спиннер и текст из локали и блокирует повторный выбор и drop (не загружает
 * ничего сам). Значения по умолчанию универсальные: accept: '' (любые файлы;
 * для фото передайте например accept="image/jpeg,image/png,image/webp") и
 * multiple: true. Подпись и подсказка по умолчанию — из словаря локали
 * (fileUpload.label / fileUpload.hint), пропы label и hint перекрывают словарь.
 *
 * @slot default — содержимое плитки вместо стандартных иконки, подписи и
 * подсказки (в том числе и при uploading); клик и перетаскивание работают всегда.
 */
interface Props {
  /** MIME-типы или расширения для системного диалога (accept input); '' — любые файлы */
  accept?: string
  /** Разрешить выбор нескольких файлов в диалоге */
  multiple?: boolean
  /** Отключено: плитка приглушена, выбор и drop игнорируются */
  disabled?: boolean
  /** Идёт внешняя загрузка: спиннер и текст из локали, выбор и drop заблокированы */
  uploading?: boolean
  /** Подпись плитки; по умолчанию из словаря локали */
  label?: string
  /** Подсказка под подписью; по умолчанию из словаря локали, пустая строка скрывает */
  hint?: string
  /** PassThrough — секции { root?, tile?, icon?, spinner?, label?, hint?, input? } */
  pt?: SkFileUploadPt
}

const props = withDefaults(defineProps<Props>(), {
  accept: '',
  multiple: true,
  disabled: false,
  uploading: false,
  label: undefined,
  hint: undefined,
  pt: undefined,
})

const emit = defineEmits<{
  /** Выбраны или перетащены файлы: всегда непустой массив File[] */
  select: [files: File[]]
}>()

const { dict } = useSkLocale()

const inputRef = ref<HTMLInputElement | null>(null)
const dragging = ref(false)

const displayLabel = computed(() => props.label ?? dict.value.fileUpload.label)
const displayHint = computed(() => props.hint ?? dict.value.fileUpload.hint)

const resolved = computed(() =>
  resolveFileUploadPt(
    {
      dragging: dragging.value,
      disabled: props.disabled,
      uploading: props.uploading,
    },
    props.pt,
  ),
)

/** Клик по плитке открывает системный диалог, если не disabled и не uploading */
function openPicker() {
  if (props.disabled || props.uploading) return
  inputRef.value?.click()
}

function onInputChange(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  // Сброс значения до/после emit — повторный выбор того же файла снова вызовет change.
  input.value = ''
  if (props.disabled || props.uploading) return
  if (files.length > 0) emit('select', files)
}

function onDragEnter(event: DragEvent) {
  event.preventDefault()
  if (props.disabled || props.uploading) return
  dragging.value = true
}

function onDragOver(event: DragEvent) {
  event.preventDefault()
  if (props.disabled || props.uploading) {
    dragging.value = false
    return
  }
  dragging.value = true
}

function onDragLeave(event: DragEvent) {
  event.preventDefault()
  dragging.value = false
}

function onDrop(event: DragEvent) {
  event.preventDefault()
  dragging.value = false
  if (props.disabled || props.uploading) return
  const files = Array.from(event.dataTransfer?.files ?? [])
  if (files.length > 0) emit('select', files)
}
</script>

<template>
  <div :class="resolved.root.class" :style="resolved.root.style">
    <button
      type="button"
      :class="resolved.tile.class"
      :style="resolved.tile.style"
      :disabled="disabled || uploading"
      :aria-label="displayLabel"
      :aria-busy="uploading ? 'true' : undefined"
      @click="openPicker"
      @dragenter="onDragEnter"
      @dragover="onDragOver"
      @dragleave="onDragLeave"
      @drop="onDrop"
    >
      <slot>
        <span
          v-if="uploading"
          aria-hidden="true"
          :class="resolved.spinner.class"
          :style="resolved.spinner.style"
        />
        <SkIcon
          v-else
          name="plus"
          aria-hidden="true"
          :class="resolved.icon.class"
          :style="resolved.icon.style"
        />
        <span :class="resolved.label.class" :style="resolved.label.style">
          {{ uploading ? dict.fileUpload.uploading : displayLabel }}
        </span>
        <span
          v-if="displayHint"
          :class="resolved.hint.class"
          :style="resolved.hint.style"
        >
          {{ displayHint }}
        </span>
      </slot>
    </button>
    <input
      ref="inputRef"
      type="file"
      :class="resolved.input.class"
      :style="resolved.input.style"
      :accept="accept"
      :multiple="multiple"
      :disabled="disabled || uploading"
      tabindex="-1"
      aria-hidden="true"
      @change="onInputChange"
    >
  </div>
</template>
