<script setup lang="ts">
const props = defineProps<{ due: string | null, done?: boolean }>()
const today = useToday()
const info = computed(() => dueInfo(props.due, today.value, props.done))
</script>

<template>
  <span
    v-if="info"
    class="inline-flex items-center gap-1 text-(length:--text-small) font-bold tabular-nums"
    :class="{
      'text-error': info.tone === 'overdue',
      'text-warning': info.tone === 'soon',
      'text-muted': info.tone === 'normal' || info.tone === 'muted'
    }"
  >
    <UIcon :name="info.tone === 'overdue' ? 'i-lucide-alarm-clock-off' : 'i-lucide-calendar'" class="size-3" />
    {{ info.label }}
  </span>
</template>
