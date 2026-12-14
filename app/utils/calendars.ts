import type { ProjectColor } from '#shared/types'

// A calendar's colour is its project's. `primary` is the fallback while calendars load.
export type CalendarColor = ProjectColor | 'primary'

// Static class maps so Tailwind sees the full class names at build time. The
// palette is pastel: a light wash for the fill, a deeper shade of the same
// hue for the text. `data-active` is the hover shade held: a chip wears it
// while its popover is open and while it is being dragged.
export const eventBlockClasses: Record<CalendarColor, string> = {
  primary: 'bg-primary/15 hover:bg-primary/25 data-active:bg-primary/25 text-primary border-primary',
  neutral: 'bg-stone-300/30 hover:bg-stone-300/45 data-active:bg-stone-300/45 text-stone-800 dark:text-stone-200 border-stone-300',
  stone: 'bg-[#d6bc9a]/30 hover:bg-[#d6bc9a]/45 data-active:bg-[#d6bc9a]/45 text-[#6b4f2f] dark:text-[#ead9c0] border-[#d6bc9a]',
  red: 'bg-red-300/30 hover:bg-red-300/45 data-active:bg-red-300/45 text-red-800 dark:text-red-200 border-red-300',
  orange: 'bg-orange-300/30 hover:bg-orange-300/45 data-active:bg-orange-300/45 text-orange-800 dark:text-orange-200 border-orange-300',
  amber: 'bg-amber-300/30 hover:bg-amber-300/45 data-active:bg-amber-300/45 text-amber-800 dark:text-amber-200 border-amber-300',
  yellow: 'bg-yellow-300/30 hover:bg-yellow-300/45 data-active:bg-yellow-300/45 text-yellow-800 dark:text-yellow-200 border-yellow-300',
  lime: 'bg-lime-300/30 hover:bg-lime-300/45 data-active:bg-lime-300/45 text-lime-800 dark:text-lime-200 border-lime-300',
  green: 'bg-green-300/30 hover:bg-green-300/45 data-active:bg-green-300/45 text-green-800 dark:text-green-200 border-green-300',
  emerald: 'bg-emerald-300/30 hover:bg-emerald-300/45 data-active:bg-emerald-300/45 text-emerald-800 dark:text-emerald-200 border-emerald-300',
  teal: 'bg-teal-300/30 hover:bg-teal-300/45 data-active:bg-teal-300/45 text-teal-800 dark:text-teal-200 border-teal-300',
  cyan: 'bg-cyan-300/30 hover:bg-cyan-300/45 data-active:bg-cyan-300/45 text-cyan-800 dark:text-cyan-200 border-cyan-300',
  sky: 'bg-sky-300/30 hover:bg-sky-300/45 data-active:bg-sky-300/45 text-sky-800 dark:text-sky-200 border-sky-300',
  blue: 'bg-blue-300/30 hover:bg-blue-300/45 data-active:bg-blue-300/45 text-blue-800 dark:text-blue-200 border-blue-300',
  indigo: 'bg-indigo-300/30 hover:bg-indigo-300/45 data-active:bg-indigo-300/45 text-indigo-800 dark:text-indigo-200 border-indigo-300',
  violet: 'bg-violet-300/30 hover:bg-violet-300/45 data-active:bg-violet-300/45 text-violet-800 dark:text-violet-200 border-violet-300',
  purple: 'bg-purple-300/30 hover:bg-purple-300/45 data-active:bg-purple-300/45 text-purple-800 dark:text-purple-200 border-purple-300',
  fuchsia: 'bg-fuchsia-300/30 hover:bg-fuchsia-300/45 data-active:bg-fuchsia-300/45 text-fuchsia-800 dark:text-fuchsia-200 border-fuchsia-300',
  pink: 'bg-pink-300/30 hover:bg-pink-300/45 data-active:bg-pink-300/45 text-pink-800 dark:text-pink-200 border-pink-300',
  rose: 'bg-rose-300/30 hover:bg-rose-300/45 data-active:bg-rose-300/45 text-rose-800 dark:text-rose-200 border-rose-300',
}

// The phone month cell has no room for a dot and a time, so below `lg` a
// timed chip becomes a tinted pill: the calendar color carried by the fill
export const eventChipCompactClasses: Record<CalendarColor, string> = {
  primary: 'max-lg:bg-primary/15 max-lg:text-primary',
  neutral: 'max-lg:bg-stone-300/30 max-lg:text-stone-800 dark:max-lg:text-stone-200',
  stone: 'max-lg:bg-[#d6bc9a]/30 max-lg:text-[#6b4f2f] dark:max-lg:text-[#ead9c0]',
  red: 'max-lg:bg-red-300/30 max-lg:text-red-800 dark:max-lg:text-red-200',
  orange: 'max-lg:bg-orange-300/30 max-lg:text-orange-800 dark:max-lg:text-orange-200',
  amber: 'max-lg:bg-amber-300/30 max-lg:text-amber-800 dark:max-lg:text-amber-200',
  yellow: 'max-lg:bg-yellow-300/30 max-lg:text-yellow-800 dark:max-lg:text-yellow-200',
  lime: 'max-lg:bg-lime-300/30 max-lg:text-lime-800 dark:max-lg:text-lime-200',
  green: 'max-lg:bg-green-300/30 max-lg:text-green-800 dark:max-lg:text-green-200',
  emerald: 'max-lg:bg-emerald-300/30 max-lg:text-emerald-800 dark:max-lg:text-emerald-200',
  teal: 'max-lg:bg-teal-300/30 max-lg:text-teal-800 dark:max-lg:text-teal-200',
  cyan: 'max-lg:bg-cyan-300/30 max-lg:text-cyan-800 dark:max-lg:text-cyan-200',
  sky: 'max-lg:bg-sky-300/30 max-lg:text-sky-800 dark:max-lg:text-sky-200',
  blue: 'max-lg:bg-blue-300/30 max-lg:text-blue-800 dark:max-lg:text-blue-200',
  indigo: 'max-lg:bg-indigo-300/30 max-lg:text-indigo-800 dark:max-lg:text-indigo-200',
  violet: 'max-lg:bg-violet-300/30 max-lg:text-violet-800 dark:max-lg:text-violet-200',
  purple: 'max-lg:bg-purple-300/30 max-lg:text-purple-800 dark:max-lg:text-purple-200',
  fuchsia: 'max-lg:bg-fuchsia-300/30 max-lg:text-fuchsia-800 dark:max-lg:text-fuchsia-200',
  pink: 'max-lg:bg-pink-300/30 max-lg:text-pink-800 dark:max-lg:text-pink-200',
  rose: 'max-lg:bg-rose-300/30 max-lg:text-rose-800 dark:max-lg:text-rose-200',
}

export const calendarDotClasses: Record<CalendarColor, string> = {
  primary: 'bg-primary',
  neutral: 'bg-stone-300',
  stone: 'bg-[#d6bc9a]',
  red: 'bg-red-300',
  orange: 'bg-orange-300',
  amber: 'bg-amber-300',
  yellow: 'bg-yellow-300',
  lime: 'bg-lime-300',
  green: 'bg-green-300',
  emerald: 'bg-emerald-300',
  teal: 'bg-teal-300',
  cyan: 'bg-cyan-300',
  sky: 'bg-sky-300',
  blue: 'bg-blue-300',
  indigo: 'bg-indigo-300',
  violet: 'bg-violet-300',
  purple: 'bg-purple-300',
  fuchsia: 'bg-fuchsia-300',
  pink: 'bg-pink-300',
  rose: 'bg-rose-300',
}

// The focus ring: the colour at a fraction, which only gets a width once `focus-visible` gives the outline one
export const eventOutlineClasses: Record<CalendarColor, string> = {
  primary: 'outline-primary/25',
  neutral: 'outline-stone-400/40',
  stone: 'outline-[#d6bc9a]/50',
  red: 'outline-red-400/40',
  orange: 'outline-orange-400/40',
  amber: 'outline-amber-400/40',
  yellow: 'outline-yellow-400/40',
  lime: 'outline-lime-400/40',
  green: 'outline-green-400/40',
  emerald: 'outline-emerald-400/40',
  teal: 'outline-teal-400/40',
  cyan: 'outline-cyan-400/40',
  sky: 'outline-sky-400/40',
  blue: 'outline-blue-400/40',
  indigo: 'outline-indigo-400/40',
  violet: 'outline-violet-400/40',
  purple: 'outline-purple-400/40',
  fuchsia: 'outline-fuchsia-400/40',
  pink: 'outline-pink-400/40',
  rose: 'outline-rose-400/40',
}
