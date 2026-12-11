/**
 * Fixture для tests/loader.test.ts: патч с legacy-ключом (бывший алиас
 * «silver») — загрузчик принимает его с deprecation-warning, ремэпя на
 * роль-преемника (до 0.10; затем — ошибка валидатора).
 */
import type { SkSkinPatch } from '../../src/skin/types'

export default {
  defaults: {
    silver: 'bg-[#ff0000]',
  },
} satisfies SkSkinPatch
