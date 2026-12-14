<script setup lang="ts">
import { STATUS_META, TASK_STATUSES, type TaskStatus } from '#shared/types'

const model = defineModel<TaskStatus>({ required: true })
</script>

<template>
  <div class="flex flex-wrap gap-1" role="radiogroup" :aria-label="$t('task.status')">
    <button
      v-for="s in TASK_STATUSES"
      :key="s"
      type="button"
      role="radio"
      :aria-checked="model === s"
      class="rounded-full transition"
      :class="model === s ? 'ring-2 ring-offset-1 ring-offset-default ring-(--ui-border-inverted)/40' : 'opacity-45 hover:opacity-90'"
      :data-testid="`status-${s}`"
      @click="model = s"
    >
      <StatusBadge :status="s" />
      <span class="sr-only">{{ statusLabel(s) }}</span>
    </button>
  </div>
</template>
