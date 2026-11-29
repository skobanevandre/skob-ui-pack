/**
 * Fixture для tests/loader.test.ts: модуль БЕЗ export default —
 * загрузчик должен упасть с понятной ошибкой, а не отдать пространство имён.
 */
export const notATheme = { button: { root: 'rounded-none' } }
