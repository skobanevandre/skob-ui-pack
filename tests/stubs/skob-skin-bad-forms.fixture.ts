/**
 * Fixture для tests/loader.test.ts: три неверные формы раздела components
 * из живого прогона документации — строка вместо секции-состояния,
 * форма pt инстанса { class, style } и опечатка в ключе секции.
 * Загрузчик должен упасть с понятной ошибкой по каждой, а не молча ничего
 * не делать.
 */
export default {
  components: {
    input: {
      field: 'border-x',
      filed: 'border-y',
    },
    card: {
      root: { class: 'rounded-none' },
    },
  },
}
