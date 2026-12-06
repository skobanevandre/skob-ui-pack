/**
 * @file src/runtime/composables/useSkLocale.ts
 * Локаль skob-ui: словарь пользовательских текстов компонентов.
 *
 * Значение по умолчанию приходит из опции модуля `locale` (runtimeConfig),
 * само состояние живёт в useState — переключение из любого места приложения
 * (`useSkLocale().locale.value = 'en'`) меняет тексты всех компонентов сразу.
 * Компоненты пака читают `dict` и не хранят вшитых текстов.
 */
import { computed, useRuntimeConfig, useState } from '#imports'
import type { ComputedRef, Ref } from '#imports'
import { resolveSkLocale } from '../locales'
import type { SkLocale, SkLocaleDictionary } from '../locales/types'

export interface SkLocaleState {
  /** Текущая локаль; запись сюда переключает тексты всех компонентов. */
  locale: Ref<SkLocale>
  /** Словарь текущей локали. */
  dict: ComputedRef<SkLocaleDictionary>
}

/** Локаль и словарь skob-ui. */
export function useSkLocale(): SkLocaleState {
  const config = useRuntimeConfig()
  const skobUi = (config.public as { skobUi?: { locale?: string } }).skobUi
  const locale = useState<SkLocale>('sk-locale', () => (skobUi?.locale as SkLocale) ?? 'ru')
  const dict = computed(() => resolveSkLocale(locale.value))
  return { locale, dict }
}
