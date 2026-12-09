import { useQuery } from '@tanstack/react-query'
import { fetchEurRates, toEur, type Rates } from '../lib/currency'

const HALF_DAY_MS = 12 * 60 * 60 * 1000

/**
 * Shared EUR exchange-rate access. One cached fetch feeds every card, so prices
 * across the app read in euros regardless of the shop's own currency.
 */
export function useRates() {
  const query = useQuery({
    queryKey: ['eur-rates'],
    queryFn: fetchEurRates,
    staleTime: HALF_DAY_MS,
    gcTime: HALF_DAY_MS,
  })
  const rates: Rates = query.data ?? { EUR: 1 }
  return {
    ready: query.isSuccess,
    rates,
    toEur: (amount: number, currency: string) => toEur(amount, currency, rates),
  }
}
