/**
 * Шим для проверки типов пака вне Nuxt-приложения: в проекте-потребителе
 * алиас #imports резолвится генератором Nuxt (.nuxt/imports.d.ts).
 * На рантайм не влияет — только типы.
 */
declare module '#imports' {
  export function useRuntimeConfig(): {
    public: Record<string, unknown>
  }
}
