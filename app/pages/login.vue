<script setup lang="ts">
const { t } = useI18n()
definePageMeta({ layout: 'auth' })
useHead({ title: () => `${t('login.title')} · Chickanban` })

const route = useRoute()
const { fetch: refreshSession, loggedIn } = useUserSession()
const toast = useToast()
const loading = ref(false)

await refreshSession()
const redirect = computed(() => {
  const value = route.query.redirect
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : '/'
})
if (loggedIn.value) await navigateTo(redirect.value)

const { data: providers } = await useFetch<{ github: boolean, google: boolean, mock: boolean }>('/api/auth/providers')
const error = computed(() => String(route.query.error ?? ''))

// The provider round trip leaves the app, so where to come back to rides in a cookie
const redirectCookie = useCookie('login-redirect', { maxAge: 600, sameSite: 'lax', path: '/' })

function oauth(provider: 'github' | 'google') {
  redirectCookie.value = redirect.value === '/' ? null : redirect.value
  if (import.meta.client) window.location.href = `/auth/${provider}`
}

async function mock() {
  loading.value = true
  try {
    await $fetch('/api/auth/mock', { method: 'POST' })
    await refreshSession()
    await navigateTo(redirect.value)
  } catch (e) {
    toast.add({ title: t('login.failed'), description: errorMessage(e), color: 'error' })
  } finally {
    loading.value = false
  }
}

const configured = computed(() => Boolean(providers.value?.github || providers.value?.google))
</script>

<template>
  <div class="flex flex-col items-center gap-6 text-center">
    <img src="/favicon.svg" alt="" class="size-16 rounded-2xl">
    <div>
      <h1 class="text-2xl font-extrabold">Chickanban</h1>
      <p class="mt-1 text-sm text-muted">{{ $t('login.tagline') }}</p>
    </div>

    <UAlert
      v-if="error"
      class="w-full text-start"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      :title="error === 'denied' ? $t('login.denied') : $t('login.failed')"
      :description="error === 'denied' ? $t('login.deniedHint') : $t('login.retry')"
      data-testid="login-error"
    />

    <div class="w-full space-y-2">
      <UButton
        v-if="providers?.github"
        icon="i-simple-icons-github"
        :label="$t('login.github')"
        size="lg"
        block
        color="neutral"
        variant="outline"
        data-testid="login-github"
        @click="oauth('github')"
      />
      <UButton
        v-if="providers?.google"
        icon="i-simple-icons-google"
        :label="$t('login.google')"
        size="lg"
        block
        color="neutral"
        variant="outline"
        data-testid="login-google"
        @click="oauth('google')"
      />
      <template v-if="providers?.mock">
        <USeparator v-if="configured" :label="$t('login.dev')" />
        <UButton :label="$t('login.title')" size="lg" block :loading="loading" data-testid="mock-login" @click="mock" />
        <UBadge :label="$t('login.mock')" color="neutral" variant="subtle" size="sm" />
      </template>
    </div>

    <UAlert
      v-if="providers && !configured && !providers.mock"
      class="w-full text-start"
      color="warning"
      variant="subtle"
      icon="i-lucide-key-round"
      :title="$t('login.setupTitle')"
      :description="$t('login.setupHint')"
    />
  </div>
</template>
