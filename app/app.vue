<script setup lang="ts">
import { en, ko } from '@nuxt/ui/locale'

const { locale } = useI18n()
const uiLocale = computed(() => locale.value === 'ko' ? ko : en)

useHead({ htmlAttrs: { lang: () => locale.value } })

onMounted(() => {
  document.documentElement.dataset.hydrated = 'true'
})
</script>

<template>
  <UApp :locale="uiLocale" :toaster="{ position: 'bottom-right', ui: { viewport: 'bottom-22' } }">
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>
