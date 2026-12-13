<script setup lang="ts">
import { ko } from '@nuxt/ui/locale'

useHead({ htmlAttrs: { lang: 'ko' } })

onMounted(() => {
  document.documentElement.dataset.hydrated = 'true'
})
</script>

<template>
  <UApp :locale="ko" :toaster="{ position: 'bottom-right' }">
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>
