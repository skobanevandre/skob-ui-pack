/**
 * @file src/runtime/locales/ru.ts
 * Русский словарь skob-ui — базовая локаль: до введения локалей все эти
 * строки были вшиты в компоненты в таком же виде.
 */
import type { SkLocaleDictionary } from './types'

/** Русское плюрализованное слово: строка/строки/строк (11 — строк, 21 — строка). */
export function pluralRu(n: number, forms: [string, string, string]): string {
  const mod100 = Math.abs(n) % 100
  const mod10 = mod100 % 10
  if (mod100 >= 11 && mod100 <= 14) return forms[2]
  if (mod10 === 1) return forms[0]
  if (mod10 >= 2 && mod10 <= 4) return forms[1]
  return forms[2]
}

export const skLocaleRu: SkLocaleDictionary = {
  common: {
    close: 'Закрыть',
    clear: 'Очистить',
  },
  datePicker: {
    months: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
    weekdays: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
    firstDayOfWeek: 1,
    mask: { order: 'dmy', separator: '.' },
    placeholder: 'Выберите дату',
    prevMonth: 'Предыдущий месяц',
    nextMonth: 'Следующий месяц',
    prevYear: 'Предыдущий год',
    nextYear: 'Следующий год',
  },
  workCalendar: {
    months: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
    weekdays: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
    firstDayOfWeek: 1,
    prevMonth: 'Предыдущий месяц',
    nextMonth: 'Следующий месяц',
  },
  timePicker: {
    placeholder: 'Выберите время',
  },
  pagination: {
    prev: 'Назад',
    next: 'Вперёд',
    info: (page, totalPages, total) => `${page} / ${totalPages} · ${total} ${pluralRu(total, ['строка', 'строки', 'строк'])}`,
  },
  table: {
    empty: 'Нет данных',
    info: (page, totalPages, total) => `${page} / ${totalPages} · ${total} ${pluralRu(total, ['строка', 'строки', 'строк'])}`,
    prev: 'Назад',
    next: 'Вперёд',
  },
  pager: {
    prevHint: 'Назад',
    nextHint: 'Вперёд',
  },
  confirmDialog: {
    title: 'Подтверждение',
    confirm: 'Подтвердить',
    cancel: 'Отмена',
  },
  colorPicker: {
    aria: 'Выбор цвета',
    save: 'Сохранить',
  },
  select: {
    empty: '—',
    remove: 'Убрать',
    clear: 'Очистить выбор',
  },
  autocomplete: {
    empty: 'Ничего не найдено',
    loading: 'Загрузка…',
    clear: 'Очистить выбор',
  },
  suggestInput: {
    empty: 'Ничего не найдено',
    loading: 'Загрузка…',
  },
  commandPalette: {
    placeholder: 'Поиск команд…',
    empty: 'Ничего не найдено',
    aria: 'Палитра команд',
  },
  skipLink: {
    label: 'Перейти к содержимому',
  },
  input: {
    clear: 'Очистить',
  },
  fileUpload: {
    label: 'Выберите файлы',
    hint: 'Перетащите файлы сюда или нажмите для выбора',
    uploading: 'Загрузка…',
  },
  dropdownMenu: {
    aria: 'Меню',
  },
  contextMenu: {
    aria: 'Контекстное меню',
  },
  rating: {
    starAria: (value, max) => `${value} из ${max}`,
  },
  otpInput: {
    cellAria: (index, length) => `Символ ${index} из ${length}`,
  },
  breadcrumbs: {
    hiddenAria: (count) => `Показать скрытые пункты (${count})`,
  },
}
