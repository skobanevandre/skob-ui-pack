# skob-ui

**English** · [Русский](README.ru.md)

UI components for Nuxt: `Sk*` components, styles on Tailwind CSS. The looks
are defined by a **skin** — a JSON of roles and vanilla Tailwind class
strings: the pack ships no CSS, your project's Tailwind compiles the
classes. Works with Tailwind CSS 3 and 4.

Documentation and live examples — [ui.skobanev.ru](https://ui.skobanev.ru).

> v0.9.11-alpha. The pack ships: Button, Input, EmailInput, PhoneInput, Label,
> Checkbox, Toggle, Select, Autocomplete, SuggestInput, ColorPicker, DatePicker,
> TimePicker,
> OtpInput, ConfirmDialog, Dialog, Popover, Tooltip, Toaster, Icon,
> Table (+TableItem), Tabs (+TabPanel), Accordion (+AccordionPanel),
> Pagination, Badge, Alert, Card, WorkCalendar,
> Navbar, SideNav, Breadcrumbs, BottomNav, Pager, Steps,
> Anchor, AnchorPanel, DropdownMenu, ContextMenu, CommandPalette,
> SkipLink, Fieldset, Rating.

## MCP server for AI assistants

The pack documentation is exposed as an MCP server (Model Context Protocol):
six tools — the component list, a component card with examples and pitfalls,
search, the skin overview, role values, and setup. Endpoint —
`https://ui.skobanev.ru/mcp`; client configuration and verification live at
[ui.skobanev.ru/mcp-server](https://ui.skobanev.ru/mcp-server).

## Installation

```bash
npm i skob-ui

# the same via other package managers
pnpm add skob-ui
yarn add skob-ui
```

Hooking it up is the module in nuxt.config. If Tailwind is not in the
project yet (a clean Nuxt 4), add the compiler next to it — without it the
page silently stays without styles: the button renders, but there are no
rules for its classes in the css:

```ts
// nuxt.config.ts
import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  modules: ['skob-ui'],
  css: ['~/assets/css/main.css'],
  vite: { plugins: [tailwindcss()] },
})
```

```css
/* app/assets/css/main.css */
@import "tailwindcss";
```

If Tailwind already works — Nuxt 4 with the compiler configured, or Tailwind
3 with @nuxtjs/tailwindcss — the single line is enough. For Tailwind 3 keep
`skob-ui` in `modules` above `@nuxtjs/tailwindcss`:

```ts
export default defineNuxtConfig({
  modules: ['skob-ui'],
})
```

The module registers the components with the `Sk` prefix, hands them the
active skin, and adds the `@source` for the library sources itself. To check
the install, drop a button into any template:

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
    skin: {},           // skin patch over the default (layer 3): roles and sections
    skinFile: './skin.json', // skin file; inline `skin` wins over the file
    baseSkinFile: './skin/base.ts', // shared base (a delta) — under the active skin and every skins entry
    skins: ['light', 'midnight', './skin/dentraza.ts'], // ready-made skins and your own files for switching (setSkSkin)
    locale: 'ru',       // component texts locale: 'ru' | 'en'
  },
})
```

| Option | Default | What it does |
|---|---|---|
| `prefix` | `'Sk'` | Component name prefix: `SkButton`, `SkInput`… |
| `skin` | `{}` | Skin patch (cascade layer 3, see "The skin" below): roles in `defaults` and section strings in `components`, a delta over the default skin |
| `skinFile` | — | Skin file — TS (`export default { ... } satisfies SkSkinPatch`) or JSON; path from the project root. Inline `skin` wins over the file. Editing the file restarts the dev server and the skin is rebuilt with it |
| `baseSkinFile` | — | Skin-base file (same shape as `skinFile`) — a delta placed under the active skin and under every kit from `skins`. Gluing order: default skin → `baseSkinFile` → theme; the theme wins over the base. The base does not have to carry all 37 roles — the theme adds the rest. Editing the file restarts the dev server |
| `skins` | `[]` | Entries of two kinds — slugs of ready-made skins from `skSkins` (`'light'`, `'midnight'`…) and paths to your own skin files (`.ts`, `.js`, `.mjs`, `.json`; path from the project root): the kit of every entry is built at app build time and shipped in the bundle, `setSkSkin` switches between them. The kit name from a path: the leading `./` and the extension are stripped, path segments are joined with `-` (`'./skin/dentraza.ts'` → `'skin-dentraza'`). An unknown slug, a missing file, a duplicate kit name — build errors |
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
Tailwind classes, and the consumer's own Tailwind compiles them. You install
the Tailwind compiler yourself — the module only helps it see those strings:

- **Tailwind 4** — `tailwindcss` and `@tailwindcss/vite` (or
  `@tailwindcss/postcss`) in the project dependencies, `@import "tailwindcss"`
  in the app css, the plugin in `vite.plugins` (nuxt.config). **Without the
  plugin the page silently stays without styles** — no console error, no
  utilities in the served css; check that a skin class rule exists in the
  css. From there the module injects, right after `@import "tailwindcss"`,
  an `@source` pointing at the pack sources plus an `@source inline(...)`
  with every class of the active (resolved) skin: the resolver builds the
  classes at load time, so a role stored with a `bg-` head also feeds
  `text-…`/`border-…` classes that no source file contains.
- **Tailwind 3** — the `@nuxtjs/tailwindcss` module in `modules`; via the
  `tailwindcss:config` hook the pack's content paths are added and the same
  resolved-skin class list goes to `safelist`.

In projects with `@nuxtjs/tailwindcss`, `skob-ui` must stand in `modules`
**before** `@nuxtjs/tailwindcss` — otherwise its config hook never fires.
The module warns about this in the console.

Components ship as `.vue` sources — the consumer's Tailwind compiles the
classes itself. There is no precompilation.

## The skin

All looks live in one **skin** — a pure JSON of two sections:

- `defaults` — **37 role slots**: a key name is a role (a place in the
  design), the value is a literal Tailwind class (`"accent": "bg-[#b0b8c4]"`,
  `"radius-m": "rounded-[10px]"`). The role is fixed, the value is free;
  a single place to edit palette, radii and shadows. Storage heads:
  statuses/surfaces/overlays — `bg-`, text roles — `text-`, borders —
  `border-`, focus — `ring-` (only in the `ring-[…]` form).
- `components` — pt-strings per component referencing the roles (literals
  are welcome too).

At load time a small deterministic resolver substitutes the roles into the
strings — including inside variant tails (`focus-within:border-accent` →
`focus-within:border-[…]`); a string with no known roles passes through as
is. After resolution everything is vanilla Tailwind, and the consumer's
Tailwind config is never touched — the pack takes nothing but the class
strings.

**Derived roles** are computed for you: `on-*` — text color on a fill (from
`accent-contrast`), `*-subtle` — a status color with 0.08 opacity. They work
only when the statuses and `accent-contrast` are written as `bg-[#rrggbb]`
or `bg-[rgb(r_g_b)]`.

**The theming cascade has four layers**, the higher one wins:

1. **Skin** — the pack's JSON, the default look (`skob-ui/skin` →
   `defaultSkin`).
2. **Composition** — a container adds classes for its nested children:
   multi-cell components pass sections to the inner components
   (ConfirmDialog's button sections go to the inner SkButtons; when no pt is
   passed for the buttons, they follow their own cascade).
3. **Patch** — the module's `skin` option or a `skinFile`: a delta over the
   skin. Override one role (`defaults.accent`) — every string referencing it
   repaints; pass a section string (`components.button.base`) — it adds to
   the skin string, and tailwind-merge resolves conflicting classes of the
   same Tailwind group in favor of the patch.
4. **pt** — classes on a specific instance in code: a passed section adds
   to the skin string (`pt: { root: { class: 'w-full' } }` — a single delta
   is enough; a conflicting class of the same group is resolved by
   tailwind-merge in favor of pt, the rest of the skin classes stay).

Layers 3–4 are deltas only: they describe the differences from what the
layers below define. A bare component is the zero point, not a layer:
without a patch and pt it looks exactly as the skin defines.

```ts
// Layer 3: repaint the whole pack — one role
skobUi: {
  skin: {
    defaults: { accent: 'bg-[#f59e0b]' },
  },
}
```

```ts
// Layer 3: or add to section strings per component
skobUi: {
  skin: {
    components: {
      button: { base: 'rounded-none px-5 py-2.5 bg-none bg-[#0ea5e9] text-white border-transparent' },
    },
  },
}
```

The patch can live in a separate file — TS or JSON:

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

**Validator.** The patch is checked at build time — no silent no-ops;
build errors with human-readable text:

- in `defaults`: an unknown key (a role-name typo), behavior utilities in
  values (`transition-`, `duration-`, `z-`, `w-`…), bare arbitrary
  properties, `ring-` outside the `ring-[…]` form;
- in `components`: an unknown component, a string where a section-state
  object is expected (`field: '…'` instead of `field: { normal: '…' }`),
  the pt-instance form `{ class, style }` (that is layer 4's form, the skin
  doesn't need it), a typo in a section key.

A full skin (the default and the themes) carries all 37 roles. Old alias
names (pre-roles canon) in patches keep working with a deprecation warning
and a remap to the successor role — supported until 0.10, then an error.

Editing `skinFile` restarts the dev server (the file is watched) and the
skin is rebuilt with it — no separate process restart is needed.

**The skin build rule.** The skin is data, and its assembly (substituting
roles into strings) happens only before the page is shown: at project start
and at page load — for every kit you can switch between, all at once. After
the page is shown the assembly never runs: opening a dialog, changing the
theme — it is all picking a ready-made kit, not assembling one.

`useSkSkin()` returns the ready kit of the active skin (nothing is
assembled per call). Switching to a ready-made skin — `setSkSkin(slug)`:
components repaint themselves (this is how the docs site's skin picker
works). An arbitrary runtime patch, `setSkSkinPatch(patch)`, remains the
skin editor's tool (`/skin` on the docs site): the kit for it is assembled
once per call.

## The button skin excerpt

This is what the button looks like in the default skin
(`skob-ui/skin` → `defaultSkin`) — roles in the strings resolve to the
literal classes from `defaults` (`accent-gradient` →
`bg-[linear-gradient(135deg,#b0b8c4,#9ca3af)]`, `radius-pill` →
`rounded-[9999px]`):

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

## Components

> This section is a **showcase of twelve** early components, not a registry.
> The pack has 45 components; the full list with live examples is in the
> [site catalog](https://ui.skobanev.ru).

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
  options are strings and numbers or objects with `optionLabel`/`optionValue`,
  `nullLabel` for the "All" item, `visibleItems` sets the panel height in rows.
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

Besides the default dark skin, the pack ships seven ready-made ones —
`midnight`, `carbon`, `ember`, `light`, `mist`, `paper`, `crisp`, —
exported from `skob-ui/skin` as `skSkins`. Each is a complete set of 37
roles: the skins share the same component strings, differing in role
values — colors, radii, shadows.

Switching is runtime and reactive, with no assembly: list the slugs in the
`skins` option and the module builds their kits at startup (together with
the CSS classes in safelist/`@source inline`); switching is `setSkSkin`
(auto-imported in Nuxt):

```ts
export default defineNuxtConfig({
  skobUi: { skins: ['midnight', 'light'] },
})
```

```vue
<script setup>
function toMidnight() {
  setSkSkin('midnight') // components repaint themselves
}
function backToActive() {
  setSkSkin('default') // the active skin: default + your skin/skinFile patch
}
</script>
```

A skin that is not in `skins` — `setSkSkin` will not switch to it and will
print a console error explaining how to fix that: the CSS for such a skin
does not exist, and the components would lose their colors. An arbitrary
runtime patch remains the editor's tool — `setSkSkinPatch(patch)` (warns
once per session in dev); returning to the active skin is
`setSkSkin('default')`.

What the skins look like — the docs site's
[skin editor](https://ui.skobanev.ru/skin): the component tree, editable
section strings, the roles section, a live render and JSON export.

### Your own skins in skins

An entry of `skins` can be not only a ready-made slug but also a path to your
own skin file — the same format as `skinFile` (`export default { defaults,
components } satisfies SkSkinPatch`, TS or JSON; path from the project root):

```ts
export default defineNuxtConfig({
  skobUi: { skins: ['light', './skin/dentraza.ts'] },
})
```

```ts
// skin/dentraza.ts
import type { SkSkinPatch } from 'skob-ui/skin'

export default {
  defaults: { accent: 'bg-[#7dd3fc]' },
} satisfies SkSkinPatch
```

The kit is built at startup under a name derived from the path: the leading
`./` and the extension are stripped, path segments are joined with `-` —
`./skin/dentraza.ts` becomes `skin-dentraza`. Switching is the usual one:
`setSkSkin('skin-dentraza')`. An unknown slug, a missing file and two entries
producing the same kit name (including the same entry repeated twice) are
build errors with readable text.

Unlike the ready-made themes, your own skin may also change `components` —
the section strings are glued over the default skin and the base with the
same mechanics as `skinFile`.

Several themes on one geometry — a shared base in `baseSkinFile`. The base is
a delta: it does not have to carry all 37 roles, the theme adds the rest. It
is placed under the active skin (`skinFile` on top of it, inline `skin`
higher still) and under every kit from `skins`. Gluing order: default skin →
`baseSkinFile` → theme, so the theme wins over the base:

```ts
export default defineNuxtConfig({
  skobUi: {
    baseSkinFile: './skin/base.ts', // radii and shadows are shared
    skinFile: './skin/light.ts',    // the active theme: its own palette
    skins: ['./skin/dark.ts'],      // a second theme over the same base
  },
})
```

### SSR without a theme flash

The active skin is a slug in the `useState('sk-skin-slug', () => 'default')`
state (called `skinSlugRef` inside `useSkSkin`): on the server this state
lives per request. So if the slug is set before the page renders — in a
server plugin — SSR paints the right theme immediately, with no flash of the
default one. A working example is a consumer's server plugin
`plugins/skin.server.ts` that reads the chosen theme from a cookie:

```ts
export default defineNuxtPlugin(() => {
  const slug = useCookie('skin', { default: () => 'default' }).value
  if (slug && slug !== 'default') setSkSkin(slug)
})
```

`setSkSkin` is auto-imported. So the server and the client agree and no
hydration mismatch appears, save the same slug to the same cookie on the
client when the theme switches — `useCookie('skin').value = slug` next to
`setSkSkin(slug)`.

Two caveats. First, `setSkSkinPatch` is ignored on the server (by design —
the active-skin state is per request): for themes on the server only
`setSkSkin` works. Second, the skin the server sets must be included in the
build — listed in the `skins` option; otherwise `setSkSkin` rejects the
switch and prints a console error explaining how to fix that.

## License

MIT
