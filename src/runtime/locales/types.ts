/**
 * @file src/runtime/locales/types.ts
 * Типы словарей локали skob-ui.
 *
 * Словарь — это всё, что компонент показывает пользователю и что зависит
 * от языка: названия месяцев и дней недели, кнопки, empty-state, aria-метки.
 * Значения трёх видов: строка показывается как есть, массив — набор названий,
 * функция собирает текст из параметров (плюрализация, aria с числами).
 * Форматные вещи (порядок частей даты в маске, первый день недели, локаль
 * сортировки) тоже живут в словаре — компоненты не хардкодят ни одну
 * локале-зависимую конвенцию.
 */

/** Поддерживаемые локали пака. */
export type SkLocale = 'ru' | 'en'

/** Порядок частей даты в маске ввода календаря. */
export type SkDateMaskOrder = 'dmy' | 'mdy'

/** Описатель маски даты: порядок «день-месяц-год» или «месяц-день-год» и разделитель. */
export interface SkDateMask {
  /** Порядок частей: `dmy` — день, месяц, год (ru); `mdy` — месяц, день, год (en). */
  order: SkDateMaskOrder
  /** Разделитель частей: «.» в ru, «/» в en. */
  separator: string
}

/**
 * Словарь пользовательских текстов skob-ui. Базовый — русский: до введения
 * локалей все эти строки были вшиты в компоненты именно в таком виде.
 */
export interface SkLocaleDictionary {
  /** Общие тексты нескольких компонентов. */
  common: {
    /** Кнопка-крестик закрытия (dialog, alert, toaster, confirmDialog). */
    close: string
    /** Кнопка-крестик очистки поля (input). */
    clear: string
  }
  datePicker: {
    /** Полные названия месяцев, январь — декабрь. */
    months: string[]
    /** Короткие названия дней недели, начиная с первого дня недели. */
    weekdays: string[]
    /** Первый день недели: 0 — воскресенье, 1 — понедельник. */
    firstDayOfWeek: 0 | 1
    /** Маска ввода даты с клавиатуры. */
    mask: SkDateMask
    /** Подсказка поля, когда дата не выбрана (если проп placeholder не задан). */
    placeholder: string
    prevMonth: string
    nextMonth: string
    prevYear: string
    nextYear: string
  }
  workCalendar: {
    months: string[]
    weekdays: string[]
    firstDayOfWeek: 0 | 1
    prevMonth: string
    nextMonth: string
  }
  timePicker: {
    /** Подсказка поля, когда время не выбрано (если проп placeholder не задан). */
    placeholder: string
  }
  pagination: {
    prev: string
    next: string
    /** Инфо-строка «страница / всего · N записей»; плюрализация внутри. */
    info: (page: number, totalPages: number, total: number) => string
  }
  table: {
    /** Empty-state: ни одной строки после фильтрации/сортировки. */
    empty: string
    /** Инфо-строка внутреннего пейджера; плюрализация внутри. */
    info: (page: number, totalPages: number, total: number) => string
    prev: string
    next: string
  }
  pager: {
    /** Подсказка-ссылка «назад», если у пункта не задан свой hint. */
    prevHint: string
    nextHint: string
  }
  confirmDialog: {
    title: string
    confirm: string
    cancel: string
  }
  colorPicker: {
    /** Дефолтный aria-label кубика-триггера и панели палитры свотчей (если потребитель не передал свой aria-label). */
    aria: string
    /** Кнопка подвала палитры, оставляющая выбранный цвет («Отмена» переиспользует confirmDialog.cancel). */
    save: string
  }
  select: {
    /** Текст триггера без выбора и без placeholder. */
    empty: string
    /** aria-крестик на чипсе в multi-режиме. */
    remove: string
    /** aria-крестик полной очистки выбора. */
    clear: string
  }
  autocomplete: {
    /** Список пуст — совпадений нет (если проп emptyText не задан). */
    empty: string
    /** Список во время загрузки вариантов. */
    loading: string
    /** aria-крестик очистки выбора. */
    clear: string
  }
  suggestInput: {
    /** Список подсказок пуст (если проп emptyText не задан). */
    empty: string
    /** Список во время загрузки подсказок. */
    loading: string
  }
  commandPalette: {
    /** Подсказка поля поиска (если проп placeholder не задан). */
    placeholder: string
    /** Список пуст — совпадений нет. */
    empty: string
    /** aria-метка диалога палитры. */
    aria: string
  }
  skipLink: {
    /** Текст ссылки (если проп label не задан). */
    label: string
  }
  input: {
    /** aria-крестик очистки значения. */
    clear: string
  }
  fileUpload: {
    /** Подпись плитки, если проп label не задан. */
    label: string
    /** Подсказка под подписью, если проп hint не задан. */
    hint: string
    /** Текст подписи на время загрузки (проп uploading). */
    uploading: string
  }
  dropdownMenu: {
    /** aria-метка встроенной икон-кнопки-триггера. */
    aria: string
  }
  contextMenu: {
    /** aria-метка меню. */
    aria: string
  }
  rating: {
    /** aria-метка звезды: значение из максимума. */
    starAria: (value: number, max: number) => string
  }
  otpInput: {
    /** aria-метка ячейки: символ с номером из длины кода. */
    cellAria: (index: number, length: number) => string
  }
  breadcrumbs: {
    /** aria-метка кнопки «…» раскрытия скрытых пунктов. */
    hiddenAria: (count: number) => string
  }
}
