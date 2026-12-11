# skob-ui

[English](README.md) · **Русский**

UI-компоненты для Nuxt: компоненты `Sk*`, стили на Tailwind CSS. Внешний вид
задаёт **шкурка** — JSON из ролей и строк ванильных Tailwind-классов: своего
CSS у пака нет, классы собирает Tailwind вашего проекта. Работает с
Tailwind CSS 3 и 4.

Документация и живые примеры — [ui.skobanev.ru](https://ui.skobanev.ru).

> v0.9.4-alpha. В паке: Button, Input, EmailInput, PhoneInput, Label,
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

Модуль сам регистрирует компоненты с префиксом `Sk` и передаёт им активную
шкурку. Проверьте установку — вставьте кнопку в любой шаблон:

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
    skin: {},           // патч шкурки поверх дефолтной (слой 3): роли и секции
    skinFile: './skin.json', // файл шкурки; инлайн skin поверх файла
    locale: 'ru',       // локаль текстов компонентов: 'ru' | 'en'
  },
})
```

| Опция | По умолчанию | Что делает |
|---|---|---|
| `prefix` | `'Sk'` | Префикс имён компонентов: `SkButton`, `SkInput`… |
| `skin` | `{}` | Патч шкурки (слой 3 каскада, см. «Шкурка» ниже): роли в `defaults` и строки секций в `components`, дельта поверх дефолтной шкурки |
| `skinFile` | — | Файл шкурки — TS (`export default { ... } satisfies SkSkinPatch`) или JSON; путь от корня проекта. Инлайн `skin` поверх файла. Правка файла перезапускает dev-сервер, но шкурка может остаться старой до полного перезапуска процесса (см. «Шкурка») |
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
и собирает их Tailwind самого потребителя. Компилятор Tailwind вы ставите
сами — модуль только помогает ему увидеть эти строки:

- **Tailwind 4** — в зависимостях проекта `tailwindcss` и `@tailwindcss/vite`
  (или `@tailwindcss/postcss`), в css приложения `@import "tailwindcss"`,
  плагин — в `vite.plugins` (nuxt.config). **Без плагина страница молча
  остаётся без стилей** — ни ошибки в консоли, ни утилит в отдаче css;
  проверяйте, что в css есть правило с классом шкурки. Дальше модуль сам
  вколачивает в css сразу после `@import "tailwindcss"` `@source` на
  исходники пака и `@source inline(...)` со всеми классами активной
  (резолвнутой) шкурки: резолвер собирает классы при загрузке, и роль,
  хранящаяся с головой `bg-`, кормит и классы `text-…`/`border-…`, которых
  ни в одном исходнике нет.
- **Tailwind 3** — модуль `@nuxtjs/tailwindcss` в `modules`; через хук
  `tailwindcss:config` добавляются content-пути пака, и тот же список
  классов шкурки уходит в `safelist`.

В проектах с `@nuxtjs/tailwindcss` модуль `skob-ui` должен стоять в `modules`
**выше** `@nuxtjs/tailwindcss` — иначе его хук конфига не сработает. Модуль
предупреждает об этом в консоли.

Компоненты поставляются исходниками `.vue` — Tailwind потребителя сам
компилирует классы. Прекомпиляции нет.

## Шкурка

Весь внешний вид живёт в одной **шкурке** — чистом JSON из двух разделов:

- `defaults` — **37 слотов-ролей**: имя ключа — роль (место в дизайне),
  значение — литеральный Tailwind-класс (`"accent": "bg-[#b0b8c4]"`,
  `"radius-m": "rounded-[10px]"`). Роль фиксирована, значение любое;
  единое место правки палитры, радиусов и теней. Головы хранения:
  статусы/поверхности/оверлеи — `bg-`, текстовые роли — `text-`, рамочные —
  `border-`, фокус — `ring-` (только в форме `ring-[…]`).
- `components` — pt-строки по компонентам со ссылками на роли (литералы
  тоже можно).

При загрузке детерминированный резолвер подставляет роли в строки — в том
числе в хвостах вариантов (`focus-within:border-accent` →
`focus-within:border-[…]`); строка без известных ролей проходит как есть.
После резолва — только ванильный Tailwind, конфиг Tailwind потребителя пак
не трогает вообще: от него берутся одни классы-строки.

**Производные роли** вычисляются сами: `on-*` — цвет текста на заливке (из
`accent-contrast`), `*-subtle` — цвет статуса с прозрачностью 0.08. Они
работают, только если статусы и `accent-contrast` записаны формами
`bg-[#rrggbb]` или `bg-[rgb(r_g_b)]`.

**Каскад темизации — четыре слоя**, побеждает вышележащий:

1. **Шкурка** — JSON пака, вид по умолчанию (`skob-ui/skin` → `defaultSkin`).
2. **Композиция** — контейнер доописывает классы вложенных детей:
   многоклеточные компоненты передают секции внутренним компонентам
   (у ConfirmDialog кнопочные секции уходят во внутренние SkButton; pt на
   кнопках не передан — кнопки идут по собственному каскаду).
3. **Патч** — опция модуля `skin` или файл `skinFile`: дельта поверх
   шкурки. Переопределили одну роль (`defaults.accent`) — перекрасились все
   строки, которые на неё ссылаются; переопределили строку секции
   (`components.button.base`) — заменилась вся строка.
4. **pt** — классы на конкретный инстанс в коде: переданная секция
   заменяет строку шкурки целиком (`pt: { root: { class: 'w-full …' } }` —
   несите все классы, которые хотите сохранить).

Слои 3–4 — только дельты: они описывают отличия от того, что задано ниже.
Голый компонент — нулевая точка, не слой: без патча и pt он выглядит ровно
так, как задала шкурка.

```ts
// Слой 3: перекрасить весь пак — одна роль
skobUi: {
  skin: {
    defaults: { accent: 'bg-[#f59e0b]' },
  },
}
```

```ts
// Слой 3: или заменить строки секций по компонентам
skobUi: {
  skin: {
    components: {
      button: { base: 'rounded-none px-5 py-2.5 bg-none bg-[#0ea5e9] text-white border-transparent' },
    },
  },
}
```

Патч может жить в отдельном файле — TS или JSON:

```ts
// skin.ts
import type { SkSkinPatch } from 'skob-ui/skin'

export default {
  defaults: { accent: 'bg-[#f59e0b]' },
} satisfies SkSkinPatch
```

```ts
// nuxt.config.ts
skobUi: {
  skinFile: './skin.ts',
}
```

**Валидатор.** Патч проверяется при сборке, молчаливых «ничего не
произошло» нет — падают ошибки сборки с человеческим текстом:

- в `defaults`: неизвестный ключ (опечатка в имени роли), поведение-классы
  в значениях (`transition-`, `duration-`, `z-`, `w-`…), голые
  arbitrary-свойства, `ring-` вне формы `ring-[…]`;
- в `components`: неизвестный компонент, строка там, где секция-состояние
  (`field: '…'` — вместо `field: { normal: '…' }`), форма pt инстанса
  `{ class, style }` (это форма слоя 4, в шкурке она не нужна), опечатка
  в ключе секции.

Полная шкурка (дефолтная и темы) несёт все 37 ролей. Старые имена алиасов
(до канона ролей) в патчах работают с предупреждением об устаревании и
ремэпом на роль-преемника — поддержка до 0.10, затем ошибка.

Правка `skinFile` перезапускает dev-сервер (файл в watch), но известная
проблема: разметка и CSS могут остаться со старой шкуркой до полного
перезапуска процесса dev — после правки файла останавливайте dev-сервер
целиком и запускайте заново.

`useSkSkin()` читает активную резолвнутую шкурку в своём коде,
`setSkSkinPatch(patch)` переключает шкурку на лету — все компоненты
перекрашиваются сами (так работает пикер шкурок в шапке сайта-доки).

## Кнопка в шкурке (фрагмент)

Так кнопка выглядит в дефолтной шкурке (`skob-ui/skin` → `defaultSkin`) —
роли в строках резолвятся в литеральные классы из `defaults`
(`accent-gradient` → `bg-[linear-gradient(135deg,#b0b8c4,#9ca3af)]`,
`radius-pill` → `rounded-[9999px]`):

```json
{
  "components": {
    "button": {
      "base": "inline-flex items-center justify-center gap-2 leading-none select-none font-semibold uppercase tracking-[0.12em] text-[11px] cursor-pointer transition-[transform,box-shadow,background-color,border-color,color] duration-[400ms] ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.02] disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-[2px] focus-visible:outline-offset-[3px] focus-visible:outline-focus-ring",
      "geometry": {
        "default": "px-5 py-2.5 border radius-pill border-transparent",
        "icon": "w-9 h-9 p-0 border radius-pill border-transparent",
        "text": "px-3 py-1.5 border border-transparent radius-pill"
      },
      "severities": {
        "default": {
          "filled": {
            "bg": "accent-gradient",
            "text": "text-on-accent"
          }
        }
      }
    }
  }
}
```

## Компоненты

> Этот раздел — **витрина двенадцати** первых компонентов, не реестр. В паке
> 45 компонентов; полный список с живыми примерами — в
> [каталоге сайта](https://ui.skobanev.ru).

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
  опции — строки и числа или объекты с `optionLabel`/`optionValue`,
  `nullLabel` для пункта «Все», `visibleItems` задаёт высоту панели в строках.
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
37 ролей: строки компонентов общие, различаются значения ролей — цвета,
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
компонентов, редактируемые секции-строки, раздел ролей, живой рендер и
экспорт в JSON.

## Лицензия

MIT
