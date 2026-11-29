# skob-ui

UI-компоненты для Nuxt: компоненты `Sk*`, стили на Tailwind CSS, тема на CSS-переменных.
Классы компонентов собирает Tailwind вашего проекта, поэтому его тема учитывается сама.
Работает с Tailwind CSS 3 и 4.

Документация и живые примеры — [ui.skobanev.ru](https://ui.skobanev.ru).

> v0.4.0-alpha. В паке: Button, Input, EmailInput, PhoneInput, Checkbox,
> Toggle, Select, ConfirmDialog, Popover, Tooltip, Toaster, Icon,
> Table (+TableItem), Tabs (+TabPanel), Pagination, Badge, Alert, Card.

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
  },
})
```

| Опция | По умолчанию | Что делает |
|---|---|---|
| `prefix` | `'Sk'` | Префикс имён компонентов: `SkButton`, `SkInput`… |
| `tokens` | `true` | Подключает токены темы (CSS-переменные) для Tailwind 3. Tailwind 4 получает их из `theme.css` всегда. |
| `theme` | `{}` | Глобальная тема (см. «Тема» ниже) |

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

Все цвета темы — обычные CSS-переменные на `:root`. Перекраска пака = правка
переменных, без пересборки. Имена токенов — это API: значения меняйте свободно.

| Переменная | Значение | Утилита |
|---|---|---|
| `--color-base-deep` | `#0f1115` | `bg-base-deep`, `text-base-deep` |
| `--color-base-mid` | `#161a20` | `bg-base-mid` |
| `--color-base-soft` | `#1c2128` | `bg-base-soft` |
| `--color-graphite` | `#2a2e35` | `bg-graphite` |
| `--color-graphite-soft` | `#3d424a` | `bg-graphite-soft` |
| `--color-slate-warm` | `#6b7280` | `text-slate-warm` |
| `--color-slate-light` | `#9ca3af` | `bg-slate-light` |
| `--color-silver` | `#b0b8c4` | `bg-silver`, `border-silver` |
| `--color-ivory` | `#e5e7eb` | `text-ivory` |
| `--color-ivory-muted` | `#c9cdd4` | `text-ivory-muted` |
| `--color-panel` | `rgb(22 26 32 / 0.55)` | `bg-panel` |
| `--color-panel-border` | `rgb(156 163 175 / 0.08)` | `border-panel-border` |
| `--color-success` | `#4ade80` | `bg-success` |
| `--color-error` | `#f87171` | `bg-error` |
| `--color-warn` | `#fbbf24` | `bg-warn` |
| `--ease-silk` | `cubic-bezier(0.16, 1, 0.3, 1)` | `ease-silk` |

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
    "default": "px-5 py-2.5 border rounded-full border-transparent",
    "icon": "w-9 h-9 p-0 border rounded-full border-transparent",
    "text": "px-3 py-1.5 border border-transparent rounded-full"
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
        "hoverBg": "hover:bg-[rgba(156,163,175,0.06)]"
      }
    },
    "secondary": {
      "filled": {
        "bg": "",
        "text": "text-ivory-muted",
        "border": "border-panel-border",
        "hoverBorder": "hover:border-[rgba(156,163,175,0.2)]",
        "hoverBg": "hover:bg-[rgba(156,163,175,0.04)]"
      },
      "text": {
        "text": "text-ivory-muted",
        "hoverBg": "hover:bg-[rgba(156,163,175,0.06)]"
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
- **SkPhoneInput** — поле телефона поверх SkInput: маска +7 (912) 345-67-89
  на лету. Проп `normalized` отдаёт в модель номер без разделителей.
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
- **SkIcon** — иконки пака: 1em, цвет наследует (`currentColor`). Реестр:
  `close`, `check`, `plus`, `trash`, `search`, `mail`, `phone`, `arrowRight`,
  `arrowDown`, `calendar`, `settings`, `alert`, `info`.

У каждого компонента на [сайте](https://ui.skobanev.ru/components/button)
есть живые примеры, полный API, секции `pt` и заметки по доступности.

## Экспорты пакета

| Путь | Назначение |
|---|---|
| `skob-ui` | Nuxt-модуль |
| `skob-ui/theme.css` | тема для Tailwind 4 (`@theme`) — подключается модулем автоматически |
| `skob-ui/tokens.css` | токены темы (CSS-переменные) для Tailwind 3 и ручного подключения |
| `skob-ui/tw3-plugin` | TW3-плагин для ручного подключения вне Nuxt |
| `skob-ui/utils` | пресеты, типы и resolve-функции (`buttonPreset`, `resolveInputPt`, `bundlePreset`…) |

Пресеты и resolve-функции пак также автоимпортируются в Nuxt-проекте
(`resolveButtonPt`, `bundlePreset` — без импорта), а `useSkTheme()` читает
глобальную тему в своём коде.

## Лицензия

MIT
