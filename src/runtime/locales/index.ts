/**
 * @file src/runtime/locales/index.ts
 * Реестр словарей локали skob-ui и резолв: локаль → словарь.
 * Неизвестная локаль — базовый русский, как до введения локалей.
 * Типы живут в модуле типов рядом и здесь не реэкспортируются: сайт-копия
 * этого файла лежит в auto-import каталоге, и реэкспорт делал бы имена
 * типов дублирующимися (warning «Duplicated imports» у потребителя).
 */
import { skLocaleEn } from './en'
import { skLocaleRu } from './ru'
import type { SkLocale, SkLocaleDictionary } from './types'

const dictionaries: Record<SkLocale, SkLocaleDictionary> = {
  ru: skLocaleRu,
  en: skLocaleEn,
}

/** Словарь локали; неизвестная локаль показывает базовый русский. */
export function resolveSkLocale(locale: string): SkLocaleDictionary {
  return dictionaries[locale as SkLocale] ?? skLocaleRu
}
