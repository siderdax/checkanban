import type { ProjectColor, TaskStatus } from '#shared/types'

// Literal class strings so Tailwind picks them up.
export const COLOR_CLASSES: Record<ProjectColor, { dot: string, soft: string }> = {
  neutral: { dot: 'bg-stone-400', soft: 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300' },
  stone: { dot: 'bg-amber-800', soft: 'bg-amber-900/10 text-amber-900 dark:bg-amber-900/30 dark:text-amber-200' },
  red: { dot: 'bg-red-500', soft: 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300' },
  orange: { dot: 'bg-orange-500', soft: 'bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300' },
  amber: { dot: 'bg-amber-500', soft: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300' },
  yellow: { dot: 'bg-yellow-400', soft: 'bg-yellow-50 text-yellow-700 dark:bg-yellow-950/60 dark:text-yellow-300' },
  green: { dot: 'bg-green-500', soft: 'bg-green-50 text-green-700 dark:bg-green-950/60 dark:text-green-300' },
  teal: { dot: 'bg-teal-500', soft: 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300' },
  sky: { dot: 'bg-sky-500', soft: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300' },
  blue: { dot: 'bg-blue-500', soft: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300' },
  violet: { dot: 'bg-violet-500', soft: 'bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300' },
  purple: { dot: 'bg-purple-500', soft: 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300' },
  pink: { dot: 'bg-pink-500', soft: 'bg-pink-50 text-pink-700 dark:bg-pink-950/60 dark:text-pink-300' }
}

export const STATUS_CLASSES: Record<TaskStatus, { dot: string, soft: string, column: string }> = {
  todo: { dot: 'bg-stone-400', soft: 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300', column: 'bg-stone-100/70 dark:bg-stone-800/50 dark:ring-1 dark:ring-inset dark:ring-stone-700/40' },
  doing: { dot: 'bg-blue-500', soft: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300', column: 'bg-blue-50/60 dark:bg-blue-900/25 dark:ring-1 dark:ring-inset dark:ring-blue-800/30' },
  testing: { dot: 'bg-pink-500', soft: 'bg-pink-50 text-pink-700 dark:bg-pink-950/60 dark:text-pink-300', column: 'bg-pink-50/60 dark:bg-pink-900/25 dark:ring-1 dark:ring-inset dark:ring-pink-800/30' },
  review: { dot: 'bg-purple-500', soft: 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300', column: 'bg-purple-50/60 dark:bg-purple-900/25 dark:ring-1 dark:ring-inset dark:ring-purple-800/30' },
  done: { dot: 'bg-green-500', soft: 'bg-green-50 text-green-700 dark:bg-green-950/60 dark:text-green-300', column: 'bg-green-50/60 dark:bg-green-900/25 dark:ring-1 dark:ring-inset dark:ring-green-800/30' }
}
