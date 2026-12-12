/**
 * @file src/skin/kits.ts
 * Готовые комплекты шкурки — сборка до показа страницы (правило сборки
 * шкурки, 2026-12-12): резолв выполняется здесь, при сборке приложения
 * (setup модуля пака, генератор сейфлиста сайта), и после показа страницы
 * не вызывается ни разу — рантайм только выбирает готовый комплект
 * (setSkSkin в useSkSkin).
 */
import { defaultSkin } from './defaultSkin'
import { patchSkin, resolveSkin } from './resolveSkin'
import { expandSkinDefaults } from './deriveRoles'
import type { SkSkinPatch } from './types'

/** Раздел components готового комплекта: строки с подставленными ролями. */
export type SkSkinKitComponents = typeof defaultSkin.components

/**
 * Готовый комплект: дефолтная шкурка + патч, роли подставлены (резолв по
 * расширенной карте — слоты + производные роли (on-* и *-subtle) +
 * legacy-алиасы). Для готовой шкурки из skSkins патч — она сама; для
 * активной — патч потребителя (skin/skinFile).
 */
export function buildSkinKit(patch?: SkSkinPatch): SkSkinKitComponents {
  const merged = patchSkin(defaultSkin, patch)
  return resolveSkin(merged, expandSkinDefaults(merged.defaults)).components
}
