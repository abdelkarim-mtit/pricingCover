# pricingCover — Design rules

The whole app is themed from **one source of truth**:
[`frontend/src/theme/tokens.ts`](frontend/src/theme/tokens.ts). Components never
hard-code spacing, radii, font sizes or colours — they read tokens. This file
documents the rules; the tokens file enforces them.

> Migration status: the foundation (tokens + unified palette) and the shared UI
> primitives (`components/ui.tsx`) are on tokens. Individual pages are being
> moved off stray Tamagui `$`-tokens onto semantic tokens in phases.

## How theming works

- **Colours** are CSS custom properties (`--pc-*`). `tokens.ts` defines the
  light and dark palettes and `installTokenCss()` injects them into `<head>`
  before first paint (`main.tsx`). Both the Tamagui components and the native
  form controls in `index.css` read the same `var(--pc-*)`, so there is exactly
  one palette. Light/dark switches via `data-theme` on `<html>`
  (`ThemeProvider`).
- In TS, reference a colour with `color('surface')` → `var(--pc-surface)`.
  Never write a hex value in a component.

## Spacing — 4-based scale

Use `space[n]`, never arbitrary pixels.

| token | px | typical use |
|---|---|---|
| `space[1]` | 4 | icon gap, badge padding |
| `space[2]` | 8 | tight gaps, control padding |
| `space[3]` | 12 | between related fields |
| `space[4]` | 16 | card padding, section gap |
| `space[5]` | 24 | between sections |
| `space[6]` | 32 | page blocks |
| `space[7]` | 48 | large separation |

## Radius & borders

- `radius.sm` 8 · `radius.md` 10 · `radius.lg` 14 (cards) · `radius.xl` 20 ·
  `radius.pill` 999 (badges, chips).
- Border width is always `border.width` (1px), colour `color('border')`.

## Typography

- Family: **Inter** (`fontFamily`), with system fallbacks.
- Sizes: `fontSize.xs` 12 · `sm` 13 · `body` 14 · `md` 16 · `lg` 20 · `xl` 26.
- Weights: `regular` 400 · `medium` 600 · `bold` 700.
- **Line height always carries a unit** (`lineHeight.md` = `'22px'`). A bare
  number is a CSS unitless multiplier and blows up headings — never do it.
- Headings: level 1 = xl/32, level 2 = lg/26, level 3 = md/22.

## Colours (semantic)

`bg`, `surface`, `surfaceAlt`, `text`, `muted`, `border`, `accent`
(+`accentText`), `success` (+`successText`), `danger` (+`dangerText`),
`warning` (+`warningText`). The `*Text` colour is the readable foreground to put
on that fill. Pick by meaning, not by looks: a destructive action is `danger`,
a positive signal is `success`, the primary action is `accent`.

## Interaction states

Applied consistently to every interactive element:

| state | rule |
|---|---|
| **hover** | `opacity: state.hoverOpacity` (0.92) |
| **active / press** | `opacity: state.pressOpacity` (0.85) |
| **focus** | `box-shadow: state.focusRing` — a 3px accent ring (inputs today; buttons/links as they migrate) |
| **disabled** | `opacity: state.disabledOpacity` (0.5), `pointer-events: none` |

## Sizes

Button heights `buttonSm` 32 / `buttonMd` 40 / `buttonLg` 46; `input` 40;
icons `iconSm` 16 / `iconMd` 20 / `iconLg` 24; page `containerMax` 1120.

## Elevation & breakpoints

- Shadows: `shadow.sm | md | lg` (cards stay flat/border-only by default).
- Breakpoints (min-width px): `sm` 640 · `md` 768 · `lg` 1024.

## Rules of thumb

1. Need a number? It's already a token — use it. If it truly isn't, add it to
   `tokens.ts`, don't inline it.
2. Need a colour? `color('…')`. Never a hex in a component.
3. New interactive element? Wire hover/press/focus/disabled from `state`.
4. Changing the look globally = editing `tokens.ts`, nothing else.
