# skob-ui

**English** · [Русский](README.ru.md)

UI components for Nuxt: `Sk*` components, styles on Tailwind CSS, theming via
CSS variables. Your project's Tailwind compiles the component classes itself,
so its theme applies automatically. Works with Tailwind CSS 3 and 4.

Documentation and live examples — [ui.skobanev.ru](https://ui.skobanev.ru).

> v0.9.0-alpha. The pack ships: Button, Input, EmailInput, PhoneInput, Label,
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
    prefix: 'Sk',   // component name prefix
    tokens: true,   // connect the theme tokens for Tailwind 3
    theme: {},      // global theme: section classes on top of presets
    locale: 'ru',   // component texts locale: 'ru' | 'en'
  },
})
```

| Option | Default | What it does |
|---|---|---|
| `prefix` | `'Sk'` | Component name prefix: `SkButton`, `SkInput`… |
| `tokens` | `true` | Connects the theme tokens (CSS variables) for Tailwind 3. Tailwind 4 always gets them from `theme.css`. |
| `theme` | `{}` | Global theme (see "Theming" below) |
| `themeFile` | — | Global theme file: `export default { ... } satisfies SkThemeConfig`, path from the project root. Classes from `theme` (if also set) override the file's, per whole component. |
| `locale` | `'ru'` | Locale of built-in component texts — calendar months and weekdays, first day of week, date input mask (`DD.MM.YYYY` / `MM/DD/YYYY`), buttons, empty states, aria labels. An unknown value falls back to `ru` with a console warning. |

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

The module wires up everything itself — the consumer never edits a Tailwind
config:

- **Tailwind 4** — `@import "skob-ui/theme.css"` and an `@source` pointing at
  the pack sources are injected into the css right after
  `@import "tailwindcss"`. `theme.css` also brings the theme's CSS variables.
- **Tailwind 3** — via the `tailwindcss:config` hook the pack's content paths
  and a `theme.extend` with the theme colors are added, and the tokens
  (`skob-ui/tokens.css`) are injected at the top of the project css.

In projects with `@nuxtjs/tailwindcss`, `skob-ui` must stand in `modules`
**before** `@nuxtjs/tailwindcss` — otherwise its config hook never fires.
The module warns about this in the console.

Components ship as `.vue` sources — the consumer's Tailwind compiles the
classes itself. There is no precompilation.

## Theming: three layers

A component's style is built from three layers. When classes conflict, the
later layer wins — conflicts are resolved by tailwind-merge (`p-2` overrides
`px-5 py-2.5`).

1. **The pack preset** — a JSON "component → section → Tailwind class
   string". The default preset is exactly how the
   [docs site](https://ui.skobanev.ru) looks.
2. **Global theme** — the module's `theme` option: section classes on top of
   the preset, per component. Section names match the `pt` sections.
3. **The `pt` prop** — the same thing locally, at the component call site.

```ts
// Layer 2: every pack button without rounding and with a red background
skobUi: {
  theme: {
    button: { root: 'bg-none bg-red-500' },
  },
}
```

The same theme can live in a separate file — the `themeFile` option, path
from the project root:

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

The file is typed (`SkThemeConfig` from `skob-ui/theme`): a typo in a
component name is caught by the compiler and by the module itself — an
unknown name in the file fails the build with an error listing the known
components; in the inline `theme` it is a console warning. You can set both
the file and `theme` at once: classes from `theme` override the file's, per
whole component. Editing the theme file restarts the dev server, just like
editing nuxt.config.

```vue
<!-- Layer 3: one button at full width -->
<SkButton :pt="{ root: { class: 'w-full' } }">Submit</SkButton>
```

Two recoloring details. The filled button is painted with a gradient by
default, and tailwind-merge does not treat `background-image` and
`background-color` as a conflict — so in a theme or in `pt` the gradient is
removed explicitly: `bg-none bg-X`. Inline styles for a section exist only in
`pt`: `style: { borderRadius: '4px' }`.

Component sections: button — `root`, `icon`; input — `root`, `input`, `icon`,
`clear`; checkbox — `root`, `box`, `check`, `label`; toggle — `root`, `track`,
`thumb`, `label`; select — `root`, `trigger`, `arrow`, `clear`, `panel`,
`option`, `label`, `tag`; confirmDialog — `backdrop`, `panel`, `title`,
`message`, `footer`, `close`, `cancelButton`, `confirmButton` (the button
ones take the shape of the button's `pt`: their classes go into the inner
SkButton); tooltip — `root`, `panel`, `arrow`, `message`; popover — `root`,
`panel`, `content`, `arrow`.

EmailInput and PhoneInput have no section of their own: they are wrappers
over the input, and both are themed through the `input` sections.

## Tokens

All of the pack's theming is plain CSS variables on `:root`. Recoloring the
pack means editing variables — no rebuild. Token names are the API: change
the values freely.

Below are all 33 tokens of the default theme, grouped by job. Utility — the
class Tailwind builds from the variable; role — what exactly the token
colors or sets.

### Background and text

| Variable | Value | Utility | Role |
|---|---|---|---|
| `--color-base-deep` | `#0f1115` | `bg-base-deep`, `text-base-deep` | Darkest step of the background scale; also the text color on filled buttons |
| `--color-base-mid` | `#161a20` | `bg-base-mid` | Step above base-deep — the main surface background where the components sit |
| `--color-base-soft` | `#1c2128` | `bg-base-soft` | Step above base-mid — raised surfaces |
| `--color-graphite` | `#2a2e35` | `bg-graphite` | Background-scale step above base-soft |
| `--color-graphite-soft` | `#3d424a` | `bg-graphite-soft` | Lightest step of the background scale |
| `--color-slate-warm` | `#6b7280` | `text-slate-warm` | Secondary text: placeholders, captions, grayed-out days |
| `--color-slate-light` | `#9ca3af` | `bg-slate-light` | The second end of the primary button's gradient |
| `--color-silver` | `#b0b8c4` | `bg-silver`, `border-silver`, `text-silver` | The accent: primary button gradient, chips, focus ring |
| `--color-ivory` | `#e5e7eb` | `text-ivory`, `bg-ivory` | Primary text; also details on dark surfaces |
| `--color-ivory-muted` | `#c9cdd4` | `text-ivory-muted` | Muted text: captions, icons |
| `--color-ivory-faint` | `rgb(156 163 175 / 0.4)` | `text-ivory-faint` | Barely-there text: days of neighboring months in the calendar |

### Panels and borders

| Variable | Value | Utility | Role |
|---|---|---|---|
| `--color-panel` | `rgb(22 26 32 / 0.55)` | `bg-panel` | Translucent backing of controls: inputs, the Select trigger, checkbox, toggle, sticky table header |
| `--color-panel-raised` | `rgb(15 17 21 / 0.85)` | `bg-panel-raised` | Denser than panel — cards |
| `--color-panel-overlay` | `rgb(15 17 21 / 0.95)` | `bg-panel-overlay`, `from-panel-overlay` | Almost opaque — Select popups, dialogs, tab arrow gradients |
| `--color-panel-border` | `rgb(156 163 175 / 0.08)` | `border-panel-border` | Primary border of panels and controls |
| `--color-panel-border-strong` | `rgb(156 163 175 / 0.2)` | `border-panel-border-strong` | Border on hover |
| `--color-backdrop` | `rgb(8 10 13 / 0.6)` | `bg-backdrop` | Dimmed, blurred backdrop under an open ConfirmDialog |

### Hover washes

| Variable | Value | Utility | Role |
|---|---|---|---|
| `--color-wash-soft` | `rgb(176 184 196 / 0.05)` | `bg-wash-soft` | Barely visible hover: text buttons, table rows, the secondary button |
| `--color-wash` | `rgb(176 184 196 / 0.08)` | `bg-wash` | Regular hover: Select options, the highlighted stripe of the time wheel |
| `--color-wash-strong` | `rgb(176 184 196 / 0.14)` | `bg-wash-strong` | Selection: today in the calendar, selected chips, focused options |
| `--color-wash-heavy` | `rgb(176 184 196 / 0.22)` | `bg-wash-heavy` | Hover on a selected item: today in the calendar |

### Shadows

| Variable | Value | Utility | Role |
|---|---|---|---|
| `--color-shadow` | `rgb(0 0 0 / 0.35)` | `shadow-[0_8px_30px_var(--color-shadow)]` | Regular shadow of panels and cards |
| `--color-shadow-strong` | `rgb(0 0 0 / 0.45)` | `shadow-[0_24px_80px_var(--color-shadow-strong)]` | Shadow of an open dialog |

### Statuses (severity)

| Variable | Value | Utility | Role |
|---|---|---|---|
| `--color-success` | `#4ade80` | `bg-success`, `text-success` | Positive: buttons, alerts, the checkbox checkmark |
| `--color-error` | `#f87171` | `bg-error`, `text-error` | Errors and destructive actions |
| `--color-warn` | `#fbbf24` | `bg-warn`, `text-warn` | Warnings |

### Shape and motion

| Variable | Value | Utility | Role |
|---|---|---|---|
| `--radius-check` | `5px` | `rounded-check` | Checkbox |
| `--radius-item` | `8px` | `rounded-item` | Small elements: tooltip, calendar cells, pagination buttons |
| `--radius-control` | `10px` | `rounded-control` | Controls: inputs, trigger buttons, Select panels |
| `--radius-panel` | `14px` | `rounded-panel` | Large surfaces: cards, dialogs |
| `--radius-pill` | `9999px` | `rounded-pill` | Pills: buttons, toggle, Badge, chips. A value ≤12px reads as square corners |
| `--font-sans` | `"Montserrat", ui-sans-serif, system-ui, sans-serif` | `font-sans` | The font of all pack components |
| `--ease-silk` | `cubic-bezier(0.16, 1, 0.3, 1)` | `ease-silk` | The curve of all transitions and animations |

You can recolor the whole pack in your project's css — declare the same
variables with new values:

- **Tailwind 4** — variables in the `@theme` of your css (a later declaration
  wins);
- **Tailwind 3** — variables on `:root` in css loaded after the pack tokens
  (the tokens are injected at the top, so ordinary project css wins).

The component presets reference these variables through utility names
(`bg-silver`, `text-base-deep`) — recoloring reaches every component.

## The button preset in full

This is what the preset looks like in the source (`skob-ui/utils`):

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

The full preset of every component lives on the
[theme page](https://ui.skobanev.ru/themes/default).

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
| `skob-ui/theme.css` | theme for Tailwind 4 (`@theme`) — connected by the module automatically |
| `skob-ui/theme.light.css` | light theme — the same token names, light values |
| `skob-ui/theme.midnight.css` | dark theme with large radii and glassy panels |
| `skob-ui/theme.carbon.css` | dark flat theme without translucency, sharp corners |
| `skob-ui/theme.ember.css` | dark warm theme with brownish tints |
| `skob-ui/theme.paper.css` | light cream theme with large radii |
| `skob-ui/theme.mist.css` | light bluish theme with white glass |
| `skob-ui/theme.crisp.css` | light businesslike theme: dense panels, small radii |
| `skob-ui/tokens.css` | theme tokens (CSS variables) for Tailwind 3 and manual import |
| `skob-ui/tw3-plugin` | TW3 plugin for manual setups outside Nuxt |
| `skob-ui/utils` | presets, types and resolve functions (`buttonPreset`, `resolveInputPt`, `bundlePreset`…) |

In a Nuxt project the pack's presets and resolve functions are auto-imported
too (`resolveButtonPt`, `bundlePreset` — no import statement), and
`useSkTheme()` reads the global theme in your own code. `registerSkIcons()`
is available by auto-import as well — custom icons are usually registered
once in an app plugin (`app/plugins/sk-icons.ts`), before the first render.
A ready svg file is connected with a `?raw` import:

```ts
import logo from '~/assets/icons/logo.svg?raw'

export default defineNuxtPlugin(() => {
  registerSkIcons({ logo })
})
```

## Ready-made themes

Besides the default dark theme, the pack ships seven ready-made ones: a base
light theme and six with a character of their own — each with its own
colors, radii, panel density and shadows. Components reference CSS variables
only, so a theme is a single css file with the same token names. Connect the
files next to the default theme (the module already brought `theme.css` —
nothing else is needed):

```css
/* in your css, after @import "tailwindcss" */
@import "skob-ui/theme.light.css";
@import "skob-ui/theme.midnight.css";
```

Switching is an attribute on `<html>`, at runtime, no reload:

```ts
document.documentElement.dataset.theme = 'midnight' // midnight theme
document.documentElement.dataset.theme = 'light'    // light
delete document.documentElement.dataset.theme       // dark (the default)
```

Theme selectors `:root[data-theme='…']` are more specific than the default
theme's `:root`, so import order does not matter. To avoid a flash on page
load, set the attribute with an inline script in `<head>` before hydration.

| Theme | Character | Radii (checkbox / small / control / card / button) |
|---|---|---|
| `light` | the base light theme — cool grays, glass like the default | 5 / 8 / 10 / 14 / pills |
| `midnight` | dark — blue-black midnight, translucent panels, deep shadows, buttons are soft rectangles | 6 / 10 / 14 / 20 / 12 px |
| `carbon` | dark — neutral graphite, dense panels, no shadows, everything rectangular | 3 / 4 / 6 / 8 / 6 px |
| `ember` | dark — warm charcoal, warm washes and severity colors | 5 / 8 / 12 / 16 / 10 px |
| `mist` | light — bluish fog, white glass, buttons are soft rectangles | 5 / 9 / 12 / 18 / 12 px |
| `paper` | light — cream paper, large radii, soft shadows, pill buttons | 6 / 10 / 14 / 22 / pills |
| `crisp` | light — businesslike, dense panels with a visible border, almost no shadows | 3 / 5 / 8 / 10 / 8 px |

What the themes look like — the docs site's
[theme page](https://ui.skobanev.ru/themes/default): a variables table for
each of the eight themes, with tabs.

## License

MIT
