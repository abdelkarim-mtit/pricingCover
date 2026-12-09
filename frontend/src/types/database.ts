import { z } from 'zod'
import {
  CATEGORY_VALUES,
  COUNTRY_CODES,
  type Category,
  type CountryCode,
} from '../config/app'

/**
 * Zod schemas for every database table. Row types are inferred from these
 * schemas so the schema stays the single source of truth. Timestamps are ISO
 * strings as returned by PostgREST / Supabase.
 */

export const categorySchema = z.enum(CATEGORY_VALUES as [Category, ...Category[]])
export const countryCodeSchema = z.enum(
  COUNTRY_CODES as [CountryCode, ...CountryCode[]],
)

const timestamp = z.string()

export const profileSchema = z.object({
  id: z.uuid(),
  email: z.string().nullable(),
  default_location: z.string().nullable(),
  default_latitude: z.number().nullable(),
  default_longitude: z.number().nullable(),
  countries: z.array(z.string()),
  currency: z.string(),
  theme: z.string().nullable(),
  created_at: timestamp,
  updated_at: timestamp,
})
export type Profile = z.infer<typeof profileSchema>

export const marketplaceSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  name: z.string(),
  base_url: z.string().nullable(),
  country_code: z.string().nullable(),
  is_active: z.boolean(),
  created_at: timestamp,
})
export type Marketplace = z.infer<typeof marketplaceSchema>

export const productSchema = z.object({
  id: z.uuid(),
  category: categorySchema,
  brand: z.string().nullable(),
  model: z.string().nullable(),
  normalized_name: z.string(),
  attributes: z.record(z.string(), z.unknown()).nullable(),
  created_at: timestamp,
  updated_at: timestamp,
})
export type Product = z.infer<typeof productSchema>

export const listingSchema = z.object({
  id: z.uuid(),
  marketplace_id: z.uuid(),
  external_id: z.string(),
  product_id: z.uuid().nullable(),
  title: z.string(),
  description: z.string().nullable(),
  url: z.string(),
  image_url: z.string().nullable(),
  price: z.number(),
  // EUR-normalized price (migration 0003); optional so older rows/DBs still parse.
  price_eur: z.number().nullable().optional(),
  currency: z.string(),
  condition: z.string().nullable(),
  category: z.string().nullable(),
  country_code: z.string().nullable(),
  location: z.string().nullable(),
  seller: z.string().nullable(),
  is_active: z.boolean(),
  first_seen_at: timestamp,
  last_seen_at: timestamp,
  created_at: timestamp,
  updated_at: timestamp,
})
export type Listing = z.infer<typeof listingSchema>

export const favoriteSchema = z.object({
  id: z.uuid(),
  user_id: z.uuid(),
  listing_id: z.uuid(),
  note: z.string().nullable(),
  created_at: timestamp,
})
export type Favorite = z.infer<typeof favoriteSchema>

export const searchSchema = z.object({
  id: z.uuid(),
  user_id: z.uuid(),
  name: z.string(),
  query: z.string(),
  category: z.string().nullable(),
  countries: z.array(z.string()),
  marketplaces: z.array(z.string()),
  min_price: z.number().nullable(),
  max_price: z.number().nullable(),
  condition: z.string().nullable(),
  is_active: z.boolean(),
  last_run_at: timestamp.nullable(),
  created_at: timestamp,
  updated_at: timestamp,
})
export type SavedSearch = z.infer<typeof searchSchema>

export const priceHistorySchema = z.object({
  id: z.uuid(),
  listing_id: z.uuid(),
  price: z.number(),
  currency: z.string(),
  recorded_at: timestamp,
  created_at: timestamp,
})
export type PriceHistory = z.infer<typeof priceHistorySchema>

export const collectionLogSchema = z.object({
  id: z.uuid(),
  marketplace_id: z.uuid().nullable(),
  search_id: z.uuid().nullable(),
  status: z.string(),
  items_found: z.number(),
  items_new: z.number(),
  items_updated: z.number(),
  message: z.string().nullable(),
  error: z.string().nullable(),
  started_at: timestamp.nullable(),
  finished_at: timestamp.nullable(),
  created_at: timestamp,
})
export type CollectionLog = z.infer<typeof collectionLogSchema>

/** A listing joined with its marketplace, as returned by list queries. */
export type ListingWithMarketplace = Listing & {
  marketplace: Pick<Marketplace, 'id' | 'slug' | 'name'> | null
}
