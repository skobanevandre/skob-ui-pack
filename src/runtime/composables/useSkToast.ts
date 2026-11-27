/**
 * @file src/runtime/composables/useSkToast.ts
 * Очередь уведомлений (toasts) для SkToaster. Состояние глобальное —
 * useState с ключом 'sk-toasts': вызывать useSkToast() можно из любого
 * места приложения, компонент SkToaster рисует одну общую очередь.
 * Таймер автозакрытия ставится при добавлении и только на клиенте.
 */
import { useState } from '#imports'

/** Тип уведомления: словарь severity пака (info — нейтральный) */
export type SkToastType = 'info' | 'success' | 'warn' | 'error'

/** Опции добавления уведомления */
export interface SkToastOptions {
  /** Тип уведомления — красит иконку */
  type?: SkToastType
  /** Текст сообщения */
  message: string
  /** Время до автозакрытия, мс */
  duration?: number
  /** Закрывать ли автоматически; false — закрывается только крестиком */
  autoClose?: boolean
}

/** Уведомление в очереди */
export interface SkToast {
  /** Уникальный id — по нему крестик удаляет уведомление */
  id: string
  type: SkToastType
  message: string
  duration: number
  autoClose: boolean
}

/** Позиция стека SkToaster в углу экрана */
export type SkToastPosition = 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left'

/**
 * Очередь уведомлений: add/remove плюс шорткаты по типам.
 * Возвращает id добавленного уведомления — пригодится, чтобы закрыть
 * его раньше таймера вызовом remove(id).
 */
export function useSkToast() {
  /** Общая очередь уведомлений */
  const toasts = useState<SkToast[]>('sk-toasts', () => [])

  /**
   * Добавляет уведомление в очередь и, на клиенте, ставит таймер
   * автозакрытия (autoClose + duration > 0).
   */
  const add = (options: SkToastOptions): string => {
    const id = `sk-toast-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const toast: SkToast = {
      id,
      type: options.type ?? 'info',
      message: options.message,
      duration: options.duration ?? 3000,
      autoClose: options.autoClose ?? true,
    }
    toasts.value.push(toast)
    if (import.meta.client && toast.autoClose && toast.duration > 0) {
      setTimeout(() => remove(id), toast.duration)
    }
    return id
  }

  /** Удаляет уведомление по id */
  const remove = (id: string) => {
    toasts.value = toasts.value.filter((toast) => toast.id !== id)
  }

  /** Успех: сохранение, отправка, удачное действие */
  const success = (message: string, options?: Omit<SkToastOptions, 'type' | 'message'>) =>
    add({ type: 'success', message, ...options })

  /** Ошибка: действие не получилось */
  const error = (message: string, options?: Omit<SkToastOptions, 'type' | 'message'>) =>
    add({ type: 'error', message, ...options })

  /** Предупреждение: получилось, но есть о чём сказать */
  const warn = (message: string, options?: Omit<SkToastOptions, 'type' | 'message'>) =>
    add({ type: 'warn', message, ...options })

  /** Нейтральная информация */
  const info = (message: string, options?: Omit<SkToastOptions, 'type' | 'message'>) =>
    add({ type: 'info', message, ...options })

  return { toasts, add, remove, success, error, warn, info }
}
