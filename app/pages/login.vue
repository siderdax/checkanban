<script setup lang="ts">
const { t } = useI18n()
definePageMeta({ layout: 'auth' })
useHead({ title: () => `${t('login.title')} · Chickanban` })

const route = useRoute()
const { fetch: refreshSession } = useUserSession()
const toast = useToast()
const loading = ref(false)

async function login() {
  loading.value = true
  try {
    await $fetch('/api/auth/mock', { method: 'POST' })
    await refreshSession()
    const redirect = typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/') ? route.query.redirect : '/'
    await navigateTo(redirect)
  } catch (error) {
    toast.add({ title: t('login.failed'), description: errorMessage(error), color: 'error' })
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="flex flex-col items-center gap-6 text-center">
    <img src="/favicon.svg" alt="" class="size-14 rounded-xl">
    <h1 class="text-2xl font-extrabold">Chickanban</h1>
    <UButton :label="$t('login.title')" size="lg" block :loading="loading" data-testid="mock-login" @click="login" />
    <UBadge :label="$t('login.mock')" color="neutral" variant="subtle" size="sm" />
  </div>
</template>
