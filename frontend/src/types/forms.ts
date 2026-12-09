import { z } from 'zod'

/** Validation schemas for the forms used across the app. */

export const loginFormSchema = z.object({
  email: z.email('Enter a valid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})
export type LoginForm = z.infer<typeof loginFormSchema>

export const savedSearchFormSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  query: z.string().min(1, 'Search term is required'),
  category: z.string().nullable(),
  countries: z.array(z.string()).min(1, 'Select at least one country'),
  marketplaces: z.array(z.string()),
  min_price: z.number().nonnegative().nullable(),
  max_price: z.number().nonnegative().nullable(),
  condition: z.string().nullable(),
  is_active: z.boolean(),
})
export type SavedSearchForm = z.infer<typeof savedSearchFormSchema>

export const settingsFormSchema = z.object({
  default_location: z.string().min(1, 'Location is required'),
  countries: z.array(z.string()).min(1, 'Select at least one country'),
  currency: z.string().min(1, 'Currency is required'),
})
export type SettingsForm = z.infer<typeof settingsFormSchema>
