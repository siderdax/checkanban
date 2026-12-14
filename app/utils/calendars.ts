import type { ProjectColor } from '#shared/types'

// A calendar's colour is its project's. `primary` is the fallback while calendars load.
export type CalendarColor = ProjectColor | 'primary'

// Static class maps so Tailwind sees the full class names at build time.
// `data-active` is the hover shade held: a chip wears it while its popover is
// open and while it is being dragged.
export const eventBlockClasses: Record<CalendarColor, string> = {
  primary: 'bg-primary/15 hover:bg-primary/25 data-active:bg-primary/25 text-primary border-primary',
  neutral: 'bg-stone-400/15 hover:bg-stone-400/25 data-active:bg-stone-400/25 text-stone-700 dark:text-stone-300 border-stone-400',
  stone: 'bg-amber-800/15 hover:bg-amber-800/25 data-active:bg-amber-800/25 text-amber-800 dark:text-amber-300 border-amber-800',
  red: 'bg-red-500/15 hover:bg-red-500/25 data-active:bg-red-500/25 text-red-700 dark:text-red-300 border-red-500',
  orange: 'bg-orange-500/15 hover:bg-orange-500/25 data-active:bg-orange-500/25 text-orange-700 dark:text-orange-300 border-orange-500',
  amber: 'bg-amber-500/15 hover:bg-amber-500/25 data-active:bg-amber-500/25 text-amber-700 dark:text-amber-300 border-amber-500',
  yellow: 'bg-yellow-500/15 hover:bg-yellow-500/25 data-active:bg-yellow-500/25 text-yellow-700 dark:text-yellow-300 border-yellow-500',
  green: 'bg-green-500/15 hover:bg-green-500/25 data-active:bg-green-500/25 text-green-700 dark:text-green-300 border-green-500',
  teal: 'bg-teal-500/15 hover:bg-teal-500/25 data-active:bg-teal-500/25 text-teal-700 dark:text-teal-300 border-teal-500',
  sky: 'bg-sky-500/15 hover:bg-sky-500/25 data-active:bg-sky-500/25 text-sky-700 dark:text-sky-300 border-sky-500',
  blue: 'bg-blue-500/15 hover:bg-blue-500/25 data-active:bg-blue-500/25 text-blue-700 dark:text-blue-300 border-blue-500',
  violet: 'bg-violet-500/15 hover:bg-violet-500/25 data-active:bg-violet-500/25 text-violet-700 dark:text-violet-300 border-violet-500',
  purple: 'bg-purple-500/15 hover:bg-purple-500/25 data-active:bg-purple-500/25 text-purple-700 dark:text-purple-300 border-purple-500',
  pink: 'bg-pink-500/15 hover:bg-pink-500/25 data-active:bg-pink-500/25 text-pink-700 dark:text-pink-300 border-pink-500',
}

// The phone month cell has no room for a dot and a time, so below `lg` a
// timed chip becomes a tinted pill: the calendar color carried by the fill
export const eventChipCompactClasses: Record<CalendarColor, string> = {
  primary: 'max-lg:bg-primary/15 max-lg:text-primary',
  neutral: 'max-lg:bg-stone-400/15 max-lg:text-stone-700 dark:max-lg:text-stone-300',
  stone: 'max-lg:bg-amber-800/15 max-lg:text-amber-700 dark:max-lg:text-amber-300',
  red: 'max-lg:bg-red-500/15 max-lg:text-red-700 dark:max-lg:text-red-300',
  orange: 'max-lg:bg-orange-500/15 max-lg:text-orange-700 dark:max-lg:text-orange-300',
  amber: 'max-lg:bg-amber-500/15 max-lg:text-amber-700 dark:max-lg:text-amber-300',
  yellow: 'max-lg:bg-yellow-500/15 max-lg:text-yellow-700 dark:max-lg:text-yellow-300',
  green: 'max-lg:bg-green-500/15 max-lg:text-green-700 dark:max-lg:text-green-300',
  teal: 'max-lg:bg-teal-500/15 max-lg:text-teal-700 dark:max-lg:text-teal-300',
  sky: 'max-lg:bg-sky-500/15 max-lg:text-sky-700 dark:max-lg:text-sky-300',
  blue: 'max-lg:bg-blue-500/15 max-lg:text-blue-700 dark:max-lg:text-blue-300',
  violet: 'max-lg:bg-violet-500/15 max-lg:text-violet-700 dark:max-lg:text-violet-300',
  purple: 'max-lg:bg-purple-500/15 max-lg:text-purple-700 dark:max-lg:text-purple-300',
  pink: 'max-lg:bg-pink-500/15 max-lg:text-pink-700 dark:max-lg:text-pink-300',
}

export const calendarDotClasses: Record<CalendarColor, string> = {
  primary: 'bg-primary',
  neutral: 'bg-stone-400',
  stone: 'bg-amber-800',
  red: 'bg-red-500',
  orange: 'bg-orange-500',
  amber: 'bg-amber-500',
  yellow: 'bg-yellow-500',
  green: 'bg-green-500',
  teal: 'bg-teal-500',
  sky: 'bg-sky-500',
  blue: 'bg-blue-500',
  violet: 'bg-violet-500',
  purple: 'bg-purple-500',
  pink: 'bg-pink-500',
}

// The focus ring: the colour at a quarter, which only gets a width once `focus-visible` gives the outline one
export const eventOutlineClasses: Record<CalendarColor, string> = {
  primary: 'outline-primary/25',
  neutral: 'outline-stone-400/25',
  stone: 'outline-amber-800/25',
  red: 'outline-red-500/25',
  orange: 'outline-orange-500/25',
  amber: 'outline-amber-500/25',
  yellow: 'outline-yellow-500/25',
  green: 'outline-green-500/25',
  teal: 'outline-teal-500/25',
  sky: 'outline-sky-500/25',
  blue: 'outline-blue-500/25',
  violet: 'outline-violet-500/25',
  purple: 'outline-purple-500/25',
  pink: 'outline-pink-500/25',
}
