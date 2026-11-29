/**
 * skob-ui: тема для Tailwind CSS 3 в виде сериализуемого объекта `theme.extend`.
 * Типы для tw3Extend.js (сам файл — обычный JS: `skob-ui/tw3-plugin`
 * импортируется из tailwind.config.js потребителя без TS-тулчейна).
 */
export declare const skTw3Extend: {
  readonly colors: {
    readonly 'base-deep': string
    readonly 'base-mid': string
    readonly 'base-soft': string
    readonly graphite: string
    readonly 'graphite-soft': string
    readonly 'slate-warm': string
    readonly 'slate-light': string
    readonly silver: string
    readonly ivory: string
    readonly 'ivory-muted': string
    readonly 'ivory-faint': string
    readonly panel: string
    readonly 'panel-border': string
    readonly 'panel-border-strong': string
    readonly 'panel-raised': string
    readonly 'panel-overlay': string
    readonly backdrop: string
    readonly 'wash-soft': string
    readonly wash: string
    readonly 'wash-strong': string
    readonly 'wash-heavy': string
    readonly shadow: string
    readonly 'shadow-strong': string
    readonly success: string
    readonly error: string
    readonly warn: string
  }
  readonly borderRadius: {
    readonly check: string
    readonly item: string
    readonly control: string
    readonly panel: string
    readonly pill: string
  }
  readonly transitionTimingFunction: {
    readonly silk: string
  }
}
