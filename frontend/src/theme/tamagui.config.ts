import { defaultConfig } from '@tamagui/config/v6'
import { createTamagui } from '@tamagui/core'

/**
 * Tamagui configuration.
 *
 * We use the official default config (tokens, themes, media queries, fonts)
 * at runtime. No build-time optimizing compiler plugin is used: this keeps the
 * local setup simple and robust, which is all a personal app needs.
 */
export const tamaguiConfig = createTamagui(defaultConfig)

export type AppTamaguiConfig = typeof tamaguiConfig

// Register the config type so styled components get full type-safety.
declare module '@tamagui/core' {
  interface TamaguiCustomConfig extends AppTamaguiConfig {}
}

export default tamaguiConfig
