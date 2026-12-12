/**
 * @file src/runtime/composables/useSkSkin.ts
 * Активная шкурка skob-ui: готовый комплект из сборки (правило сборки
 * шкурки: резолв выполняется до показа страницы — в setup модуля; здесь
 * только выбор готового, без patchSkin/resolveSkin на вызове).
 *
 * Комплекты лежит в виртуальном модуле #build/skob-ui/skins.mjs, который
 * генерирует модуль при сборке: 'default' — активная шкурка (дефолтная +
 * патч потребителя skin/skinFile), остальные — слаги из опции `skins`.
 * Переключение на лету — setSkSkin(slug): компоненты, читающие useSkSkin()
 * внутри computed, перекрашиваются сами. Произвольный патч на лету —
 * setSkSkinPatch(patch): инструмент редактора, комплект резолвится один раз
 * на вызов. Вне Nuxt-контекста (юнит-тесты) — модульная ссылка состояния.
 */
import { shallowRef } from 'vue'
import type { Ref } from 'vue'
import { useState } from '#imports'
import { skSkinKits } from '#build/skob-ui/skins.mjs'
import { defaultSkin } from '../../skin/defaultSkin'
import { patchSkin, resolveSkin } from '../../skin/resolveSkin'
import { expandSkinDefaults } from '../../skin/deriveRoles'
import { remapLegacyPatch } from '../../skin/legacyAliases'
import type { SkSkinPatch } from '../../skin/types'

type SkSkinComponents = typeof defaultSkin.components

/** Маркер режима произвольного патча (редактор) в состоянии активной шкурки. */
const PATCH_SLUG = '__patch__'

/** Состояние вне Nuxt-контекста (юнит-тесты) и комплект произвольного патча. */
const fallbackSlug = shallowRef('default')
const patchKit = shallowRef<SkSkinComponents | null>(null)
let patchWarnShown = false

/** Состояние активной шкурки: useState — на сервере на запрос (запросы не
 *  влияют друг на друга), на клиенте — на приложение; в payload страницы
 *  уходит только слаг, не комплект. Вне Nuxt-контекста — модульная ссылка. */
function skinSlugRef(): Ref<string> {
  try {
    return useState<string>('sk-skin-slug', () => 'default')
  } catch {
    return fallbackSlug
  }
}

/** Переключить на готовую шкурку из сборки: 'default' (активная шкурка:
 *  дефолтная + патч потребителя) или слаг из опции модуля `skins`.
 *  Шкурки нет в сборке — переключения нет, в консоли ошибка с подсказкой:
 *  классов такой шкурки в CSS нет, компоненты остались бы без цветов. */
export function setSkSkin(slug: string): void {
  if (!Object.hasOwn(skSkinKits, slug)) {
    console.error(
      `[skob-ui] шкурка «${slug}» не включена в сборку — переключение отклонено. ` +
      `Добавьте слаг в опцию skins модуля (nuxt.config: skobUi: { skins: ['${slug}'] }). ` +
      `В сборке есть: ${Object.keys(skSkinKits).join(', ')}`,
    )
    return
  }
  skinSlugRef().value = slug
}

/** Произвольный патч поверх дефолтной — инструмент редактора (/skin):
 *  комплект резолвится здесь, один раз на вызов, а не на вызове useSkSkin.
 *  В dev — предупреждение один раз за сессию: для готовых шкурок нужны
 *  `skins` + setSkSkin; возврат к готовой — setSkSkin('default'). На сервере
 *  вызов игнорируется: состояние активной шкурки там — на запрос.
 *  Legacy-ключи патча (бывшие алиасы) ремэпятся на роли-преемники —
 *  поддержка до 0.10. */
export function setSkSkinPatch(patch: SkSkinPatch | undefined): void {
  if (import.meta.server) return
  const { defaults } = remapLegacyPatch(patch)
  const effective = defaults === undefined ? (patch ?? {}) : { ...patch, defaults }
  const merged = patchSkin(defaultSkin, effective)
  patchKit.value = resolveSkin(merged, expandSkinDefaults(merged.defaults)).components
  if (import.meta.dev && !patchWarnShown) {
    patchWarnShown = true
    console.warn(
      '[skob-ui] setSkSkinPatch собирает шкурку на клиенте — это инструмент редактора. ' +
      'Для готовых шкурок задайте опцию skins модуля и переключайте setSkSkin(slug); ' +
      "возврат к активной шкурке — setSkSkin('default')",
    )
  }
  skinSlugRef().value = PATCH_SLUG
}

/** Активная шкурка: готовый комплект (строки с подставленными ролями) —
 *  раздел components; defaults — через `skob-ui/skin`. Ссылки на комплекты
 *  стабильны между вызовами; вызов внутри computed компонента делает его
 *  реактивным к setSkSkin. */
export function useSkSkin(): SkSkinComponents {
  const slug = skinSlugRef().value
  if (slug === PATCH_SLUG) {
    return patchKit.value ?? (skSkinKits.default as SkSkinComponents)
  }
  return (skSkinKits[slug] ?? skSkinKits.default) as SkSkinComponents
}
