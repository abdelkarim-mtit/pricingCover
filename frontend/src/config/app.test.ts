import { describe, expect, it } from 'vitest'
import { categoryLabel, countryName } from './app'

describe('countryName', () => {
  it('maps a known code to its name', () => {
    expect(countryName('DE')).toBe('Germany')
    expect(countryName('CZ')).toBe('Czech Republic')
  })

  it('falls back to the code when unknown', () => {
    expect(countryName('XX')).toBe('XX')
  })
})

describe('categoryLabel', () => {
  it('maps a known category to its label', () => {
    expect(categoryLabel('gpus')).toBe('GPUs')
    expect(categoryLabel('smartphones')).toBe('Smartphones')
  })

  it('falls back to the value when unknown', () => {
    expect(categoryLabel('nope')).toBe('nope')
  })
})
