<script setup lang="ts">
import type { Project } from '#shared/types'

defineProps<{ project: Project | null, size?: 'xs' | 'sm' }>()
</script>

<template>
  <span
    v-if="project"
    class="inline-flex min-w-0 shrink-0 items-center gap-1 truncate rounded font-bold"
    :class="[COLOR_CLASSES[project.color].soft, size === 'xs' ? 'px-1.5 py-px text-(length:--text-small)' : 'px-2 py-0.5 text-xs']"
  >
    {{ project.name }}
  </span>
</template>
