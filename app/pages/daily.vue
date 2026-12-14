<script setup lang="ts">
import { addDays, isDayKey, reportHours } from '#shared/dates'
import type { DailyReport } from '#shared/types'

const { t } = useI18n()

useHead({ title: () => `${t('nav.daily')} · Chickanban` })

const route = useRoute()
const router = useRouter()
const today = useReportDay()
const toast = useToast()

const date = computed({
  get: () => isDayKey(route.query.date) ? String(route.query.date) : today.value,
  set: (value: string) => { router.replace({ query: value === today.value ? {} : { date: value } }) }
})

const { data: report, status } = useFetch<DailyReport>('/api/reports/daily', {
  key: 'daily',
  query: { date },
  watch: [date]
})

async function copy() {
  if (!report.value) return
  await navigator.clipboard.writeText(reportMarkdown(dayLong(report.value.date), report.value.groups))
  toast.add({ title: t('daily.markdownCopied'), icon: 'i-lucide-clipboard-check', color: 'neutral' })
}

defineShortcuts({
  arrowleft: () => { date.value = addDays(date.value, -1) },
  arrowright: () => { date.value = addDays(date.value, 1) },
  t: () => { date.value = today.value }
})
</script>

<template>
  <UDashboardPanel id="daily">
    <template #header>
      <UDashboardNavbar :title="$t('nav.daily')">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
        <template #right>
          <UTooltip :text="$t('daily.copyMarkdown')">
            <UButton icon="i-lucide-clipboard-copy" color="neutral" variant="ghost" square :aria-label="$t('daily.copyMarkdown')" @click="copy" />
          </UTooltip>
        </template>
      </UDashboardNavbar>
      <UDashboardToolbar>
        <template #left>
          <UButton icon="i-lucide-chevron-left" color="neutral" variant="ghost" size="sm" square :aria-label="$t('daily.prevDay')" @click="date = addDays(date, -1)" />
          <DayPicker v-model="date" :label="dayLong(date)" :hint="reportHours(date)" />
          <UButton icon="i-lucide-chevron-right" color="neutral" variant="ghost" size="sm" square :aria-label="$t('daily.nextDay')" @click="date = addDays(date, 1)" />
          <UButton v-if="date !== today" :label="$t('common.today')" color="neutral" variant="subtle" size="xs" @click="date = today" />
        </template>
        <template #right>
          <ReportStats v-if="report" :stats="report.stats" class="hidden sm:flex" />
        </template>
      </UDashboardToolbar>
    </template>

    <template #body>
      <div class="mx-auto w-full max-w-3xl space-y-6">
        <QuickWorklog :date="date" />

        <div v-if="status === 'pending' && !report" class="space-y-2">
          <USkeleton v-for="i in 3" :key="i" class="h-12 w-full" />
        </div>

        <UEmpty v-else-if="report && !report.groups.length" icon="i-lucide-calendar-x" :title="$t('common.noRecords')" variant="naked" />

        <section v-for="group in report?.groups ?? []" :key="group.project?.id ?? 'none'" data-testid="report-group">
          <h3 class="mb-1 flex items-center gap-2">
            <ProjectBadge v-if="group.project" :project="group.project" />
            <span v-else class="text-xs font-bold text-muted">{{ $t('common.noProject') }}</span>
          </h3>
          <ul class="divide-y divide-default">
            <ReportTaskItem v-for="item in group.tasks" :key="item.task.id" :item="item" />
          </ul>
        </section>
      </div>
    </template>
  </UDashboardPanel>
</template>
