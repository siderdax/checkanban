import type { ProjectColor, TaskStatus } from '#shared/types'

// Literal class strings so Tailwind picks them up.
// Pastel throughout: a light fill for chips, a soft mid-tone for dots
export const COLOR_CLASSES: Record<ProjectColor, { dot: string, soft: string }> = {
  neutral: { dot: 'bg-stone-300', soft: 'bg-stone-100 text-stone-800 dark:bg-stone-400/20 dark:text-stone-200' },
  stone: { dot: 'bg-[#d6bc9a]', soft: 'bg-[#f4ebdf] text-[#6b4f2f] dark:bg-[#d6bc9a]/20 dark:text-[#ead9c0]' },
  red: { dot: 'bg-red-300', soft: 'bg-red-100 text-red-800 dark:bg-red-400/20 dark:text-red-200' },
  orange: { dot: 'bg-orange-300', soft: 'bg-orange-100 text-orange-800 dark:bg-orange-400/20 dark:text-orange-200' },
  amber: { dot: 'bg-amber-300', soft: 'bg-amber-100 text-amber-800 dark:bg-amber-400/20 dark:text-amber-200' },
  yellow: { dot: 'bg-yellow-300', soft: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-400/20 dark:text-yellow-200' },
  lime: { dot: 'bg-lime-300', soft: 'bg-lime-100 text-lime-800 dark:bg-lime-400/20 dark:text-lime-200' },
  green: { dot: 'bg-green-300', soft: 'bg-green-100 text-green-800 dark:bg-green-400/20 dark:text-green-200' },
  emerald: { dot: 'bg-emerald-300', soft: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-400/20 dark:text-emerald-200' },
  teal: { dot: 'bg-teal-300', soft: 'bg-teal-100 text-teal-800 dark:bg-teal-400/20 dark:text-teal-200' },
  cyan: { dot: 'bg-cyan-300', soft: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-400/20 dark:text-cyan-200' },
  sky: { dot: 'bg-sky-300', soft: 'bg-sky-100 text-sky-800 dark:bg-sky-400/20 dark:text-sky-200' },
  blue: { dot: 'bg-blue-300', soft: 'bg-blue-100 text-blue-800 dark:bg-blue-400/20 dark:text-blue-200' },
  indigo: { dot: 'bg-indigo-300', soft: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-400/20 dark:text-indigo-200' },
  violet: { dot: 'bg-violet-300', soft: 'bg-violet-100 text-violet-800 dark:bg-violet-400/20 dark:text-violet-200' },
  purple: { dot: 'bg-purple-300', soft: 'bg-purple-100 text-purple-800 dark:bg-purple-400/20 dark:text-purple-200' },
  fuchsia: { dot: 'bg-fuchsia-300', soft: 'bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-400/20 dark:text-fuchsia-200' },
  pink: { dot: 'bg-pink-300', soft: 'bg-pink-100 text-pink-800 dark:bg-pink-400/20 dark:text-pink-200' },
  rose: { dot: 'bg-rose-300', soft: 'bg-rose-100 text-rose-800 dark:bg-rose-400/20 dark:text-rose-200' }
}

export const STATUS_CLASSES: Record<TaskStatus, { dot: string, soft: string, text: string, toast: { root: string, icon: string, progress: string }, column: string }> = {
  todo: { dot: 'bg-stone-400', soft: 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300', text: 'text-stone-600 dark:text-stone-300', toast: { root: 'ring-stone-500/40 bg-[color-mix(in_oklab,var(--color-stone-500)_12%,var(--ui-bg))]', icon: 'text-stone-600 dark:text-stone-400', progress: '[&_[data-slot=indicator]]:bg-stone-500' }, column: 'bg-stone-100/70 dark:bg-stone-800/50 dark:ring-1 dark:ring-inset dark:ring-stone-700/40' },
  doing: { dot: 'bg-blue-500', soft: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300', text: 'text-blue-700 dark:text-blue-300', toast: { root: 'ring-blue-500/40 bg-[color-mix(in_oklab,var(--color-blue-500)_12%,var(--ui-bg))]', icon: 'text-blue-600 dark:text-blue-400', progress: '[&_[data-slot=indicator]]:bg-blue-500' }, column: 'bg-blue-50/60 dark:bg-blue-900/25 dark:ring-1 dark:ring-inset dark:ring-blue-800/30' },
  testing: { dot: 'bg-pink-500', soft: 'bg-pink-50 text-pink-700 dark:bg-pink-950/60 dark:text-pink-300', text: 'text-pink-700 dark:text-pink-300', toast: { root: 'ring-pink-500/40 bg-[color-mix(in_oklab,var(--color-pink-500)_12%,var(--ui-bg))]', icon: 'text-pink-600 dark:text-pink-400', progress: '[&_[data-slot=indicator]]:bg-pink-500' }, column: 'bg-pink-50/60 dark:bg-pink-900/25 dark:ring-1 dark:ring-inset dark:ring-pink-800/30' },
  review: { dot: 'bg-purple-500', soft: 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300', text: 'text-purple-700 dark:text-purple-300', toast: { root: 'ring-purple-500/40 bg-[color-mix(in_oklab,var(--color-purple-500)_12%,var(--ui-bg))]', icon: 'text-purple-600 dark:text-purple-400', progress: '[&_[data-slot=indicator]]:bg-purple-500' }, column: 'bg-purple-50/60 dark:bg-purple-900/25 dark:ring-1 dark:ring-inset dark:ring-purple-800/30' },
  done: { dot: 'bg-green-500', soft: 'bg-green-50 text-green-700 dark:bg-green-950/60 dark:text-green-300', text: 'text-green-700 dark:text-green-300', toast: { root: 'ring-green-500/40 bg-[color-mix(in_oklab,var(--color-green-500)_12%,var(--ui-bg))]', icon: 'text-green-600 dark:text-green-400', progress: '[&_[data-slot=indicator]]:bg-green-500' }, column: 'bg-green-50/60 dark:bg-green-900/25 dark:ring-1 dark:ring-inset dark:ring-green-800/30' }
}
