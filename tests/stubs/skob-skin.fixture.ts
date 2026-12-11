/**
 * Fixture для tests/loader.test.ts: файл шкурки в форме потребителя
 * (`export default` + satisfies). Импорт типа относительный, потому что
 * в тестах пака нет установленного пакета skob-ui.
 */
import type { SkSkinPatch } from '../../src/skin/types'

export default {
  defaults: {
    'surface-sunken': 'bg-[#101010]',
  },
  components: {
    button: { root: 'rounded-none px-2' },
    card: { root: 'border-2 shadow-none' },
  },
} satisfies SkSkinPatch
