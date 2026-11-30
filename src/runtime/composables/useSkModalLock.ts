/**
 * @file app/composables/useSkModalLock.ts
 * Замок прокрутки фона под открытыми модалками (SkDialog, SkConfirmDialog).
 *
 * Счётчик общий для всех модальных компонентов: замок ставится при первом
 * открытии и снимается при закрытии последнего — вложенные модалки
 * (диалог из диалога, подтверждение поверх диалога) держат замок, пока
 * открыт хотя бы один. Замок — overflow: hidden на body: у сайта нет своего
 * overflow на html, поэтому body-overflow распространяется на viewport.
 * Ширину пропавшего скроллбара компенсирует padding-right, чтобы страница
 * не дёргалась под затемнением.
 */

let lockCount = 0
let savedOverflow = ''
let savedPaddingRight = ''

export function useSkModalLock() {
  /** Открытие модалки: первый замок красит body, вложенные растят счётчик */
  const lock = () => {
    if (import.meta.server) return
    lockCount++
    if (lockCount > 1) return
    const body = document.body
    savedOverflow = body.style.overflow
    savedPaddingRight = body.style.paddingRight
    // ширина скроллбара, который исчезнет вместе с прокруткой
    const scrollbar = window.innerWidth - document.documentElement.clientWidth
    if (scrollbar > 0) {
      body.style.paddingRight = `calc(${savedPaddingRight || '0px'} + ${scrollbar}px)`
    }
    body.style.overflow = 'hidden'
  }

  /** Закрытие модалки: последний закрытый возвращает body как было */
  const unlock = () => {
    if (import.meta.server) return
    if (lockCount === 0) return
    lockCount--
    if (lockCount > 0) return
    const body = document.body
    body.style.overflow = savedOverflow
    body.style.paddingRight = savedPaddingRight
    savedOverflow = ''
    savedPaddingRight = ''
  }

  return { lock, unlock }
}
