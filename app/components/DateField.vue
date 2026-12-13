<script setup lang="ts">
import { CalendarDate, parseDate } from '@internationalized/date'
import { shortDay } from '#shared/dates'

const model = defineModel<string | null>({ default: null })
withDefaults(defineProps<{ placeholder?: string, clearable?: boolean, size?: 'xs' | 'sm' | 'md' }>(), {
  placeholder: '날짜 없음',
  clearable: true,
  size: 'sm'
})

const open = ref(false)
const calendarValue = computed({
  get: () => (model.value ? parseDate(model.value) : undefined) as CalendarDate | undefined,
  set: (value) => {
    model.value = value ? value.toString() : null
    open.value = false
  }
})
</script>

<template>
  <div class="inline-flex items-center gap-0.5">
    <UPopover v-model:open="open">
      <UButton
        color="neutral"
        variant="ghost"
        :size="size"
        icon="i-lucide-calendar"
        :label="model ? shortDay(model) : placeholder"
        :class="model ? '' : 'text-dimmed'"
      />
      <template #content>
        <UCalendar v-model="calendarValue" class="p-2" />
      </template>
    </UPopover>
    <UButton
      v-if="clearable && model"
      icon="i-lucide-x"
      color="neutral"
      variant="ghost"
      size="xs"
      square
      aria-label="지우기"
      @click="model = null"
    />
  </div>
</template>
