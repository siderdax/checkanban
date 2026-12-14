<script setup lang="ts">
defineProps<{ stats: { worked: number, completed: number, created: number, worklogs: number } }>()
</script>

<template>
  <div class="flex flex-wrap gap-2 text-xs">
    <span class="rounded-md bg-elevated px-2 py-1"><b class="tabular-nums">{{ stats.worked }}</b> <span class="text-muted">{{ $t('report.worked') }}</span></span>
    <span class="rounded-md bg-elevated px-2 py-1"><b class="tabular-nums text-green-600 dark:text-green-400">{{ stats.completed }}</b> <span class="text-muted">{{ $t('report.completed') }}</span></span>
    <span class="rounded-md bg-elevated px-2 py-1"><b class="tabular-nums">{{ stats.created }}</b> <span class="text-muted">{{ $t('report.created') }}</span></span>
    <span class="rounded-md bg-elevated px-2 py-1"><b class="tabular-nums">{{ stats.worklogs }}</b> <span class="text-muted">{{ $t('report.logs') }}</span></span>
  </div>
</template>
