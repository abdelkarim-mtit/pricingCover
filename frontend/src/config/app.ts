/**
 * Static application configuration shared across the frontend.
 *
 * These values describe the fixed domain of the app: the countries we watch,
 * the product categories we track, and the default location. They mirror the
 * constants used by the Python collector and the database check constraints.
 */

export const APP_NAME = 'pricingCover'

/** Default currency for the whole app. */
export const DEFAULT_CURRENCY = 'EUR'

/** Supported countries, in display order. Codes are ISO 3166-1 alpha-2. */
export const COUNTRIES = [
  { code: 'DE', name: 'Germany', flag: '🇩🇪' },
  { code: 'FR', name: 'France', flag: '🇫🇷' },
  { code: 'BE', name: 'Belgium', flag: '🇧🇪' },
  { code: 'NL', name: 'Netherlands', flag: '🇳🇱' },
  { code: 'CZ', name: 'Czech Republic', flag: '🇨🇿' },
] as const

export const COUNTRY_CODES = COUNTRIES.map((c) => c.code)
export type CountryCode = (typeof COUNTRIES)[number]['code']

/** Product categories, in display order. */
export const CATEGORIES = [
  { value: 'smartphones', label: 'Smartphones' },
  { value: 'laptops', label: 'Laptops' },
  { value: 'gpus', label: 'GPUs' },
  { value: 'components', label: 'Computer components' },
  { value: 'tablets', label: 'Tablets' },
  { value: 'consoles', label: 'Gaming consoles' },
  { value: 'cameras', label: 'Cameras' },
  { value: 'smartwatches', label: 'Smartwatches' },
  { value: 'other', label: 'Other electronics' },
] as const

export const CATEGORY_VALUES = CATEGORIES.map((c) => c.value)
export type Category = (typeof CATEGORIES)[number]['value']

/** Listing condition options used in search filters. */
export const CONDITIONS = [
  { value: 'new', label: 'New' },
  { value: 'used', label: 'Used' },
  { value: 'refurbished', label: 'Refurbished' },
  { value: 'for_parts', label: 'For parts / not working' },
] as const

export type Condition = (typeof CONDITIONS)[number]['value']

/** Default location for the single administrator. */
export const DEFAULT_LOCATION = {
  label: 'Dresden, Germany',
  countryCode: 'DE' as CountryCode,
  latitude: 51.0504,
  longitude: 13.7373,
}

/** Human readable label for a country code. */
export function countryName(code: string): string {
  return COUNTRIES.find((c) => c.code === code)?.name ?? code
}

/** Human readable label for a category value. */
export function categoryLabel(value: string): string {
  return CATEGORIES.find((c) => c.value === value)?.label ?? value
}
