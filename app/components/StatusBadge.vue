<script setup lang="ts">
import { STATUS_META, type TaskStatus } from '#shared/types'

defineProps<{ status: TaskStatus, size?: 'xs' | 'sm' }>()
</script>

<template>
  <span
    class="inline-flex shrink-0 items-center gap-1.5 rounded-full font-bold"
    :class="[STATUS_CLASSES[status].soft, size === 'xs' ? 'px-1.5 py-px text-(length:--text-small)' : 'px-2 py-0.5 text-xs']"
  >
    <span class="size-1.5 rounded-full" :class="STATUS_CLASSES[status].dot" />
    {{ STATUS_META[status].label }}
  </span>
</template>
