// "Auto" follows the browser on every visit, so a browser whose language changes is followed too
export default defineNuxtPlugin({
  name: 'language-preference',
  dependsOn: ['i18n:plugin'],
  async setup() {
    const stored = useCookie<string | null>('chickanban_lang_pref')
    if (stored.value !== 'auto') return
    const { locale, setLocale } = useNuxtApp().$i18n
    const wanted = pickLocale(browserLanguages())
    if (locale.value !== wanted) await setLocale(wanted)
  }
})
