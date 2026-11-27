import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// '#imports' существует только внутри Nuxt: в тестах ставим заглушку
export default defineConfig({
  resolve: {
    alias: {
      '#imports': fileURLToPath(new URL('./tests/stubs/imports.ts', import.meta.url)),
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
})
