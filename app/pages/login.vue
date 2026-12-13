<script setup lang="ts">
definePageMeta({ layout: 'auth' })
useHead({ title: '로그인 · Checkanban' })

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
    toast.add({ title: '로그인 실패', description: errorMessage(error), color: 'error' })
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="flex flex-col items-center gap-6 text-center">
    <img src="/favicon.svg" alt="" class="size-14 rounded-xl">
    <h1 class="text-2xl font-extrabold">Checkanban</h1>
    <UButton label="로그인" size="lg" block :loading="loading" data-testid="mock-login" @click="login" />
    <UBadge label="목업 계정" color="neutral" variant="subtle" size="sm" />
  </div>
</template>
