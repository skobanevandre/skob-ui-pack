/**
 * Fixture для tests/loader.test.ts: шкурка с чужими ключами и не-строкой
 * в defaults — загрузчик должен упасть с понятной ошибкой.
 */
export default {
  defaults: { panel: 42 },
  components: { buttony: { root: 'x' } },
  extra: {},
}
