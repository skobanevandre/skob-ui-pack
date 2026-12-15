/**
 * skTwMerge — tailwind-merge с переопределённой картой конфликтов: группа
 * font-size не объявляет leading конфликтующей.
 *
 * Почему: в дефолтном конфиге tailwind-merge
 * conflictingClassGroups['font-size'] = ['leading'], и
 * twMerge('leading-none text-[11px]') удаляет leading-none. Но в CSS
 * Tailwind (проверено компилятором) .leading-* генерируется ПОСЛЕ .text-*:
 * именованный text-sm задаёт и font-size, и line-height, а arbitrary
 * text-[11px] — ТОЛЬКО font-size (без line-height). При этом .leading-none
 * в CSS идёт позже любого .text-* и всегда побеждает в высоте строки,
 * независимо от порядка классов в атрибуте. Поэтому удаление leading-none
 * из строки «leading-none text-[11px]» — регрессия высоты строки (в
 * дефолтной кнопке пропадал leading-none). Объявляем font-size
 * неконфликтующей с leading: оба класса остаются, реальную высоту строки
 * решает порядок таблицы стилей; конфликт внутри самой группы leading
 * (leading-none → leading-6) разрешается как обычно, в пользу последнего
 * класса.
 *
 * Важно: именно override, а не extend — extend ДОБАВЛЯЕТ группы к списку
 * ['leading'], и конфликт font-size → leading сохранился бы.
 */
import { extendTailwindMerge } from 'tailwind-merge'

export const skTwMerge = extendTailwindMerge({ override: { conflictingClassGroups: { 'font-size': [] } } })
