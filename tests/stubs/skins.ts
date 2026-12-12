/**
 * Заглушка виртуального модуля #build/skob-ui/skins.mjs (алиас в
 * vitest.config.ts): комплекты настоящие, собраны той же buildSkinKit —
 * юнит-тесты resolve-функций ожидают от useSkSkin() настоящие строки
 * дефолтной шкурки, а тесты переключения — различимые комплекты.
 */
import { buildSkinKit } from '../../src/skin/kits'
import { skinLight } from '../../src/skins/themes'

export const skSkinKits = {
  default: buildSkinKit(),
  light: buildSkinKit(skinLight),
}
