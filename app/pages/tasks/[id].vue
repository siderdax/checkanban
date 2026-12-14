<script setup lang="ts">
const { t } = useI18n()
const route = useRoute()
const id = computed(() => String(route.params.id))
const detail = ref<{ copyLink: () => void, askDelete: () => void } | null>(null)

useHead({ title: () => `${t('task.title')} · Chickanban` })
</script>

<template>
  <UDashboardPanel :id="`task-${id}`" :ui="{ body: 'content-scale' }">
    <template #header>
      <UDashboardNavbar>
        <template #leading>
          <UDashboardSidebarCollapse />
          <UButton icon="i-lucide-arrow-left" color="neutral" variant="ghost" square :aria-label="$t('common.back')" @click="$router.back()" />
        </template>
        <template #right>
          <UButton icon="i-lucide-link" color="neutral" variant="ghost" square :aria-label="$t('task.copyLink')" @click="detail?.copyLink()" />
          <UButton icon="i-lucide-trash-2" color="neutral" variant="ghost" square :aria-label="$t('common.delete')" @click="detail?.askDelete()" />
        </template>
      </UDashboardNavbar>
    </template>
    <template #body>
      <TaskDetail :key="id" ref="detail" :task-id="id" @deleted="navigateTo('/')" />
    </template>
  </UDashboardPanel>
</template>
