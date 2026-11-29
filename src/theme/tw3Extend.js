/**
 * @file src/theme/tw3Extend.js
 * skob-ui: тема для Tailwind CSS 3 в виде сериализуемого объекта `theme.extend`.
 *
 * Nuxt-модуль вколачивает его в конфиг потребителя через хук
 * `tailwindcss:config`. Объект состоит только из строк — @nuxtjs/tailwindcss
 * сериализует такие мутации в генерируемый конфиг без потери HMR.
 *
 * Значения ссылаются на переменные дефолтной темы (tokens.css): перекраска =
 * правка переменных, конфиг трогать не нужно.
 * Для ручного подключения вне Nuxt — tw3Plugin.js оборачивает extend в плагин.
 *
 * Файл — обычный JS (не TS): `skob-ui/tw3-plugin` импортируется из
 * tailwind.config.js потребителя, где TS-тулчейна может не быть.
 * Типы для TS-потребителей лежат рядом, в tw3Extend.d.ts.
 */

/** Тема Luminary для Tailwind 3: цвета и easing на CSS-переменных */
export const skTw3Extend = {
  colors: {
    'base-deep': 'var(--color-base-deep)',
    'base-mid': 'var(--color-base-mid)',
    'base-soft': 'var(--color-base-soft)',
    graphite: 'var(--color-graphite)',
    'graphite-soft': 'var(--color-graphite-soft)',
    'slate-warm': 'var(--color-slate-warm)',
    'slate-light': 'var(--color-slate-light)',
    silver: 'var(--color-silver)',
    ivory: 'var(--color-ivory)',
    'ivory-muted': 'var(--color-ivory-muted)',
    'ivory-faint': 'var(--color-ivory-faint)',
    panel: 'var(--color-panel)',
    'panel-border': 'var(--color-panel-border)',
    'panel-border-strong': 'var(--color-panel-border-strong)',
    'panel-raised': 'var(--color-panel-raised)',
    'panel-overlay': 'var(--color-panel-overlay)',
    backdrop: 'var(--color-backdrop)',
    'wash-soft': 'var(--color-wash-soft)',
    wash: 'var(--color-wash)',
    'wash-strong': 'var(--color-wash-strong)',
    'wash-heavy': 'var(--color-wash-heavy)',
    shadow: 'var(--color-shadow)',
    'shadow-strong': 'var(--color-shadow-strong)',
    success: 'var(--color-success)',
    error: 'var(--color-error)',
    warn: 'var(--color-warn)',
  },
  borderRadius: {
    check: 'var(--radius-check)',
    item: 'var(--radius-item)',
    control: 'var(--radius-control)',
    panel: 'var(--radius-panel)',
    pill: 'var(--radius-pill)',
  },
  transitionTimingFunction: {
    silk: 'var(--ease-silk)',
  },
}
