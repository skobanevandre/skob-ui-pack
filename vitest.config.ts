import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// '#imports' существует только внутри Nuxt: в тестах ставим заглушку;
// import.meta.dev включён — тесты warnPtShape (E20) проверяют предупреждение
export default defineConfig({
  define: {
    'import.meta.dev': true,
  },
  resolve: {
    alias: {
      '#imports': fileURLToPath(new URL('./tests/stubs/imports.ts', import.meta.url)),
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
})
