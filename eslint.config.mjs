// @ts-check
import { createConfigForNuxt } from '@nuxt/eslint-config/flat'

// Тот же набор правил, что у сайта (см. eslint.config.mjs в репозитории
// skob-ui): фабрика @nuxt/eslint-config работает без Nuxt-приложения,
// ей достаточно явных dirs. Пак — модуль, а не приложение: источника
// app/ нет, компоненты лежат плоско в src/runtime/components и
// регистрируются с префиксом Sk (однословные имена файлов — API).
export default createConfigForNuxt(
  {
    dirs: {
      componentsPrefixed: ['src/runtime/components'],
    },
  },
  {
    rules: {
      // Переносы и самозакрытие диктует существующий стиль проекта, а не линтер.
      'vue/max-attributes-per-line': 'off',
      'vue/singleline-html-element-content-newline': 'off',
      'vue/html-self-closing': 'off',
    },
  },
  {
    // SkIcon рисует иконки, зарегистрированные из svg-файлов, через v-html.
    // Источник — svg из реестра пака и регистраций потребителя, не
    // пользовательский ввод.
    files: ['src/runtime/components/icon.vue'],
    rules: {
      'vue/no-v-html': 'off',
    },
  },
)
