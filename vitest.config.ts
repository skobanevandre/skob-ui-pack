import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

// '#imports' существует только внутри Nuxt: в тестах ставим заглушку;
// import.meta.dev включён — тесты warnPtShape (E20) проверяют предупреждение.
// plugin-vue нужен рендер-тестам компонентов (confirmDialogRender.test.ts):
// .vue-файлы компилируются на лету; остальным тестам плагин безвреден.
export default defineConfig({
  plugins: [vue()],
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
