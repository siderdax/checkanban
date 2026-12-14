export default defineNuxtConfig({
  compatibilityDate: '2026-12-13',
  devtools: { enabled: false },
  modules: ['@nuxt/ui', '@vueuse/nuxt', 'nuxt-auth-utils', '@nuxtjs/i18n'],
  i18n: {
    locales: [
      { code: 'ko', name: '한국어', language: 'ko-KR', file: 'ko.json' },
      { code: 'en', name: 'English', language: 'en-US', file: 'en.json' }
    ],
    defaultLocale: 'ko',
    strategy: 'no_prefix',
    langDir: 'locales',
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: 'chickanban_locale',
      redirectOn: 'root',
      alwaysRedirect: false,
      fallbackLocale: 'ko'
    }
  },
  css: ['~/assets/css/main.css'],
  // Calendar prev/next slides (see main.css ::view-transition rules)
  experimental: { viewTransition: true },
  colorMode: {
    preference: 'system',
    fallback: 'light'
  },
  runtimeConfig: {
    session: {
      maxAge: 60 * 60 * 24 * 30
    },
    databasePath: process.env.DATABASE_PATH || './data/checkanban.db',
    agentUrl: process.env.AGENT_URL || 'http://127.0.0.1:2125',
    // The one-click mock login: on in development, off in production unless AUTH_MOCK=1
    authMock: process.env.AUTH_MOCK ? process.env.AUTH_MOCK !== '0' : process.env.NODE_ENV !== 'production',
    // Who may sign in beyond the first person: comma-separated emails, or AUTH_OPEN=1 for anyone
    authAllowedEmails: process.env.AUTH_ALLOWED_EMAILS || '',
    authOpen: process.env.AUTH_OPEN === '1',
    // Filled from NUXT_OAUTH_{GITHUB,GOOGLE}_CLIENT_{ID,SECRET}
    oauth: {
      github: { clientId: '', clientSecret: '' },
      google: { clientId: '', clientSecret: '' }
    },
    public: {
      appName: 'Chickanban',
      timezone: process.env.APP_TIMEZONE || 'Asia/Seoul'
    }
  },
  app: {
    head: {
      title: 'Chickanban',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' }
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }
      ]
    }
  }
})
