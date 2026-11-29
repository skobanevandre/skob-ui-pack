/**
 * Fixture для tests/loader.test.ts: файл темы в форме потребителя
 * (`export default` + satisfies). Импорт типа относительный, потому что
 * в тестах пака нет установленного пакета skob-ui.
 */
import type { SkThemeConfig } from '../../src/theme/types'

export default {
  button: { root: 'rounded-none px-2' },
  card: { root: 'border-2 shadow-none' },
} satisfies SkThemeConfig
