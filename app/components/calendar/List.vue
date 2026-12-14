<script setup lang="ts">
const { calendars, hiddenCalendars, toggleCalendar, showDone } = useCalendarEvents()
</script>

<template>
  <div class="flex flex-col gap-0.5">
    <p class="px-2.5 py-1.5 text-xs font-bold text-muted">{{ $t('calendar.calendars') }}</p>
    <button
      v-for="calendar in calendars"
      :key="calendar.id"
      type="button"
      role="checkbox"
      :aria-checked="!hiddenCalendars.includes(calendar.id)"
      class="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-start text-sm transition-colors hover:bg-(--control-bg)"
      :data-testid="`calendar-toggle-${calendar.id}`"
      @click="toggleCalendar(calendar.id)"
    >
      <span
        class="flex size-4 shrink-0 items-center justify-center rounded-xs transition-colors"
        :class="hiddenCalendars.includes(calendar.id) ? 'ring ring-inset ring-accented' : calendarDotClasses[calendar.color]"
      >
        <UIcon v-if="!hiddenCalendars.includes(calendar.id)" name="i-lucide-check" class="size-3 text-black/60" />
      </span>
      <span class="truncate" :class="hiddenCalendars.includes(calendar.id) && 'text-muted'">{{ calendarName(calendar) }}</span>
    </button>
    <USwitch v-model="showDone" :label="$t('calendar.showDone')" size="sm" class="mt-2 px-2.5" />
  </div>
</template>
