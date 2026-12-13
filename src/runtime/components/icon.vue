<script setup lang="ts">
import { computed } from 'vue'
// Локальный импорт: реестр в utils/skIcons.ts — registerSkIcons расширяет его к первой отрисовке
import { getSkIconDef, skIconNames } from '../utils/skIcons'

/**
 * SkIcon — иконка из семантического реестра пака.
 * Размер 1em, цвет currentColor — наследует от родителя. Две ветки шаблона:
 * stroke-иконка реестра (массив путей) и файловая иконка из registerSkIcons —
 * разметка svg-файла рисуется как есть, размер и скрытие от скринридера
 * задаёт оболочка.
 * Между корневыми ветками v-if/v-else-if в шаблоне не должно быть узлов —
 * даже HTML-комментарий: компилятор переносит его внутрь следующей ветки,
 * ветка становится фрагментом, и SSR-кодген перестаёт наследовать attrs —
 * class снаружи не доходит до svg на сервере (ловушка этого бага;
 * на клиенте runtime компенсирует — filterSingleRoot пропускает
 * comment-vnode при поиске одно-узлового корня).
 */
interface Props {
  /** Имя иконки из реестра пака или зарегистрированная через registerSkIcons */
  name: string
}

const props = defineProps<Props>()

const def = computed(() => getSkIconDef(props.name))

if (import.meta.dev && !getSkIconDef(props.name)) {
  console.warn(
    `[SkIcon] неизвестная иконка: "${props.name}". Реестр: ${skIconNames().join(', ')}. ` +
    'Свои иконки добавляет registerSkIcons()'
  )
}
</script>

<template>
  <svg
    v-if="Array.isArray(def)"
    xmlns="http://www.w3.org/2000/svg"
    width="1em"
    height="1em"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path v-for="path in def" :key="path" :d="path" />
  </svg>
  <svg
    v-else-if="def"
    xmlns="http://www.w3.org/2000/svg"
    width="1em"
    height="1em"
    :viewBox="def.viewBox"
    aria-hidden="true"
    v-html="def.body"
  />
</template>
