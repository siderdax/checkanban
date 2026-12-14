<script setup lang="ts">
const { locale, locales, setLocale } = useI18n()

const items = computed(() => locales.value.map(item => ({
  label: item.name,
  icon: locale.value === item.code ? 'i-lucide-check' : undefined,
  onSelect: () => setLocale(item.code)
})))
</script>

<template>
  <UDropdownMenu :items="items" :ui="{ content: 'w-40' }">
    <UButton
      icon="i-lucide-globe"
      color="neutral"
      variant="ghost"
      square
      :aria-label="$t('common.language')"
      data-testid="language-switcher"
    />
  </UDropdownMenu>
</template>
