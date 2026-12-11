/**
 * @file src/skin/index.ts
 * Публичный барель шкурок (экспорт сабпаса `skob-ui/skin`):
 * формат, резолвер, дефолтная шкурка и восемь готовых шкурок-тем.
 */
export { defaultSkin } from './defaultSkin'
export { patchSkin, resolveSkin } from './resolveSkin'
export { loadSkinFile } from './loader'
export { skSkinComponents } from './types'
export type { SkSkinPatch } from './types'
export { skSkins } from '../skins/themes'
