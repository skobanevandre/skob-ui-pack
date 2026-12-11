# skob-ui

**English** · [Русский](README.ru.md)

UI components for Nuxt: `Sk*` components, styles on Tailwind CSS, theming via
CSS variables. Your project's Tailwind compiles the component classes itself,
so its theme applies automatically. Works with Tailwind CSS 3 and 4.

Documentation and live examples — [ui.skobanev.ru](https://ui.skobanev.ru).

> v0.9.2-alpha. The pack ships: Button, Input, EmailInput, PhoneInput, Label,
> Checkbox, Toggle, Select, Autocomplete, SuggestInput, ColorPicker, DatePicker,
> TimePicker,
> OtpInput, ConfirmDialog, Dialog, Popover, Tooltip, Toaster, Icon,
> Table (+TableItem), Tabs (+TabPanel), Accordion (+AccordionPanel),
> Pagination, Badge, Alert, Card, WorkCalendar,
> Navbar, SideNav, Breadcrumbs, BottomNav, Pager, Steps,
> Anchor, AnchorPanel, DropdownMenu, ContextMenu, CommandPalette,
> SkipLink, Fieldset, Rating.

## Installation

```bash
npm i skob-ui

# the same via other package managers
pnpm add skob-ui
yarn add skob-ui
```

Hooking it up is a single line in nuxt.config:

```ts
export default defineNuxtConfig({
  modules: ['skob-ui'],
})
```

The module registers the components with the `Sk` prefix and connects the
theme on its own. To check the install, drop a button into any template:

```vue
<template>
  <SkButton>It works</SkButton>
</template>
```

## Options

Module settings live under the `skobUi` key:

```ts
export default defineNuxtConfig({
  modules: ['skob-ui'],
  skobUi: {
    prefix: 'Sk',       // component name prefix
    skin: {},           // skin patch over the default: aliases and section strings
    skinFile: './skin.json', // skin file; inline `skin` wins over the file
    locale: 'ru',       // component texts locale: 'ru' | 'en'
  },
})
```

| Option | Default | What it does |
|---|---|---|
| `prefix` | `'Sk'` | Component name prefix: `SkButton`, `SkInput`… |
| `skin` | `{}` | Skin patch (see "Theming" below): `defaults` aliases and `components` section strings, delta over the default skin |
| `skinFile` | — | Skin file — TS (`export default { ... } satisfies SkSkinPatch`) or JSON; path from the project root. Inline `skin` wins over the file. Editing the file restarts the dev server, just like editing nuxt.config |
| `locale` | `'ru'` | Locale of built-in component texts — calendar months and weekdays, first day of week, date input mask (`DD.MM.YYYY` / `MM/DD/YYYY`), buttons, empty states, aria labels. An unknown value falls back to `ru` with a console warning |
## Localization

Components carry no hardcoded texts: everything user-facing comes from the
locale dictionary (`useSkLocale`). The module option `locale` sets the
default; the locale is reactive, so a single write switches every component
at once — handy for an in-app language switcher:

```ts
const { locale, dict } = useSkLocale()
locale.value = 'en' // all components switch to English
dict.value.table.empty // 'No data'
```

`en` follows US conventions: week starts on Sunday, the date picker mask is
`MM/DD/YYYY`. The dictionaries themselves live in the pack
(`skob-ui` → `src/runtime/locales`) — `ru` is the base locale and matches the
texts components shipped with before localization existed.

## Tailwind 3 and 4

The pack ships **no CSS at all** — the skin is plain strings of vanilla
Tailwind classes, and the consumer's own Tailwind compiles them. The module
only helps Tailwind see those strings:

- **Tailwind 4** — an `@source` pointing at the pack sources plus an
  `@source inline(...)` with every class of the active (resolved) skin are
  injected into the css right after `@import "tailwindcss"`. The inline list
  matters because the resolver builds classes at load time: an alias stored
  with a `bg-` head also feeds `text-…`/`border-…` classes that no source
  file contains.
- **Tailwind 3** — via the `tailwindcss:config` hook the pack's content
  paths are added and the same resolved-skin class list goes to `safelist`.

In projects with `@nuxtjs/tailwindcss`, `skob-ui` must stand in `modules`
**before** `@nuxtjs/tailwindcss` — otherwise its config hook never fires.
The module warns about this in the console.

Components ship as `.vue` sources — the consumer's Tailwind compiles the
classes itself. There is no precompilation.
## Theming: the skin

All looks live in one **skin** — a pure JSON of two sections:

- `defaults` — aliases: a name mapped to a literal Tailwind class
  (`"panel": "bg-[rgb(22_26_32/0.55)]"`, `"control-round": "rounded-[10px]"`).
  The single place to edit palette, radii and shadows.
- `components` — pt-strings per component referencing the aliases (literals
  are welcome too).

At load time a small deterministic resolver substitutes the aliases into the
strings — including inside variant tails
(`focus-within:border-panel` → `focus-within:border-[…]`); a string with no
known alias passes through as is. After resolution everything is vanilla
Tailwind, and the consumer's Tailwind config is never touched — the pack
takes nothing but the class strings.

The cascade — every next layer wins, replacing the section **as a whole**
(there is no merge engine):

1. **The default pack skin** — how the
   [docs site](https://ui.skobanev.ru) looks (`skob-ui/skin` → `defaultSkin`).
2. **The consumer patch** — the module's `skin` option or `skinFile`: same
   JSON shape, only deltas. Overriding one alias (`defaults.panel`) repaints
   every string that references it; overriding a section
   (`components.button.root`) replaces that string entirely.
3. **The `pt` prop** — the same replacement locally, at the component call
   site: a passed section string replaces the default one completely
   (`pt: { root: { class: 'w-full …' } }` — bring every class you want to
   keep along).

```ts
// Layer 2: repaint the whole pack — one alias
skobUi: {
  skin: {
    defaults: { silver: 'bg-[#f59e0b]' },
  },
}
```

```ts
// Layer 2: or replace section strings per component
skobUi: {
  skin: {
    components: {
      button: { root: 'rounded-none px-5 py-2.5 bg-none bg-[#0ea5e9] text-white border-transparent' },
    },
  },
}
```

The patch can live in a separate file — TS or JSON:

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

The file is validated by the module: an unknown component in `components`
fails with an error listing the known ones; inline `skin` wins over the file.
`useSkSkin()` reads the active resolved skin in your own code, and
`setSkSkinPatch(patch)` switches skins at runtime — every component reading
the skin repaints itself (this is how the docs site's skin picker works).
## The button skin excerpt

This is what the button looks like in the default skin
(`skob-ui/skin` → `defaultSkin`) — aliases in the strings resolve to the
literal classes from `defaults`:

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
## Components

- **SkButton** — a button. Two axes: `severity` (default / secondary /
  success / error / warn — the meaning of the action) × `variant`
  (default / text / icon — the shape). Icon by name from the pack registry.
- **SkInput** — a text input: error via border color, an icon on the left,
  a clear ×, `autofillLock`, the `press-enter` event.
- **SkEmailInput** — an email field over SkInput: lowercase on the fly,
  format validation on blur.
- **SkPhoneInput** — a phone field over SkInput: a mask on the fly. The default
  mask is the Russian +7 (912) 345-67-89 — the pack comes from Russia, and it
  says so honestly. Pass your own country format via the `mask` prop
  (`#` marks a digit position); the digit count, the dropped country code and
  the `normalized` output all follow from the same string. The `normalized`
  prop returns the number to the model without separators.
- **SkCheckbox** — a checkbox with a label (`label`, `labelPosition`).
- **SkToggle** — a switch (`role="switch"`), a `stretch` mode for full width.
- **SkSelect** — a select with a custom panel: single and `multiple` (chips),
  `optionLabel`/`optionValue` for object arrays, `nullLabel` for the "All"
  item, `visibleItems` sets the panel height in rows.
- **SkConfirmDialog** — a modal confirmation dialog: title, message (prop or
  slot), cancel and confirm (`severity="error"` — a red button). Confirming
  does not close the dialog — clear the `v-model` in the `confirm` handler.
  Cancelled by: the button, the ×, Escape, a click on the dimmed backdrop.
- **SkToaster** — a stack of notifications in a screen corner (`position` —
  one of the four corners). Mount it once; the queue is managed by the
  `useSkToast()` composable: `success` / `error` / `warn` / `info`,
  `duration`, `autoClose`, `remove(id)`.
- **SkPopover** — a panel with arbitrary content next to a trigger, opened on
  click: the trigger is the default slot, the content is the `content` slot.
  The panel teleports to body and is positioned fixed next to the trigger.
  `position` (bottom by default), `disabled`, `label` (the panel's
  aria-label); closed by: clicking the trigger again, Escape, a click outside
  trigger and panel. Animation is transform-only, the background is solid;
  the panel content is interactive.
- **SkTooltip** — a tooltip next to a trigger: a wrapper over a slot; the
  panel appears on hover/focus and leaves on mouseleave/focusout. The panel
  teleports to body and is positioned fixed next to the trigger (so parent
  overflow never clips it). `position` (top/bottom/left/right), `delay` (ms),
  `disabled`; Escape closes it. Animation is transform-only, the background
  is solid.
- **SkIcon** — the pack's icons: 1em, the color is inherited
  (`currentColor`). The built-in registry has 24 names (`close`, `check`,
  `plus`, `trash`, `search`, `mail`, `phone`, arrows and chevrons,
  `calendar`, `settings`, `alert`, `info`, `sun`, `moon`, `ellipsisVertical`,
  `star`). Custom icons are added by `registerSkIcons({ name: … })`: the
  value can be an array of `d` paths on the 24×24 svg grid, or a string with
  the contents of an svg file (import with `?raw` — the outer tag is
  stripped automatically, so filled icons and logos work). A registered name
  replaces the built-in one with the same name.

Every component on the [site](https://ui.skobanev.ru/components/button) has
live examples, the full API, `pt` sections and accessibility notes.

## Package exports

| Path | Purpose |
|---|---|
| `skob-ui` | the Nuxt module |
| `skob-ui/skin` | the skin system: `defaultSkin`, `resolveSkin`/`patchSkin`, `SkSkinPatch`, `skSkins` (seven ready-made skins) |
| `skob-ui/utils` | types and resolve functions (`resolveInputPt`…) — the section strings themselves live in the skin |

In a Nuxt project the pack's resolve functions and composables are
auto-imported too (`resolveButtonPt`, `useSkSkin`, `setSkSkinPatch` — no
import statement). `registerSkIcons()` is available by auto-import as well —
custom icons are usually registered once in an app plugin
(`app/plugins/sk-icons.ts`), before the first render. A ready svg file is
connected with a `?raw` import:

```ts
import logo from '~/assets/icons/logo.svg?raw'

export default defineNuxtPlugin(() => {
  registerSkIcons({ logo })
})
```
## Ready-made skins

Besides the default dark skin, the pack ships seven ready-made ones — the
former themes (`midnight`, `carbon`, `ember`, `light`, `mist`, `paper`,
`crisp`), exported from `skob-ui/skin` as `skSkins`. Each is a complete
`defaults` set: same component strings, different alias values — colors,
radii, shadows.

Switching is runtime and reactive: feed the patch to `setSkSkinPatch` and
every component repaints without a reload (the docs site's header picker
does exactly this):

```ts
import { skSkins } from 'skob-ui/skin'
import { setSkSkinPatch } from '#imports' // auto-imported in Nuxt

setSkSkinPatch(skSkins.midnight) // midnight
setSkSkinPatch(skSkins.paper)    // paper
setSkSkinPatch(undefined)        // back to the default skin
```

What the skins look like — the docs site's
[skin editor](https://ui.skobanev.ru/skin): the component tree, editable
section strings, the defaults section, a live render and JSON export.
## License

MIT
