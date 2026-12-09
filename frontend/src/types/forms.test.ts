import { describe, expect, it } from 'vitest'
import { loginFormSchema, savedSearchFormSchema } from './forms'

describe('loginFormSchema', () => {
  it('accepts a valid email and password', () => {
    expect(
      loginFormSchema.safeParse({ email: 'admin@example.com', password: 'secret1' })
        .success,
    ).toBe(true)
  })

  it('rejects an invalid email', () => {
    expect(
      loginFormSchema.safeParse({ email: 'not-an-email', password: 'secret1' }).success,
    ).toBe(false)
  })

  it('rejects a short password', () => {
    expect(
      loginFormSchema.safeParse({ email: 'admin@example.com', password: '123' }).success,
    ).toBe(false)
  })
})

describe('savedSearchFormSchema', () => {
  const base = {
    name: 'Cheap GPUs',
    query: 'rtx 4070',
    category: null,
    countries: ['DE'],
    marketplaces: [],
    min_price: null,
    max_price: null,
    condition: null,
    is_active: true,
  }

  it('accepts a complete form', () => {
    expect(savedSearchFormSchema.safeParse(base).success).toBe(true)
  })

  it('requires at least one country', () => {
    expect(savedSearchFormSchema.safeParse({ ...base, countries: [] }).success).toBe(false)
  })

  it('requires a name and query', () => {
    expect(savedSearchFormSchema.safeParse({ ...base, name: '' }).success).toBe(false)
    expect(savedSearchFormSchema.safeParse({ ...base, query: '' }).success).toBe(false)
  })
})
