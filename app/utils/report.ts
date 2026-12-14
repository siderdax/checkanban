import { isWeekend } from '#shared/dates'
import { STATUS_META, type Activity, type ReportProjectGroup, type ReportTask, type TaskStatus } from '#shared/types'

const label = (status: string | null) => status && status in STATUS_META ? statusLabel(status as TaskStatus) : ''

/** e.g. "개발 중 → 테스트 중 → 완료" from the status activities in range. */
export function statusPath(activities: Activity[]): string {
  const steps: string[] = []
  for (const a of activities) {
    if (a.kind !== 'status') continue
    if (!steps.length && a.fromValue) steps.push(label(a.fromValue))
    steps.push(label(a.toValue))
  }
  return steps.filter((step, i) => step && step !== steps[i - 1]).join(' → ')
}

export function activityTags(item: ReportTask): string[] {
  const tags: string[] = []
  if (item.activities.some(a => a.kind === 'created')) tags.push(tr('report.new'))
  const path = statusPath(item.activities)
  // A single step equal to the current status is already shown by the badge.
  if (path && (path.includes('→') || path !== statusLabel(item.task.status))) tags.push(path)
  const progress = [...item.activities].reverse().find(a => a.kind === 'progress')
  if (progress?.toValue && !path.endsWith(statusLabel('done'))) tags.push(`${progress.toValue}%`)
  if (item.activities.some(a => a.kind === 'body' || a.kind === 'summary') && !item.worklogs.length && !path) tags.push(tr('report.docEdited'))
  return tags
}

export function completedIn(item: ReportTask) {
  return item.activities.some(a => a.kind === 'status' && a.toValue === 'done')
}

/** Days to show for a report week: Fri + Mon–Thu always, weekend only when it has entries. */
export function visibleWeekDays(days: string[], groups: ReportProjectGroup[]): string[] {
  const active = new Set<string>()
  for (const g of groups) {
    for (const t of g.tasks) {
      for (const w of t.worklogs) active.add(w.date)
      for (const a of t.activities) active.add(a.day)
    }
  }
  return days.filter(day => !isWeekend(day) || active.has(day))
}

function taskLine(item: ReportTask) {
  const t = item.task
  const progress = t.progress != null && t.status !== 'done' ? ` ${t.progress}%` : ''
  return `- ${t.title || tr('common.untitledParen')} — ${statusLabel(t.status)}${progress}`
}

export function reportMarkdown(title: string, groups: ReportProjectGroup[], options: { withDay?: boolean } = {}): string {
  const lines = [`## ${title}`, '']
  if (!groups.length) lines.push(`- ${tr('common.noRecords')}`)
  for (const group of groups) {
    lines.push(`### ${group.project?.name ?? tr('common.noProject')}`)
    for (const item of group.tasks) {
      lines.push(taskLine(item))
      for (const log of item.worklogs) {
        const prefix = options.withDay ? `${dayShort(log.date)}: ` : ''
        log.content.split('\n').filter(Boolean).forEach((line, i) => {
          lines.push(`  - ${i === 0 ? prefix : ''}${line}`)
        })
      }
      const path = statusPath(item.activities)
      if (path) lines.push(`  - ${tr('report.statusLine', { path })}`)
      if (completedIn(item) && item.task.summary) lines.push(`  - ${tr('report.summaryLine', { summary: item.task.summary })}`)
    }
    lines.push('')
  }
  return lines.join('\n').trim() + '\n'
}
