<script setup lang="ts">
import { CalendarDate, parseDate } from '@internationalized/date'

const model = defineModel<string>({ required: true })
defineProps<{ label: string }>()

const open = ref(false)
const value = computed({
  get: () => parseDate(model.value) as CalendarDate,
  set: (v) => {
    if (v) model.value = v.toString()
    open.value = false
  }
})
</script>

<template>
  <UPopover v-model:open="open">
    <UButton color="neutral" variant="ghost" size="sm" :label="label" trailing-icon="i-lucide-chevron-down" class="font-bold tabular-nums" />
    <template #content>
      <UCalendar v-model="value" class="p-2" />
    </template>
  </UPopover>
</template>
