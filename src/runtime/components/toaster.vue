<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { SkToastPosition, SkToastType } from '../composables/useSkToast'
import type { SkToasterPt } from '../utils/passThrough'
import { resolveToastIcon, resolveToasterPt } from '../utils/passThrough'
import { useSkLocale } from '../composables/useSkLocale'
// Локальный импорт: внутренняя композиция не зависит от опции prefix модуля
import SkIcon from './icon.vue'
import { useSkToast } from '../composables/useSkToast'

/**
 * SkToaster — стек уведомлений в углу экрана. Монтируется один раз
 * в layout или app.vue; очередь ведёт composable useSkToast: add/remove
 * и шорткаты success, error, warn, info. Автозакрытие тоже считает
 * composable (duration, autoClose), компонент только рисует очередь.
 * Карточки телепортируются в body и выезжают от стороны угла (проп
 * position). Телепорт включается только после клиентского монтирования:
 * в SSR стек не пишется в teleports.body, обёртка ClientOnly не нужна —
 * очередь из useState сериализуется и отрисовывается после гидратации.
 * Тип уведомления красит только иконку, карточка единая для
 * всех типов. Контейнер — живая область aria-live="polite": она существует
 * до появления тостов, поэтому скринридер объявляет каждый новый. Крестик
 * закрывает раньше таймера.
 */
interface Props {
  /** Угол экрана, в котором живёт стек */
  position?: SkToastPosition
  /** Секции { class, style } поверх шкурки; секция дополняет строку по умолчанию, конфликты классов разрешает tailwind-merge */
  pt?: SkToasterPt
}

const props = withDefaults(defineProps<Props>(), {
  position: 'top-right',
  pt: undefined,
})

const { toasts, remove } = useSkToast()

/** На сервере и первом кадре гидратации телепорта нет — порядок teleports.body не расходится */
const mounted = ref(false)
onMounted(() => {
  mounted.value = true
})

/** Классы стека и анимации — от угла экрана */
const resolved = computed(() => resolveToasterPt({ position: props.position }, props.pt))

/** Локаль: aria-метка крестика закрытия тоста */
const { dict } = useSkLocale()

/** Имя иконки реестра по типу уведомления */
const toastIcons: Record<SkToastType, string> = {
  info: 'info',
  success: 'check',
  warn: 'alert',
  error: 'close',
}

/** Классы иконки одного тоста — от типа уведомления */
const iconFor = (type: SkToastType) => resolveToastIcon({ type }, props.pt)
</script>

<template>
  <Teleport v-if="mounted" to="body">
    <div :class="resolved.root.class" :style="resolved.root.style" aria-live="polite">
      <TransitionGroup
        :enter-active-class="resolved.transition.enterActive"
        :enter-from-class="resolved.transition.enterFrom"
        :enter-to-class="resolved.transition.enterTo"
        :leave-active-class="resolved.transition.leaveActive"
        :leave-from-class="resolved.transition.leaveFrom"
        :leave-to-class="resolved.transition.leaveTo"
        :move-class="resolved.transition.move"
      >
        <div
          v-for="toast in toasts"
          :key="toast.id"
          role="status"
          :class="resolved.toast.class"
          :style="resolved.toast.style"
        >
          <SkIcon
            :name="toastIcons[toast.type]"
            :class="iconFor(toast.type).class"
            :style="iconFor(toast.type).style"
          />
          <span :class="resolved.message.class" :style="resolved.message.style">{{ toast.message }}</span>
          <button
            type="button"
            :aria-label="dict.common.close"
            :class="resolved.close.class"
            :style="resolved.close.style"
            @click="remove(toast.id)"
          >
            <SkIcon name="close" />
          </button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>
