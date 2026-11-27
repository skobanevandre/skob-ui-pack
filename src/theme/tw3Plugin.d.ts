/**
 * skob-ui: тема для Tailwind CSS 3 в виде плагина.
 * Типы для tw3Plugin.js. Подключение: import skobUi from 'skob-ui/tw3-plugin'
 */
declare const skTw3Plugin: {
  handler: () => void
  config: {
    theme: {
      extend: typeof import('./tw3Extend')['skTw3Extend']
    }
  }
}

export default skTw3Plugin
