// Translation outside a component's `setup`: a util, a composable's callback,
// a table column. It reads the live locale, so anything computed from it
// follows a language switch.
export function tr(key: string, params: Record<string, unknown> = {}): string {
  return useNuxtApp().$i18n.t(key, params)
}

export type AppLocale = 'ko' | 'en'

export function currentLocale(): AppLocale {
  return useNuxtApp().$i18n.locale.value === 'en' ? 'en' : 'ko'
}

/** BCP 47 tag for `Intl` */
export function intlLocale(): string {
  return currentLocale() === 'en' ? 'en-US' : 'ko-KR'
}
