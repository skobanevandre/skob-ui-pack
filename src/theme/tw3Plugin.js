/**
 * @file src/theme/tw3Plugin.js
 * skob-ui: тема для Tailwind CSS 3 в виде плагина — для ручного подключения
 * вне Nuxt-модуля (в tailwind.config потребителя):
 *
 *   import skobUi from 'skob-ui/tw3-plugin'
 *   export default { plugins: [skobUi] }
 *
 * В Nuxt-проектах руками подключать не нужно: модуль сам вколачивает
 * тот же набор значений (tw3Extend) через хук tailwindcss:config.
 * Значения ссылаются на переменные дефолтной темы (tokens.css) — её
 * подключите к проекту сами: `@import "skob-ui/tokens.css"`.
 *
 * Файл — обычный JS (не TS), чтобы импорт работал из tailwind.config.js
 * без TS-тулчейна. Типы для TS-потребителей — рядом, в tw3Plugin.d.ts.
 */
// Расширение в подпути обязательно: без него импорт падает в чистом
// Node ESM (у tailwindcss v3 нет exports-карты, файл plugin.js в корне)
import plugin from 'tailwindcss/plugin.js'
import { skTw3Extend } from './tw3Extend.js'

export default plugin(function () {}, {
  theme: {
    extend: skTw3Extend,
  },
})
