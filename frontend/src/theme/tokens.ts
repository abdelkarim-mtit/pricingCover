/*
 * Design tokens — the single source of truth for the whole app.
 *
 * Every spacing, radius, font size, colour and interaction state lives here.
 * Components read these values; they never hard-code magic numbers. The colour
 * palette is emitted as CSS custom properties (`--pc-*`) via `buildTokenCss()`
 * and injected once at startup (see `main.tsx`), so the Tamagui components and
 * the native form controls styled in `index.css` share exactly one palette.
 *
 * Rules and rationale are documented in /DESIGN.md.
 */

// --- Spacing (4-based scale) -------------------------------------------------
// Use these instead of arbitrary paddings/gaps. 1 = 4px, 2 = 8px, ...
export const space = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 24,
  6: 32,
  7: 48,
  8: 64,
} as const

// --- Border radius -----------------------------------------------------------
export const radius = {
  sm: 8,
  md: 10,
  lg: 14,
  xl: 20,
  pill: 999,
} as const

// --- Borders -----------------------------------------------------------------
export const border = {
  width: 1,
} as const

// --- Typography --------------------------------------------------------------
export const fontFamily =
  "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"

export const fontSize = {
  xs: 12,
  sm: 13,
  body: 14,
  md: 16,
  lg: 20,
  xl: 26,
} as const

// lineHeight MUST carry a unit: a bare number is a CSS unitless multiplier,
// which blows up every heading (see /DESIGN.md and the Tamagui gotcha note).
export const lineHeight = {
  xs: '16px',
  sm: '18px',
  body: '20px',
  md: '22px',
  lg: '26px',
  xl: '32px',
} as const

export const fontWeight = {
  regular: '400',
  medium: '600',
  bold: '700',
} as const

// --- Interaction states ------------------------------------------------------
export const state = {
  hoverOpacity: 0.92,
  pressOpacity: 0.85,
  disabledOpacity: 0.5,
  // Focus ring shared by buttons, links and inputs.
  focusRing: '0 0 0 3px color-mix(in srgb, var(--pc-accent) 25%, transparent)',
} as const

// --- Component sizes ---------------------------------------------------------
export const size = {
  buttonSm: 32,
  buttonMd: 40,
  buttonLg: 46,
  input: 40,
  iconSm: 16,
  iconMd: 20,
  iconLg: 24,
  containerMax: 1120,
} as const

// --- Elevation ---------------------------------------------------------------
export const shadow = {
  none: 'none',
  sm: '0 1px 2px rgba(0, 0, 0, 0.06)',
  md: '0 4px 12px rgba(0, 0, 0, 0.08)',
  lg: '0 12px 32px rgba(0, 0, 0, 0.12)',
} as const

// --- Responsive breakpoints (px, min-width) ----------------------------------
export const breakpoint = {
  sm: 640,
  md: 768,
  lg: 1024,
} as const

// --- Colour palette ----------------------------------------------------------
// Semantic names only. The light values systematize the existing look; dark is
// the matching counterpart. "...Text" is the readable foreground on that fill.
export type PaletteKey =
  | 'bg'
  | 'surface'
  | 'surfaceAlt'
  | 'text'
  | 'muted'
  | 'border'
  | 'accent'
  | 'accentText'
  | 'success'
  | 'successText'
  | 'danger'
  | 'dangerText'
  | 'warning'
  | 'warningText'

export type Palette = Record<PaletteKey, string>

export const palette: { light: Palette; dark: Palette } = {
  light: {
    bg: '#faf9fb',
    surface: '#ffffff',
    surfaceAlt: '#f4f2f7',
    text: '#1c1b1e',
    muted: '#6b6975',
    border: '#dfdbe3',
    accent: '#155dfc',
    accentText: '#ffffff',
    success: '#12883e',
    successText: '#ffffff',
    danger: '#e7000b',
    dangerText: '#ffffff',
    warning: '#d98500',
    warningText: '#1c1b1e',
  },
  dark: {
    bg: '#1c1b1e',
    surface: '#262529',
    surfaceAlt: '#2f2d33',
    text: '#faf9fb',
    muted: '#a19faa',
    border: '#54515a',
    accent: '#3b82f6',
    accentText: '#ffffff',
    success: '#2fbf6b',
    successText: '#07210f',
    danger: '#ff6b6b',
    dangerText: '#2a0406',
    warning: '#f0a93b',
    warningText: '#1c1b1e',
  },
}

/** Semantic colour -> CSS custom property name (e.g. surfaceAlt -> --pc-surface-alt). */
export function cssVarName(key: string): string {
  return '--pc-' + key.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())
}

/** The CSS var reference for a palette colour, e.g. color('surface') -> 'var(--pc-surface)'. */
export function color(key: PaletteKey): string {
  return `var(${cssVarName(key)})`
}

/** Build the `:root` / dark-mode CSS that defines every `--pc-*` colour var. */
export function buildTokenCss(): string {
  const toVars = (p: Palette) =>
    (Object.keys(p) as PaletteKey[])
      .map((k) => `${cssVarName(k)}: ${p[k]};`)
      .join(' ')
  return (
    `:root { color-scheme: light; ${toVars(palette.light)} }\n` +
    `:root[data-theme='dark'] { color-scheme: dark; ${toVars(palette.dark)} }`
  )
}

/** Inject the colour vars once, before first paint. Called from main.tsx. */
export function installTokenCss(): void {
  if (typeof document === 'undefined') return
  const id = 'pc-token-vars'
  if (document.getElementById(id)) return
  const el = document.createElement('style')
  el.id = id
  el.textContent = buildTokenCss()
  document.head.appendChild(el)
}
