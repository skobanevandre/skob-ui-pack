# skob-ui

[English](README.md) · **Русский**

UI-компоненты для Nuxt: компоненты `Sk*`, стили на Tailwind CSS, тема на CSS-переменных.
Классы компонентов собирает Tailwind вашего проекта, поэтому его тема учитывается сама.
Работает с Tailwind CSS 3 и 4.

Документация и живые примеры — [ui.skobanev.ru](https://ui.skobanev.ru).

> v0.9.2-alpha. В паке: Button, Input, EmailInput, PhoneInput, Label,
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

Настройки модуля живут под ключом `skobUi`:

```ts
export default defineNuxtConfig({
  modules: ['skob-ui'],
  skobUi: {
    prefix: 'Sk',       // префикс имён компонентов
    skin: {},           // патч шкурки поверх дефолтной: алиасы и секции
    skinFile: './skin.json', // файл шкурки; инлайн skin поверх файла
    locale: 'ru',       // локаль текстов компонентов: 'ru' | 'en'
  },
})
```

| Опция | По умолчанию | Что делает |
|---|---|---|
| `prefix` | `'Sk'` | Префикс имён компонентов: `SkButton`, `SkInput`… |
| `skin` | `{}` | Патч шкурки (см. «Шкурка» ниже): алиасы `defaults` и строки секций `components`, дельта поверх дефолтной шкурки |
| `skinFile` | — | Файл шкурки — TS (`export default { ... } satisfies SkSkinPatch`) или JSON; путь от корня проекта. Инлайн `skin` поверх файла. Правка файла перезапускает dev-сервер, как правка nuxt.config |
| `locale` | `'ru'` | Локаль вшитых текстов компонентов — месяцы и дни недели календаря, первый день недели, маска ввода даты (`ДД.ММ.ГГГГ` / `MM/DD/YYYY`), кнопки, пустые состояния, aria-подписи. Неизвестное значение — `ru` с предупреждением в консоли |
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

Пак не несёт **никакого CSS** — шкурка это строки ванильных Tailwind-классов,
и собирает их Tailwind самого потребителя. Модуль только помогает Tailwind
увидеть эти строки:

- **Tailwind 4** — в css сразу после `@import "tailwindcss"` вколачиваются
  `@source` на исходники пака и `@source inline(...)` со всеми классами
  активной (резолвнутой) шкурки. Инлайн-список нужен потому, что резолвер
  собирает классы при загрузке: алиас, хранящийся с головой `bg-`, кормит и
  классы `text-…`/`border-…`, которых ни в одном исходнике нет.
- **Tailwind 3** — через хук `tailwindcss:config` добавляются content-пути
  пака, и тот же список классов шкурки уходит в `safelist`.

В проектах с `@nuxtjs/tailwindcss` модуль `skob-ui` должен стоять в `modules`
**выше** `@nuxtjs/tailwindcss` — иначе его хук конфига не сработает. Модуль
предупреждает об этом в консоли.

Компоненты поставляются исходниками `.vue` — Tailwind потребителя сам
компилирует классы. Прекомпиляции нет.
## Шкурка

Весь внешний вид живёт в одной **шкурке** — чистом JSON из двух разделов:

- `defaults` — алиасы: имя → литеральный Tailwind-класс
  (`"panel": "bg-[rgb(22_26_32/0.55)]"`, `"control-round": "rounded-[10px]"`).
  Единое место правки палитры, радиусов и теней.
- `components` — pt-строки по компонентам со ссылками на алиасы (литералы
  тоже можно).

При загрузке детерминированный резолвер подставляет алиасы в строки — в том
числе в хвостах вариантов (`focus-within:border-panel` →
`focus-within:border-[…]`); строка без известных алиасов проходит как есть.
После резолва — только ванильный Tailwind, конфиг Tailwind потребителя пак
не трогает вообще: от него берутся одни классы-строки.

Каскад — каждый следующий слой побеждает, заменяя секцию **целиком**
(мердж-движков нет):

1. **Дефолтная шкурка пака** — как выглядит
   [сайт-дока](https://ui.skobanev.ru) (`skob-ui/skin` → `defaultSkin`).
2. **Патч потребителя** — опция модуля `skin` или файл `skinFile`: тот же
   JSON, только дельты. Переопределили один алиас (`defaults.panel`) —
   перекрасились все строки, которые на него ссылаются; переопределили
   секцию (`components.button.root`) — заменилась вся строка.
3. **Проп `pt`** — та же замена точечно, в месте вызова: переданная секция
   заменяет строку по умолчанию целиком
   (`pt: { root: { class: 'w-full …' } }` — несите все классы, которые
   хотите сохранить).

```ts
// Слой 2: перекрасить весь пак — один алиас
skobUi: {
  skin: {
    defaults: { silver: 'bg-[#f59e0b]' },
  },
}
```

```ts
// Слой 2: или заменить строки секций по компонентам
skobUi: {
  skin: {
    components: {
      button: { root: 'rounded-none px-5 py-2.5 bg-none bg-[#0ea5e9] text-white border-transparent' },
    },
  },
}
```

Патч может жить в отдельном файле — TS или JSON:

```ts
// skin.ts
import type { SkSkinPatch } from 'skob-ui/skin'

export default {
  defaults: { silver: 'bg-[#f59e0b]' },
} satisfies SkSkinPatch
```

```ts
// nuxt.config.ts
skobUi: {
  skinFile: './skin.ts',
}
```

Файл проверяется модулем: неизвестный компонент в `components` роняет сборку
с ошибкой и списком известных; инлайн `skin` поверх файла. `useSkSkin()`
читает активную резолвнутую шкурку в своём коде, `setSkSkinPatch(patch)`
переключает шкурку на лету — все компоненты перекрашиваются сами (так
работает пикер шкурок в шапке сайта-доки).
## Кнопка в шкурке (фрагмент)

Так кнопка выглядит в дефолтной шкурке (`skob-ui/skin` → `defaultSkin`) —
алиасы в строках резолвятся в литеральные классы из `defaults`:

```json
{
  "components": {
    "button": {
      "base": "inline-flex items-center justify-center gap-2 leading-none select-none font-semibold uppercase tracking-[0.12em] text-[11px] cursor-pointer transition-[transform,box-shadow,background-color,border-color,color] duration-[400ms] ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.02] disabled:opacity-45 disabled:cursor-not-allowed",
      "geometry": {
        "default": "px-5 py-2.5 border pill-round border-transparent",
        "icon": "w-9 h-9 p-0 border pill-round border-transparent",
        "text": "px-3 py-1.5 border border-transparent pill-round"
      },
      "severities": {
        "default": {
          "filled": {
            "bg": "silver-gradient",
            "text": "text-base-deep"
          }
        }
      }
    }
  }
}
```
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
| `skob-ui/skin` | система шкурок: `defaultSkin`, `resolveSkin`/`patchSkin`, `SkSkinPatch`, `skSkins` (семь готовых шкурок) |
| `skob-ui/utils` | типы и resolve-функции (`resolveInputPt`…) — сами строки секций живут в шкурке |

В Nuxt-проекте resolve-функции и композаблы пака тоже автоимпортируются
(`resolveButtonPt`, `useSkSkin`, `setSkSkinPatch` — без import-строки).
`registerSkIcons()` доступен автоимпортом так же — свои иконки обычно
регистрируют один раз в плагине приложения (`app/plugins/sk-icons.ts`), до
первого рендера. Готовый svg-файл подключается импортом `?raw`:

```ts
import logo from '~/assets/icons/logo.svg?raw'

export default defineNuxtPlugin(() => {
  registerSkIcons({ logo })
})
```
## Готовые шкурки

Кроме тёмной дефолтной, в паке семь готовых шкурок — бывшие темы
(`midnight`, `carbon`, `ember`, `light`, `mist`, `paper`, `crisp`),
экспортируются из `skob-ui/skin` под именем `skSkins`. Каждая — полный набор
`defaults`: строки компонентов общие, различаются значения алиасов — цвета,
радиусы, тени.

Переключение — на лету и реактивное: скормите патч `setSkSkinPatch`, и все
компоненты перекрасятся без перезагрузки (ровно это делает пикер в шапке
сайта-доки):

```ts
import { skSkins } from 'skob-ui/skin'
import { setSkSkinPatch } from '#imports' // в Nuxt — автоимпорт

setSkSkinPatch(skSkins.midnight) // midnight
setSkSkinPatch(skSkins.paper)    // paper
setSkSkinPatch(undefined)        // назад к дефолтной шкурке
```

Как шкурки выглядят —
[редактор шкурки](https://ui.skobanev.ru/skin) на сайте-доке: дерево
компонентов, редактируемые секции-строки, раздел defaults, живой рендер и
экспорт в JSON.
## Лицензия

MIT
