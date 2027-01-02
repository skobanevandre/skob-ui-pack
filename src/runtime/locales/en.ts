/**
 * @file src/runtime/locales/en.ts
 * Английский словарь skob-ui — американские конвенции: неделя начинается
 * с воскресенья, дата в маске — месяц, день, год (MM/DD/YYYY).
 */
import type { SkLocaleDictionary } from './types'

export const skLocaleEn: SkLocaleDictionary = {
  common: {
    close: 'Close',
    clear: 'Clear',
  },
  datePicker: {
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    weekdays: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
    firstDayOfWeek: 0,
    mask: { order: 'mdy', separator: '/' },
    placeholder: 'Select a date',
    prevMonth: 'Previous month',
    nextMonth: 'Next month',
    prevYear: 'Previous year',
    nextYear: 'Next year',
  },
  workCalendar: {
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    weekdays: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
    firstDayOfWeek: 0,
    prevMonth: 'Previous month',
    nextMonth: 'Next month',
  },
  timePicker: {
    placeholder: 'Select a time',
  },
  pagination: {
    prev: 'Previous',
    next: 'Next',
    info: (page, totalPages, total) => `${page} / ${totalPages} · ${total} ${total === 1 ? 'row' : 'rows'}`,
  },
  table: {
    empty: 'No data',
    info: (page, totalPages, total) => `${page} / ${totalPages} · ${total} ${total === 1 ? 'row' : 'rows'}`,
    prev: 'Previous',
    next: 'Next',
  },
  pager: {
    prevHint: 'Previous',
    nextHint: 'Next',
  },
  confirmDialog: {
    title: 'Confirmation',
    confirm: 'Confirm',
    cancel: 'Cancel',
  },
  colorPicker: {
    aria: 'Color picker',
    save: 'Save',
  },
  select: {
    empty: '—',
    remove: 'Remove',
    clear: 'Clear selection',
  },
  autocomplete: {
    empty: 'Nothing found',
    loading: 'Loading…',
    clear: 'Clear selection',
  },
  suggestInput: {
    empty: 'Nothing found',
    loading: 'Loading…',
  },
  commandPalette: {
    placeholder: 'Search commands…',
    empty: 'Nothing found',
    aria: 'Command palette',
  },
  skipLink: {
    label: 'Skip to content',
  },
  input: {
    clear: 'Clear',
  },
  fileUpload: {
    label: 'Choose files',
    hint: 'Drag files here or click to browse',
    uploading: 'Uploading…',
  },
  dropdownMenu: {
    aria: 'Menu',
  },
  contextMenu: {
    aria: 'Context menu',
  },
  rating: {
    starAria: (value, max) => `${value} of ${max}`,
  },
  otpInput: {
    cellAria: (index, length) => `Digit ${index} of ${length}`,
  },
  breadcrumbs: {
    hiddenAria: (count) => `Show hidden items (${count})`,
  },
}
