// Literal classes so Tailwind emits the swatches.
export const PRIMARY_COLORS = {
  red: 'bg-red-500', orange: 'bg-orange-500', amber: 'bg-amber-500', yellow: 'bg-yellow-500',
  lime: 'bg-lime-500', green: 'bg-green-500', emerald: 'bg-emerald-500', teal: 'bg-teal-500',
  cyan: 'bg-cyan-500', sky: 'bg-sky-500', blue: 'bg-blue-500', indigo: 'bg-indigo-500',
  violet: 'bg-violet-500', purple: 'bg-purple-500', fuchsia: 'bg-fuchsia-500', pink: 'bg-pink-500', rose: 'bg-rose-500'
} as const

export type PrimaryColor = keyof typeof PRIMARY_COLORS

export const COLOR_MODES = [
  { value: 'light', key: 'theme.light', icon: 'i-lucide-sun' },
  { value: 'dark', key: 'theme.dark', icon: 'i-lucide-moon' },
  { value: 'system', key: 'theme.system', icon: 'i-lucide-monitor' }
] as const

const DEFAULT_PRIMARY: PrimaryColor = 'emerald'

export function isPrimaryColor(value: unknown): value is PrimaryColor {
  return typeof value === 'string' && value in PRIMARY_COLORS
}

/** Color mode + accent color. The accent lives in a cookie so the server renders it (no flash). */
export function useTheme() {
  const appConfig = useAppConfig()
  const colorMode = useColorMode()
  const cookie = useCookie<string>('ui-primary', { maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })

  const primary = computed<PrimaryColor>({
    get: () => isPrimaryColor(appConfig.ui.colors.primary) ? appConfig.ui.colors.primary : DEFAULT_PRIMARY,
    set: (value) => {
      appConfig.ui.colors.primary = value
      cookie.value = value
    }
  })

  const mode = computed({
    get: () => colorMode.preference as typeof COLOR_MODES[number]['value'],
    set: (value) => { colorMode.preference = value }
  })

  return { primary, mode, cookie }
}
