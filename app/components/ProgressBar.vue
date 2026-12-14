<script setup lang="ts">
const props = defineProps<{ value: number | null, done?: boolean }>()
const width = computed(() => `${Math.max(0, Math.min(100, props.value ?? 0))}%`)
</script>

<template>
  <div v-if="value != null" class="flex items-center gap-1.5">
    <div class="h-1 flex-1 overflow-hidden rounded-full bg-accented">
      <div class="h-full rounded-full" :class="done || value >= 100 ? 'bg-green-500' : 'bg-primary'" :style="{ width }" />
    </div>
    <span class="w-8 text-right font-mono text-(length:--text-tiny) text-muted tabular-nums">{{ value }}%</span>
  </div>
</template>
