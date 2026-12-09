import { describe, expect, it } from 'vitest'
import { buildTokenCss, color, cssVarName, palette } from './tokens'

describe('design tokens', () => {
  it('maps camelCase keys to kebab-case CSS vars', () => {
    expect(cssVarName('surfaceAlt')).toBe('--pc-surface-alt')
    expect(cssVarName('accentText')).toBe('--pc-accent-text')
    expect(cssVarName('bg')).toBe('--pc-bg')
  })

  it('color() returns a CSS var reference', () => {
    expect(color('surface')).toBe('var(--pc-surface)')
  })

  it('light and dark palettes define the same keys', () => {
    expect(Object.keys(palette.light).sort()).toEqual(Object.keys(palette.dark).sort())
  })

  it('emits a :root block and a dark override with every colour', () => {
    const css = buildTokenCss()
    expect(css).toContain(':root {')
    expect(css).toContain(":root[data-theme='dark']")
    // every palette colour must appear as a declared var
    for (const key of Object.keys(palette.light)) {
      expect(css).toContain(`${cssVarName(key)}:`)
    }
  })
})
