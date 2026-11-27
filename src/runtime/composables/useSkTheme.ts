/**
 * @file src/runtime/composables/useSkTheme.ts
 * Доступ к глобальной теме skob-ui (уровень 2): переопределения, переданные
 * потребителем в опцию модуля `theme`, попадают в runtimeConfig.
 * Компоненты пака учитывают их сами (resolve-функции пресетов); composable
 * нужен, чтобы читать тему в своём коде.
 */
import { useRuntimeConfig } from '#imports'
import type { SkThemeConfig } from '../../theme/types'

/** Глобальная тема skob-ui. Пустой объект, если потребитель ничего не задал. */
export function useSkTheme(): SkThemeConfig {
  const config = useRuntimeConfig()
  const skobUi = (config.public as { skobUi?: { theme?: SkThemeConfig } }).skobUi
  return skobUi?.theme ?? {}
}
