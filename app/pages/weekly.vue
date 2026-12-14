<script setup lang="ts">
import { addDays, isDayKey, reportHours, reportWeek } from '#shared/dates'
import type { WeeklyReport } from '#shared/types'

const { t } = useI18n()

useHead({ title: () => `${t('nav.weekly')} · Chickanban` })

const route = useRoute()
const router = useRouter()
const today = useToday()
const workDay = useReportDay()
const toast = useToast()

const anchor = computed({
  get: () => isDayKey(route.query.date) ? String(route.query.date) : today.value,
  set: (value: string) => { router.replace({ query: reportWeek(value).start === reportWeek(today.value).start ? {} : { date: value } }) }
})
const view = useLocalStorage<'project' | 'day'>('weekly-view', 'project')
const isCurrent = computed(() => reportWeek(anchor.value).start === reportWeek(today.value).start)

const { data: report, status } = useFetch<WeeklyReport>('/api/reports/weekly', {
  key: 'weekly',
  query: { date: anchor },
  watch: [anchor]
})

const rangeLabel = computed(() => {
  const { start, end } = reportWeek(anchor.value)
  return `${dayShort(start)} – ${dayShort(end)}`
})

const rangeHours = computed(() => {
  const { start, end } = reportWeek(anchor.value)
  return reportHours(start, end)
})

const days = computed(() => report.value ? visibleWeekDays(report.value.days, report.value.groups) : [])

function dayGroups(day: string) {
  return (report.value?.groups ?? [])
    .map(group => ({
      ...group,
      tasks: group.tasks.filter(t => t.worklogs.some(w => w.date === day) || t.activities.some(a => a.day === day))
    }))
    .filter(group => group.tasks.length)
}

async function copy() {
  if (!report.value) return
  await navigator.clipboard.writeText(reportMarkdown(t('weekly.heading', { range: rangeLabel.value }), report.value.groups, { withDay: true }))
  toast.add({ title: t('weekly.markdownCopied'), icon: 'i-lucide-clipboard-check', color: 'neutral' })
}

const tabs = computed(() => [
  { label: t('weekly.byProject'), value: 'project', icon: 'i-lucide-folder-kanban' },
  { label: t('weekly.byDay'), value: 'day', icon: 'i-lucide-calendar-days' }
])

defineShortcuts({
  arrowleft: () => { anchor.value = addDays(anchor.value, -7) },
  arrowright: () => { anchor.value = addDays(anchor.value, 7) },
  t: () => { anchor.value = today.value }
})
</script>

<template>
  <UDashboardPanel id="weekly">
    <template #header>
      <UDashboardNavbar :title="$t('nav.weekly')">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
        <template #right>
          <UTabs v-model="view" :items="tabs" :content="false" size="xs" />
          <UTooltip :text="$t('weekly.copyMarkdown')">
            <UButton icon="i-lucide-clipboard-copy" color="neutral" variant="ghost" square :aria-label="$t('weekly.copyMarkdown')" @click="copy" />
          </UTooltip>
        </template>
      </UDashboardNavbar>
      <UDashboardToolbar>
        <template #left>
          <UButton icon="i-lucide-chevron-left" color="neutral" variant="ghost" size="sm" square :aria-label="$t('weekly.prevWeek')" @click="anchor = addDays(anchor, -7)" />
          <DayPicker v-model="anchor" :label="rangeLabel" :hint="rangeHours" />
          <UButton icon="i-lucide-chevron-right" color="neutral" variant="ghost" size="sm" square :aria-label="$t('weekly.nextWeek')" @click="anchor = addDays(anchor, 7)" />
          <UButton v-if="!isCurrent" :label="$t('weekly.thisWeek')" color="neutral" variant="subtle" size="xs" @click="anchor = today" />
        </template>
        <template #right>
          <ReportStats v-if="report" :stats="report.stats" class="hidden sm:flex" />
        </template>
      </UDashboardToolbar>
    </template>

    <template #body>
      <div v-if="status === 'pending' && !report" class="mx-auto w-full max-w-3xl space-y-2">
        <USkeleton v-for="i in 4" :key="i" class="h-12 w-full" />
      </div>

      <UEmpty v-else-if="report && !report.groups.length" icon="i-lucide-calendar-x" :title="$t('common.noRecords')" variant="naked" />

      <div v-else-if="view === 'project'" class="mx-auto w-full max-w-3xl space-y-6" data-testid="weekly-project">
        <section v-for="group in report?.groups ?? []" :key="group.project?.id ?? 'none'">
          <h3 class="mb-1 flex items-center gap-2">
            <ProjectBadge v-if="group.project" :project="group.project" />
            <span v-else class="text-xs font-bold text-muted">{{ $t('common.noProject') }}</span>
            <span class="text-xs text-dimmed">{{ group.tasks.length }}</span>
          </h3>
          <ul class="divide-y divide-default">
            <ReportTaskItem v-for="item in group.tasks" :key="item.task.id" :item="item" show-day />
          </ul>
        </section>
      </div>

      <div v-else class="overflow-x-auto" data-testid="weekly-day">
        <div class="grid min-w-max gap-3" :style="{ gridTemplateColumns: `repeat(${days.length}, minmax(16rem, 1fr))` }">
          <section v-for="day in days" :key="day" class="rounded-lg bg-elevated/40 p-3">
            <NuxtLink
              :to="`/daily?date=${day}`"
              class="mb-2 block text-sm font-extrabold hover:text-primary"
              :class="day === workDay ? 'text-primary' : ''"
            >
              {{ dayShort(day) }}
            </NuxtLink>
            <p v-if="!dayGroups(day).length" class="text-xs text-dimmed">—</p>
            <div v-for="group in dayGroups(day)" :key="group.project?.id ?? 'none'" class="mb-3">
              <ProjectBadge v-if="group.project" :project="group.project" size="xs" />
              <span v-else class="text-(length:--text-small) font-bold text-muted">{{ $t('common.noProject') }}</span>
              <ul class="divide-y divide-default">
                <ReportTaskItem v-for="item in group.tasks" :key="item.task.id" :item="item" :day="day" />
              </ul>
            </div>
          </section>
        </div>
      </div>
    </template>
  </UDashboardPanel>
</template>
