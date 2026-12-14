<script setup lang="ts">
import { parseDate } from '@internationalized/date'
import type { TabsItem } from '@nuxt/ui'

const { t } = useI18n()

definePageMeta({
  // Date changes update the mounted view in place, the default key would
  // remount the page (and reset the month view scroll) on every URL sync
  key: route => route.params.view as string,
  validate(route) {
    if (!['day', 'week', 'month', 'year'].includes(route.params.view as string)) {
      return false
    }

    try {
      parseDate(route.params.date as string)
      return true
    } catch {
      return false
    }
  },
  // The month view scrolls continuously and syncs the URL as it goes,
  // sliding view transitions would fight the scroll
  middleware: [(to, from) => {
    if (to.params.view === 'month' && from?.params.view === 'month') {
      to.meta.viewTransition = false
    }
  }]
})

useHead({ title: () => `${t('nav.calendar')} · Chickanban` })

const { view, date, title, monthLabelsVisible, prevDate, nextDate, pathFor, setDirection } = useCalendar()
// Mini calendar and calendar list on small screens (the column beside the grid on `lg`)
const calendarsOpen = ref(false)
const route = useRoute()
watch(() => route.fullPath, () => { calendarsOpen.value = false })
const { online, queue } = useCalendarEvents()

const views = computed(() => [
  { label: t('calendar.day'), value: 'day' },
  { label: t('calendar.week'), value: 'week' },
  { label: t('calendar.month'), value: 'month' },
  { label: t('calendar.year'), value: 'year' }
] satisfies TabsItem[])

// The room the title has, handed to the month labels that dock on it so they
// cut off where it does rather than running under the switcher
const heading = useTemplateRef('heading')
const { width: headingWidth } = useElementSize(heading)

function onViewChange(value: string | number) {
  navigateTo(pathFor(date.value, value as CalendarView))
}
</script>

<template>
  <UDashboardPanel id="calendar" :ui="{ body: 'p-0 sm:p-0 gap-0 sm:gap-0 overflow-hidden flex-row' }">
    <template #body>
  <!-- The calendar's own column: new event, mini calendar, calendars (projects) -->
  <aside class="hidden w-64 shrink-0 flex-col gap-3 overflow-y-auto border-e border-default p-2 lg:flex">
    <div class="flex items-center justify-between ps-2.5 pt-1">
      <span class="text-sm font-bold text-highlighted">{{ $t('calendar.events') }}</span>
      <NewEventMenu />
    </div>
    <CalendarMini />
    <USeparator />
    <CalendarList />
  </aside>

  <USlideover v-model:open="calendarsOpen" side="left" :title="$t('calendar.calendars')" :ui="{ content: 'max-w-xs', body: 'flex flex-col gap-3 p-2' }">
    <template #body>
      <CalendarMini />
      <USeparator />
      <CalendarList />
    </template>
  </USlideover>

  <div
    class="relative isolate flex-1 flex flex-col overflow-hidden"
    :style="headingWidth ? { '--heading-width': `${headingWidth}px` } : undefined"
  >
    <!-- Floating over the views so their content scrolls behind the blur, its
      own view transition name keeps it above the sliding grid snapshot (which
      is lifted into the transition overlay, out of reach of the blur) -->
    <header class="absolute top-0 pt-2 inset-x-0 z-10 flex items-center gap-2 sm:gap-4 h-[calc(var(--ui-header-height)+0.5rem)] px-4 border-b border-default glass-material [view-transition-name:header]">
      <!-- The tint rides its own layer so it can run solid at the top and
        dissolve towards the grid instead of ending on a line. Solid up there
        because rows scrolled past the viewport stop being sampled by the
        filter, and anything less than opaque shows their remains clipping
        mid-band. The blur itself stays uniform: masking it away anywhere
        just uncovers sharp content -->
      <div class="pointer-events-none absolute inset-0 -z-10 bg-(--glass-bg) bg-linear-to-b from-default from-40% to-transparent" />

      <!-- Its own gap rather than the header's, so the title starts at the
        same spot at every width the menu button shows at and the month view
        has a single offset to dock its labels on -->
      <div class="flex items-center gap-2 min-w-0 flex-1">
        <!-- Below `lg` the sidebar is a slideover, this is what opens it. It
          grows a size on a touch screen, and the month labels dock past it at
          that width too -->
        <UDashboardSidebarToggle
          icon="i-lucide-menu"
          color="neutral"
          variant="soft"
          size="sm"
          class="lg:hidden shrink-0"
        />

        <!-- The month view slides its own copy of this title over the top
          while it scrolls, docking it right here, so this one steps aside for
          as long as they are up. Both sit at the same spot, and it steps aside
          without fading: two copies of the same text at half opacity each come
          out lighter than one at full, so a crossfade dips in the middle. It
          holds instead until the arriving label is all the way in, and is back
          before the leaving one starts out, always opaque under a partly
          transparent copy of itself -->
        <h1
          ref="heading"
          class="flex items-baseline gap-1.5 max-lg:ps-2 text-xl sm:text-2xl tracking-tight min-w-0 flex-1 transition-opacity duration-0"
          :class="view === 'month' && monthLabelsVisible ? 'opacity-0 delay-150' : 'opacity-100'"
        >
          <span class="font-normal text-muted hidden sm:inline" :class="{ 'order-2': $i18n.locale === 'en' }">{{ title.year }}</span>
          <span class="font-bold text-highlighted truncate">{{ title.months }}</span>
        </h1>
      </div>

      <!-- Down to the initial below `sm`, where the header cannot spare the
        width for the labels, each in a 24px circle with the track hugging
        them. On a touch screen the track pads out to stand as tall as the
        buttons beside it -->
      <UTabs
        :items="views"
        :content="false"
        :model-value="view"
        color="neutral"
        size="sm"
        class="mx-auto sm:w-52 sm:pointer-coarse:w-56 lg:w-60"
        :ui="{
          list: 'max-sm:pointer-coarse:p-1.5',
          indicator: 'max-sm:pointer-coarse:inset-y-1.5',
          trigger: 'p-1 lg:p-1.5 max-sm:size-6 max-sm:p-0 max-sm:grow-0 max-sm:justify-center'
        }"
        @update:model-value="onViewChange"
      >
        <template #default="{ item }">
          <span class="sm:hidden">{{ item.label.charAt(0) }}</span>
          <span class="hidden sm:inline">{{ item.label }}</span>
        </template>
      </UTabs>

      <!-- Only the title grows below `md`, so the switcher and the controls
        stay together on the end rather than drifting apart -->
      <div class="flex items-center gap-2 md:flex-1 justify-end">
        <UButton
          icon="i-lucide-layers"
          color="neutral"
          variant="soft"
          size="sm"
          :aria-label="$t('calendar.calendars')"
          class="lg:hidden"
          @click="calendarsOpen = true"
        />
        <UTooltip
          v-if="!online"
          :text="$t('calendar.offlineHint')"
        >
          <UBadge
            icon="i-lucide-cloud-off"
            color="warning"
            variant="soft"
            :label="queue.length ? $t('calendar.offlineCount', { n: queue.length }) : $t('calendar.offline')"
          />
        </UTooltip>

        <UTheme :props="{ button: { color: 'neutral', variant: 'subtle', size: 'sm' } }">
          <div class="flex items-center gap-1">
            <UTooltip
              :text="$t('calendar.prev')"
              :kbds="['arrowleft']"
            >
              <UButton
                icon="i-lucide-chevron-left"
                :aria-label="$t('calendar.prev')"
                prefetch-on="interaction"
                :to="pathFor(prevDate)"
                @click="setDirection('left')"
              />
            </UTooltip>
            <UTooltip
              :text="$t('calendar.today')"
              :kbds="['t']"
            >
              <UButton
                :label="$t('calendar.today')"
                class="hidden sm:inline-flex"
                :to="pathFor(todayDate())"
              />
            </UTooltip>
            <UTooltip
              :text="$t('calendar.next')"
              :kbds="['arrowright']"
            >
              <UButton
                icon="i-lucide-chevron-right"
                :aria-label="$t('calendar.next')"
                prefetch-on="interaction"
                :to="pathFor(nextDate)"
                @click="setDirection('right')"
              />
            </UTooltip>
          </div>
        </UTheme>
      </div>
    </header>

    <!-- The view transition name lives on each view's scroller: naming this
      wrapper would create a stacking context and keep the month labels from
      painting above the translucent header -->
    <div class="flex-1 flex flex-col min-h-0">
      <CalendarMonthView v-if="view === 'month'" />
      <CalendarYearView v-else-if="view === 'year'" />
      <CalendarWeekView v-else />
    </div>

    <!-- The phone toolbar, down where the thumb is, the way iOS keeps Today
      and its actions. Today stands in for the header one that has no room
      below `sm`, and `+` for the sidebar one that is a menu away below `lg`.
      These float over the grid itself, so they carry the blur the header
      buttons borrow from the header -->
    <div class="lg:hidden absolute inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-20 flex items-center justify-between pointer-events-none *:pointer-events-auto">
      <UButton
        :label="$t('calendar.today')"
        color="neutral"
        variant="soft"
        size="sm"
        class="sm:hidden glass-material"
        :to="pathFor(todayDate())"
      />

      <div class="ms-auto">
        <NewEventMenu floating />
      </div>
    </div>
  </div>
    </template>
  </UDashboardPanel>
</template>
