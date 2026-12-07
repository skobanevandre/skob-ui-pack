# skob-ui

[English](README.md) · **Русский**

UI-компоненты для Nuxt: компоненты `Sk*`, стили на Tailwind CSS, тема на CSS-переменных.
Классы компонентов собирает Tailwind вашего проекта, поэтому его тема учитывается сама.
Работает с Tailwind CSS 3 и 4.

Документация и живые примеры — [ui.skobanev.ru](https://ui.skobanev.ru).

> v0.9.0-alpha. В паке: Button, Input, EmailInput, PhoneInput, Label,
> Checkbox, Toggle, Select, Autocomplete, SuggestInput, ColorPicker, DatePicker,
> TimePicker,
> OtpInput, ConfirmDialog, Dialog, Popover, Tooltip, Toaster, Icon,
> Table (+TableItem), Tabs (+TabPanel), Accordion (+AccordionPanel),
> Pagination, Badge, Alert, Card, WorkCalendar,
> Navbar, SideNav, Breadcrumbs, BottomNav, Pager, Steps,
> Anchor, AnchorPanel, DropdownMenu, ContextMenu, CommandPalette,
> SkipLink, Fieldset, Rating.

## Установка

```bash
npm i skob-ui

# то же самое другими менеджерами
pnpm add skob-ui
yarn add skob-ui
```

Подключение — одна строка в nuxt.config:

```ts
export default defineNuxtConfig({
  modules: ['skob-ui'],
})
```

Модуль сам регистрирует компоненты с префиксом `Sk` и подключает тему.
Проверьте установку — вставьте кнопку в любой шаблон:

```vue
<template>
  <SkButton>Работает</SkButton>
</template>
```

## Опции

Настройки модуля задаются ключом `skobUi`:

```ts
export default defineNuxtConfig({
  modules: ['skob-ui'],
  skobUi: {
    prefix: 'Sk',   // префикс имён компонентов
    tokens: true,   // подключить токены темы для Tailwind 3
    theme: {},      // глобальная тема: классы секций поверх пресетов
    locale: 'ru',   // локаль текстов компонентов: 'ru' | 'en'
  },
})
```

| Опция | По умолчанию | Что делает |
|---|---|---|
| `prefix` | `'Sk'` | Префикс имён компонентов: `SkButton`, `SkInput`… |
| `tokens` | `true` | Подключает токены темы (CSS-переменные) для Tailwind 3. Tailwind 4 получает их из `theme.css` всегда. |
| `theme` | `{}` | Глобальная тема (см. «Тема» ниже) |
| `themeFile` | — | Файл глобальной темы: `export default { ... } satisfies SkThemeConfig`, путь от корня проекта. Классы из `theme` (если задан) перекрывают файловые, по компоненту целиком. |
| `locale` | `'ru'` | Локаль вшитых текстов компонентов — месяцы и дни календарей, первый день недели, маска ввода даты (`ДД.ММ.ГГГГ` / `MM/DD/YYYY`), кнопки, empty-state, aria-метки. Неизвестное значение — базовый `ru` с warning-ом в консоль. |

## Локализация

Вшитых текстов в компонентах нет: всё, что видит пользователь, приходит из
словаря локали (`useSkLocale`). Опция модуля `locale` задаёт значение по
умолчанию; локаль реактивная — одна запись переключает все компоненты сразу,
удобно для переключателя языка в приложении:

```ts
const { locale, dict } = useSkLocale()
locale.value = 'en' // все компоненты переходят на английский
dict.value.table.empty // 'No data'
```

`en` следует американским конвенциям: неделя с воскресенья, маска календаря
`MM/DD/YYYY`. Словари живут в паке (`skob-ui` → `src/runtime/locales`) —
`ru` базовая, её строки совпадают с теми, что были вшиты в компоненты до
появления локализации.

## Tailwind 3 и 4

Модуль сам подключает всё нужное, без правок tailwind-конфига потребителя:

- **Tailwind 4** — в css после `@import "tailwindcss"` вколачивается
  `@import "skob-ui/theme.css"` и `@source` на исходники пака. Из `theme.css`
  приходят и CSS-переменные темы.
- **Tailwind 3** — через хук `tailwindcss:config` добавляются content-пути пака
  и `theme.extend` с цветами темы, а токены (`skob-ui/tokens.css`) подключаются
  в начало css проекта.

В проектах с `@nuxtjs/tailwindcss` модуль `skob-ui` должен стоять в `modules`
**раньше** `@nuxtjs/tailwindcss` — иначе его хук конфигурации не сработает.
Модуль предупредит об этом в консоли.

Компоненты распространяются исходниками `.vue` — Tailwind потребителя сам
компилирует классы. Прекомпиляции нет.

## Тема: три уровня

Стиль компонента складывается из трёх слоёв. При конфликте классов побеждает
более поздний слой — конфликты решает tailwind-merge (`p-2` вытесняет `px-5 py-2.5`).

1. **Пресет пака** — JSON «компонент → секция → строка Tailwind-классов».
   Дефолтный пресет — то, как выглядит [сайт-дока](https://ui.skobanev.ru).
2. **Глобальная тема** — опция модуля `theme`: классы секций поверх пресета,
   по компонентам. Имена секций совпадают с секциями `pt`.
3. **Проп `pt`** — то же самое точечно, в месте вызова компонента.

```ts
// Уровень 2: все кнопки пака без скругления и с красным фоном
skobUi: {
  theme: {
    button: { root: 'bg-none bg-red-500' },
  },
}
```

Ту же тему можно вынести в отдельный файл — опция `themeFile`, путь от корня
проекта:

```ts
// app/skob.theme.ts
import type { SkThemeConfig } from 'skob-ui/theme'

export default {
  button: { root: 'bg-none bg-red-500' },
} satisfies SkThemeConfig
```

```ts
// nuxt.config.ts
skobUi: {
  themeFile: './app/skob.theme.ts',
}
```

В файле тема типизирована (`SkThemeConfig` из `skob-ui/theme`): опечатку в имени
компонента ловит и компилятор, и сам модуль — незнакомое имя в файле роняет
сборку с ошибкой и перечнем известных компонентов, в инлайн-теме `theme` —
предупреждением в консоли. Можно задать и файл, и `theme` одновременно:
классы из `theme` перекроют файловые, по компоненту целиком. Правка файла темы
перезапускает dev-сервер, как правка nuxt.config.

```vue
<!-- Уровень 3: одна кнопка с полной шириной -->
<SkButton :pt="{ root: { class: 'w-full' } }">Отправить</SkButton>
```

Две детали перекраски. Заливная кнопка по умолчанию красится градиентом,
а tailwind-merge не считает `background-image` и `background-color`
конфликтом — поэтому в теме и в `pt` градиент снимается явно: `bg-none bg-X`.
Inline-стили секции — только в `pt`: `style: { borderRadius: '4px' }`.

Секции компонентов: button — `root`, `icon`; input — `root`, `input`, `icon`,
`clear`; checkbox — `root`, `box`, `check`, `label`; toggle — `root`, `track`,
`thumb`, `label`; select — `root`, `trigger`, `arrow`, `clear`, `panel`,
`option`, `label`, `tag`; confirmDialog — `backdrop`, `panel`, `title`,
`message`, `footer`, `close`, `cancelButton`, `confirmButton` (кнопочные —
формы `pt` кнопки: их классы уходят во внутренние SkButton); tooltip —
`root`, `panel`, `arrow`, `message`; popover — `root`, `panel`, `content`,
`arrow`.

EmailInput и PhoneInput своей секции не имеют: это обёртки над полем,
и оба темизируются секциями `input`.

## Токены

Вся тема пака — обычные CSS-переменные на `:root`. Перекраска пака = правка
переменных, без пересборки. Имена токенов — это API: значения меняйте свободно.

Ниже все 33 токена дефолтной темы, сгруппированные по работе. Утилита — класс,
который Tailwind строит из переменной; роль — что именно токен красит или задаёт.

### Фон и текст

| Переменная | Значение | Утилита | Роль |
|---|---|---|---|
| `--color-base-deep` | `#0f1115` | `bg-base-deep`, `text-base-deep` | Самая тёмная ступень фона; им же покрашен текст на заливных кнопках |
| `--color-base-mid` | `#161a20` | `bg-base-mid` | Ступень над base-deep — основной фон поверхности, где лежат компоненты |
| `--color-base-soft` | `#1c2128` | `bg-base-soft` | Ступень над base-mid — приподнятые поверхности |
| `--color-graphite` | `#2a2e35` | `bg-graphite` | Ступень шкалы фонов над base-soft |
| `--color-graphite-soft` | `#3d424a` | `bg-graphite-soft` | Самая светлая ступень шкалы фонов |
| `--color-slate-warm` | `#6b7280` | `text-slate-warm` | Второстепенный текст: placeholder, подписи, серые дни |
| `--color-slate-light` | `#9ca3af` | `bg-slate-light` | Второй конец градиента основной кнопки |
| `--color-silver` | `#b0b8c4` | `bg-silver`, `border-silver`, `text-silver` | Акцент: градиент основной кнопки, чипы, контур фокуса |
| `--color-ivory` | `#e5e7eb` | `text-ivory`, `bg-ivory` | Основной текст; из него же детали на тёмных поверхностях |
| `--color-ivory-muted` | `#c9cdd4` | `text-ivory-muted` | Приглушённый текст: подписи, иконки |
| `--color-ivory-faint` | `rgb(156 163 175 / 0.4)` | `text-ivory-faint` | Совсем блёклый текст: дни соседних месяцев в календаре |

### Панели и рамки

| Переменная | Значение | Утилита | Роль |
|---|---|---|---|
| `--color-panel` | `rgb(22 26 32 / 0.55)` | `bg-panel` | Полупрозрачная подложка контролов: поля, триггер Select, чекбокс, тумблер, липкая шапка таблицы |
| `--color-panel-raised` | `rgb(15 17 21 / 0.85)` | `bg-panel-raised` | Плотнее panel — карточки |
| `--color-panel-overlay` | `rgb(15 17 21 / 0.95)` | `bg-panel-overlay`, `from-panel-overlay` | Почти непрозрачная — всплывающие панели Select, диалоги, градиенты стрелок табов |
| `--color-panel-border` | `rgb(156 163 175 / 0.08)` | `border-panel-border` | Основная рамка панелей и контролов |
| `--color-panel-border-strong` | `rgb(156 163 175 / 0.2)` | `border-panel-border-strong` | Рамка при наведении |
| `--color-backdrop` | `rgb(8 10 13 / 0.6)` | `bg-backdrop` | Затемнение с блюром под открытым ConfirmDialog |

### Hover-подложки (washes)

| Переменная | Значение | Утилита | Роль |
|---|---|---|---|
| `--color-wash-soft` | `rgb(176 184 196 / 0.05)` | `bg-wash-soft` | Едва заметный hover: text-кнопки, строки таблицы, кнопка secondary |
| `--color-wash` | `rgb(176 184 196 / 0.08)` | `bg-wash` | Обычный hover: опции Select, полоса колеса времени |
| `--color-wash-strong` | `rgb(176 184 196 / 0.14)` | `bg-wash-strong` | Выделение: сегодня в календаре, выбранные чипы, фокус опций |
| `--color-wash-heavy` | `rgb(176 184 196 / 0.22)` | `bg-wash-heavy` | Hover на выделенном: сегодня в календаре |

### Тени

| Переменная | Значение | Утилита | Роль |
|---|---|---|---|
| `--color-shadow` | `rgb(0 0 0 / 0.35)` | `shadow-[0_8px_30px_var(--color-shadow)]` | Обычная тень панелей и карточек |
| `--color-shadow-strong` | `rgb(0 0 0 / 0.45)` | `shadow-[0_24px_80px_var(--color-shadow-strong)]` | Тень открытого диалога |

### Статусы (severity)

| Переменная | Значение | Утилита | Роль |
|---|---|---|---|
| `--color-success` | `#4ade80` | `bg-success`, `text-success` | Позитив: кнопки, алерты, галочка чекбокса |
| `--color-error` | `#f87171` | `bg-error`, `text-error` | Ошибка и деструктивные действия |
| `--color-warn` | `#fbbf24` | `bg-warn`, `text-warn` | Предупреждение |

### Форма и движение

| Переменная | Значение | Утилита | Роль |
|---|---|---|---|
| `--radius-check` | `5px` | `rounded-check` | Чекбокс |
| `--radius-item` | `8px` | `rounded-item` | Мелкие элементы: тултип, клетки календаря, кнопки пагинации |
| `--radius-control` | `10px` | `rounded-control` | Контролы: поля, кнопки-триггеры, панели Select |
| `--radius-panel` | `14px` | `rounded-panel` | Крупные поверхности: карточки, диалоги |
| `--radius-pill` | `9999px` | `rounded-pill` | Таблетки: кнопки, тумблер, Badge, чипы. Значение ≤12px читается как прямые углы |
| `--font-sans` | `"Montserrat", ui-sans-serif, system-ui, sans-serif` | `font-sans` | Шрифт всех компонентов пака |
| `--ease-silk` | `cubic-bezier(0.16, 1, 0.3, 1)` | `ease-silk` | Кривая всех переходов и анимаций |

Перекрасить пак целиком можно в css своего проекта — объявите те же
переменные с новыми значениями:

- **Tailwind 4** — переменные в `@theme` своего css (позднее объявление побеждает);
- **Tailwind 3** — переменные на `:root` в css, который подключается после
  токенов пака (токены вколачиваются в начало, поэтому обычный css проекта
  побеждает).

Пресеты компонентов ссылаются на эти переменные через имена утилит
(`bg-silver`, `text-base-deep`) — перекраска доходит до каждого компонента.

## Пресет кнопки целиком

Так пресет выглядит в исходнике (`skob-ui/utils`):

```json
{
  "base": "inline-flex items-center justify-center gap-2 leading-none select-none font-semibold uppercase tracking-[0.12em] text-[11px] cursor-pointer transition-[transform,box-shadow,background-color,border-color,color] duration-[400ms] ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.02] disabled:opacity-45 disabled:cursor-not-allowed",
  "geometry": {
    "default": "px-5 py-2.5 border rounded-pill border-transparent",
    "icon": "w-9 h-9 p-0 border rounded-pill border-transparent",
    "text": "px-3 py-1.5 border border-transparent rounded-pill"
  },
  "severities": {
    "default": {
      "filled": {
        "bg": "bg-[linear-gradient(135deg,var(--color-silver),var(--color-slate-light))]",
        "text": "text-base-deep",
        "hoverShadow": "hover:shadow-[0_8px_30px_rgba(176,184,196,0.18)]"
      },
      "text": {
        "text": "text-ivory",
        "hoverBg": "hover:bg-wash-soft"
      }
    },
    "secondary": {
      "filled": {
        "bg": "",
        "text": "text-ivory-muted",
        "border": "border-panel-border",
        "hoverBorder": "hover:border-panel-border-strong",
        "hoverBg": "hover:bg-wash-soft"
      },
      "text": {
        "text": "text-ivory-muted",
        "hoverBg": "hover:bg-wash-soft"
      }
    },
    "success": {
      "filled": {
        "bg": "bg-success",
        "text": "text-base-deep",
        "hoverShadow": "hover:shadow-[0_8px_30px_rgba(74,222,128,0.2)]"
      },
      "text": {
        "text": "text-success",
        "hoverBg": "hover:bg-[rgba(74,222,128,0.08)]"
      }
    },
    "error": {
      "filled": {
        "bg": "bg-error",
        "text": "text-base-deep",
        "hoverShadow": "hover:shadow-[0_8px_30px_rgba(248,113,113,0.2)]"
      },
      "text": {
        "text": "text-error",
        "hoverBg": "hover:bg-[rgba(248,113,113,0.08)]"
      }
    },
    "warn": {
      "filled": {
        "bg": "bg-warn",
        "text": "text-base-deep",
        "hoverShadow": "hover:shadow-[0_8px_30px_rgba(251,191,36,0.2)]"
      },
      "text": {
        "text": "text-warn",
        "hoverBg": "hover:bg-[rgba(251,191,36,0.08)]"
      }
    }
  }
}
```

Полный пресет всех компонентов — на
[странице темы](https://ui.skobanev.ru/themes/default).

## Компоненты

- **SkButton** — кнопка. Две оси: `severity` (default / secondary / success /
  error / warn — смысл действия) × `variant` (default / text / icon — форма).
  Иконка по имени из реестра пака.
- **SkInput** — поле ввода: ошибка цветом рамки, иконка слева, крестик
  очистки, `autofillLock`, событие `press-enter`.
- **SkEmailInput** — поле email поверх SkInput: строчные буквы на лету,
  проверка формата на потере фокуса.
- **SkPhoneInput** — поле телефона поверх SkInput: маска на лету. Маска по
  умолчанию — российская, +7 (912) 345-67-89: пак родом из России, и мы
  честно это заявляем. Свой формат передайте пропом `mask` (`#` — позиция
  цифры); сколько цифр ждать, какой код страны снимать и что отдаёт
  `normalized`, выводится из той же строки. Проп `normalized` отдаёт в модель
  номер без разделителей.
- **SkCheckbox** — чекбокс с подписью (`label`, `labelPosition`).
- **SkToggle** — переключатель (`role="switch"`), режим `stretch` на всю ширину.
- **SkSelect** — селект с кастомной панелью: одиночный и `multiple` (чипсы),
  `optionLabel`/`optionValue` для массивов объектов, `nullLabel` для пункта
  «Все», `visibleItems` задаёт высоту панели в строках.
- **SkConfirmDialog** — модальный диалог подтверждения: заголовок, сообщение
  (проп или слот), отмена и подтверждение (`severity="error"` — красная
  кнопка). Подтверждение диалог не закрывает — снимайте `v-model` в
  обработчике `confirm`. Отменяют: кнопка, крестик, Escape, клик по затемнению.
- **SkToaster** — стек уведомлений в углу экрана (`position` — один из четырёх
  углов). Монтируется один раз; очередь ведёт composable `useSkToast()`:
  `success` / `error` / `warn` / `info`, `duration`, `autoClose`, `remove(id)`.
- **SkPopover** — панель с произвольным содержимым у триггера по клику:
  триггер — слот по умолчанию, содержимое — слот `content`. Панель
  телепортируется в body и позиционируется fixed у триггера. `position`
  (bottom по умолчанию), `disabled`, `label` (aria-label панели); закрывают:
  повторный клик, Escape, клик вне триггера и панели. Анимация только
  transform, фон сплошной; содержимое панели интерактивно.
- **SkTooltip** — всплывающая подсказка у триггера: обёртка над слотом,
  панель появляется на hover/focus и уходит на mouseleave/focusout. Панель
  телепортируется в body и позиционируется fixed у триггера (не обрезается
  overflow родителя). `position` (top/bottom/left/right), `delay` (мс),
  `disabled`; Escape закрывает. Анимация только transform, фон сплошной.
- **SkIcon** — иконки пака: 1em, цвет наследует (`currentColor`). Встроенный
  реестр — 24 имени (`close`, `check`, `plus`, `trash`, `search`, `mail`,
  `phone`, стрелки и шевроны, `calendar`, `settings`, `alert`, `info`, `sun`,
  `moon`, `ellipsisVertical`, `star`). Свои иконки добавляет функция
  `registerSkIcons({ имя: … })`: значением может быть массив путей `d`
  в svg-сетке 24×24 либо строка с содержимым svg-файла (импорт `?raw` —
  наружный тег снимется сам, подойдут заливные иконки и логотипы).
  Зарегистрированное имя замещает встроенное с тем же именем.

У каждого компонента на [сайте](https://ui.skobanev.ru/components/button)
есть живые примеры, полный API, секции `pt` и заметки по доступности.

## Экспорты пакета

| Путь | Назначение |
|---|---|
| `skob-ui` | Nuxt-модуль |
| `skob-ui/theme.css` | тема для Tailwind 4 (`@theme`) — подключается модулем автоматически |
| `skob-ui/theme.light.css` | светлая тема — те же имена токенов, светлые значения |
| `skob-ui/theme.midnight.css` | тёмная тема с крупными скруглениями и стеклянными панелями |
| `skob-ui/theme.carbon.css` | тёмная плоская тема без полупрозрачности, с острыми углами |
| `skob-ui/theme.ember.css` | тёмная тёплая тема с коричневатыми оттенками |
| `skob-ui/theme.paper.css` | светлая кремовая тема с крупными скруглениями |
| `skob-ui/theme.mist.css` | светлая голубоватая тема с белым стеклом |
| `skob-ui/theme.crisp.css` | светлая деловая тема: плотные панели, малые скругления |
| `skob-ui/tokens.css` | токены темы (CSS-переменные) для Tailwind 3 и ручного подключения |
| `skob-ui/tw3-plugin` | TW3-плагин для ручного подключения вне Nuxt |
| `skob-ui/utils` | пресеты, типы и resolve-функции (`buttonPreset`, `resolveInputPt`, `bundlePreset`…) |

Пресеты и resolve-функции пак также автоимпортируются в Nuxt-проекте
(`resolveButtonPt`, `bundlePreset` — без импорта), а `useSkTheme()` читает
глобальную тему в своём коде. Там же автоимпортом доступна
`registerSkIcons()` — свои иконки обычно регистрируют один раз в плагине
приложения (`app/plugins/sk-icons.ts`), вызов до первой отрисовки.
Готовый svg-файл подключается импортом с суффиксом `?raw`:

```ts
import logo from '~/assets/icons/logo.svg?raw'

export default defineNuxtPlugin(() => {
  registerSkIcons({ logo })
})
```

## Готовые темы

Кроме дефолтной тёмной темы в паке семь готовых: базовая светлая и шесть с
характером — у каждой свои цвета, скругления, плотность панелей и тени.
Компоненты ссылаются только на CSS-переменные, поэтому тема — это один css-файл
с теми же именами токенов. Подключите файлы рядом с дефолтной темой (модуль
уже принёс `theme.css`, больше ничего не нужно):

```css
/* в своём css после @import "tailwindcss" */
@import "skob-ui/theme.light.css";
@import "skob-ui/theme.midnight.css";
```

Переключение — атрибут на `<html>`, в рантайме, без перезагрузки:

```ts
document.documentElement.dataset.theme = 'midnight' // тема midnight
document.documentElement.dataset.theme = 'light'    // светлая
delete document.documentElement.dataset.theme       // тёмная (дефолтная)
```

Селекторы тем `:root[data-theme='…']` старше по специфичности, чем `:root`
дефолтной темы, поэтому порядок импортов не важен. Чтобы не мигало при
загрузке страницы, атрибут ставьте инлайн-скриптом в `<head>` до гидрации.

| Тема | Характер | Скругления (чекбокс/мелкое/поле/карточка/кнопка) |
|---|---|---|
| `light` | светлая базовая — прохладные серые, стекло как у дефолта | 5 / 8 / 10 / 14 / таблетки |
| `midnight` | тёмная — сине-чёрная полночь, прозрачные панели, глубокие тени, кнопки — мягкие прямоугольники | 6 / 10 / 14 / 20 / 12 px |
| `carbon` | тёмная — нейтральный графит, плотные панели, без теней, всё прямоугольное | 3 / 4 / 6 / 8 / 6 px |
| `ember` | тёмная — тёплый уголь, тёплые подложки и severity | 5 / 8 / 12 / 16 / 10 px |
| `mist` | светлая — голубоватый туман, белое стекло, кнопки — мягкие прямоугольники | 5 / 9 / 12 / 18 / 12 px |
| `paper` | светлая — кремовая бумага, крупные скругления, мягкие тени, кнопки-таблетки | 6 / 10 / 14 / 22 / таблетки |
| `crisp` | светлая — деловая, плотные панели с заметной рамкой, почти без теней | 3 / 5 / 8 / 10 / 8 px |

Как выглядят темы — на странице
[themes](https://ui.skobanev.ru/themes/default) сайта-доки: вкладки всех
восьми тем с таблицами переменных.

## Лицензия

MIT
