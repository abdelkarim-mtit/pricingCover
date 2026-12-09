import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { TamaguiProvider } from '@tamagui/core'
import { tamaguiConfig } from './tamagui.config'

export type ColorScheme = 'light' | 'dark'

type ThemeContextValue = {
  scheme: ColorScheme
  toggle: () => void
  setScheme: (scheme: ColorScheme) => void
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined)
const STORAGE_KEY = 'pricingcover.theme'

function readInitialScheme(): ColorScheme {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored === 'light' || stored === 'dark') return stored
    if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) return 'dark'
  } catch {
    // Ignore storage/matchMedia access errors.
  }
  return 'light'
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [scheme, setSchemeState] = useState<ColorScheme>(readInitialScheme)

  const setScheme = (next: ColorScheme) => {
    setSchemeState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Ignore storage write errors (e.g. private mode).
    }
  }

  // Keep the <html> flag in sync so native form controls (styled in index.css)
  // follow the same light/dark choice as the Tamagui components.
  useEffect(() => {
    document.documentElement.dataset.theme = scheme
  }, [scheme])

  const value = useMemo<ThemeContextValue>(
    () => ({
      scheme,
      setScheme,
      toggle: () => setScheme(scheme === 'light' ? 'dark' : 'light'),
    }),
    [scheme],
  )

  return (
    <ThemeContext.Provider value={value}>
      <TamaguiProvider config={tamaguiConfig} defaultTheme={scheme}>
        {children}
      </TamaguiProvider>
    </ThemeContext.Provider>
  )
}

export function useColorScheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useColorScheme must be used within a ThemeProvider')
  return ctx
}
