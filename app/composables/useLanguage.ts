export type LanguagePreference = 'auto' | 'ko' | 'en'

export const LANGUAGE_OPTIONS: { value: LanguagePreference, label?: string, key?: string }[] = [
  { value: 'auto', key: 'common.languageAuto' },
  { value: 'en', label: 'English' },
  { value: 'ko', label: '한국어' }
]

/** The first supported language in a browser's preference list, else Korean */
export function pickLocale(languages: readonly string[]): 'ko' | 'en' {
  for (const language of languages) {
    const base = language.toLowerCase().split('-')[0]
    if (base === 'ko' || base === 'en') return base
  }
  return 'ko'
}

/** The browser's languages, on the server from the request header */
export function browserLanguages(): string[] {
  if (import.meta.client) return [...navigator.languages]
  const header = useRequestHeaders(['accept-language'])['accept-language'] ?? ''
  return header.split(',').map(part => part.split(';')[0]!.trim()).filter(Boolean)
}

/**
 * Auto / English / 한국어. "auto" is kept as its own cookie because the i18n cookie
 * only remembers the language that was picked last, which would pin an automatic one.
 */
export function useLanguage() {
  const { locale, setLocale } = useI18n()
  const stored = useCookie<LanguagePreference | null>('chickanban_lang_pref', { maxAge: 60 * 60 * 24 * 365, sameSite: 'lax', path: '/', default: () => null })

  // No preference yet: whoever already picked a language keeps it, everyone else follows the browser
  const preference = computed<LanguagePreference>({
    get: () => stored.value ?? 'auto',
    set: (value) => {
      stored.value = value
      void setLocale(value === 'auto' ? pickLocale(browserLanguages()) : value)
    }
  })
  return { preference, locale }
}
