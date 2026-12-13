/**
 * Шим для проверки типов пака вне Nuxt-приложения (vue-tsc --noEmit):
 * в проекте-потребителе алиас #imports резолвится генератором Nuxt
 * (.nuxt/imports.d.ts), а флаги import.meta.dev/client/server объявляет nitro.
 * Сигнатуры повторяют их по членам один в один, чтобы слияние объявлений
 * в проекте-потребителе (если файл попадёт в его программу) было бесконфликтным.
 * На рантайм не влияет — только типы.
 *
 * Файл — глобальный скрипт (без верхнеуровневых import/export): тогда
 * `declare module '#imports'` — объявление модуля, а не дополнение,
 * и `interface ImportMeta` верхнего уровня — глобальное расширение
 * (через declare global в глобальном .d.ts оно молча не применяется).
 * `import type { Ref }` — внутри блока объявления: так Ref в сигнатуре
 * useState указывает на реальный тип из vue, а не на any (skipLibCheck
 * молча пропускает неразрешённые имена в .d.ts).
 */
declare module '#imports' {
  import type { Ref } from 'vue'

  export { computed } from 'vue'
  export type { ComputedRef, Ref } from 'vue'
  export function useRuntimeConfig(): { public: Record<string, unknown> }
  export function useState<T>(key?: string, init?: () => T | Ref<T>): Ref<T>
}

declare module '#build/skob-ui/skins.mjs' {
  /** Готовые комплекты шкурки: слаг -> раздел components (строки с
   *  подставленными ролями). Содержимое генерирует модуль при сборке:
   *  'default' — активная шкурка (дефолтная + патч потребителя),
   *  остальные — слаги опции `skins`. У потребителя этот шим не
   *  действует: импорт резолвится в настоящий skins.mjs, тип к нему
   *  даёт сосед skins.d.mts, генерируемый модулем (skinsDtsTemplate
   *  в module.ts) — иначе тип выводится из JS-литерала без индексной
   *  подписи, и useSkSkin() у потребителя падает с TS7053. Шим нужен
   *  только typecheck пака вне Nuxt: файла skins.mjs в репо нет,
   *  резолв проваливается в это объявление. */
  export const skSkinKits: Record<string, typeof import('../../skin/defaultSkin')['defaultSkin']['components']>
}

interface ImportMeta {
  dev?: boolean
  client?: boolean
  server?: boolean
}
