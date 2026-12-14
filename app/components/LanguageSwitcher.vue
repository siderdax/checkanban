<script setup lang="ts">
const { t } = useI18n()
const { preference } = useLanguage()

const items = computed(() => LANGUAGE_OPTIONS.map(item => ({
  label: item.key ? t(item.key) : item.label,
  icon: preference.value === item.value ? 'i-lucide-check' : undefined,
  onSelect: () => { preference.value = item.value }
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
