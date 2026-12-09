import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  // Tamagui's runtime reads a few process.env.* flags. We don't use the Tamagui
  // compiler plugin (kept intentionally simple), so provide them here.
  define: {
    'process.env': JSON.stringify({ NODE_ENV: mode }),
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    css: false,
  },
}))
