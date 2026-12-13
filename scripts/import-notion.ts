/**
 * Import the Notion "칸반 보드" export into Checkanban.
 *
 *   pnpm import:notion [exportDir]      (default: data/notion-export)
 *
 * exportDir/tasks.json — rows: { notionUrl, title, status, project, progress, summary, dueStart, dueEnd, createdAt, updatedAt }
 * exportDir/bodies/<pageId>.md — Notion-flavored markdown page bodies
 *
 * Idempotent: rows are matched by Notion URL. Imports into the mock account (the one the login button uses).
 */
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { openDatabase } from '../server/utils/db-node'
import { createRepository } from '../server/utils/repository'
import type { ProjectColor, TaskStatus } from '../shared/types'

const STATUS: Record<string, TaskStatus> = {
  '시작 전': 'todo',
  '개발 중': 'doing',
  '테스트 중': 'testing',
  '리뷰 중': 'review',
  '완료': 'done'
}

// Notion select colors and board lane order/hidden groups at the time of migration.
const PROJECTS: { name: string, color: ProjectColor, hidden?: boolean }[] = [
  { name: 'IWM-1000D', color: 'stone' },
  { name: 'IWM-1000Demo', color: 'purple' },
  { name: 'IWM-1000', color: 'neutral' },
  { name: 'COSMOS-100', color: 'red' },
  { name: 'COSMOS-100N', color: 'blue' },
  { name: 'COSMOS-200/400', color: 'orange', hidden: true },
  { name: 'IWM-50', color: 'pink' },
  { name: 'IWM-10', color: 'neutral', hidden: true },
  { name: 'IWM-200', color: 'neutral', hidden: true },
  { name: 'PAMS', color: 'violet' },
  { name: 'SKHCEA', color: 'green' }
]

interface Row {
  notionUrl: string
  title: string | null
  status: string
  project: string | null
  progress: string | null
  summary: string | null
  dueStart: string | null
  dueEnd: string | null
  createdAt: string
  updatedAt: string
}

/** Notion-flavored markdown → CommonMark the editor understands. */
export function notionToMarkdown(input: string): string {
  return input
    .replace(/<b>([\s\S]*?)<\/b>/g, '**$1**')
    .replace(/<strong>([\s\S]*?)<\/strong>/g, '**$1**')
    .replace(/<i>([\s\S]*?)<\/i>/g, '*$1*')
    .replace(/<em>([\s\S]*?)<\/em>/g, '*$1*')
    .replace(/<s>([\s\S]*?)<\/s>/g, '~~$1~~')
    .replace(/<code>([\s\S]*?)<\/code>/g, '`$1`')
    .replace(/<u>([\s\S]*?)<\/u>/g, '$1')
    .replace(/<span[^>]*>([\s\S]*?)<\/span>/g, '$1')
    .replace(/<mention-page url="([^"]+)"[^>]*>([\s\S]*?)<\/mention-page>/g, '[$2]($1)')
    .replace(/<mention-page url="([^"]+)"[^>]*\/>/g, '<$1>')
    .replace(/<mention-date start="([^"]+)"[^>]*\/>/g, '$1')
    .replace(/<br\s*\/?>/g, '\n')
    .replace(/<p\s*\/>/g, '')
    .replace(/<empty-block\s*\/>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function parseProgress(row: Row): { progress: number | null, summary: string } {
  const pick = (value: string | null) => {
    const match = value?.trim().match(/^(\d{1,3})\s*%$/)
    return match ? Math.min(100, Number(match[1])) : null
  }
  let progress = pick(row.progress)
  let summary = (row.summary ?? '').trim()
  if (progress == null && row.progress?.trim()) {
    // Free text in 진행률 → keep it in 수행내역
    summary = [summary, row.progress.trim()].filter(Boolean).join('\n')
  }
  if (progress == null) progress = pick(row.summary)
  if (pick(summary) != null) summary = ''
  return { progress, summary }
}

function main() {
  const dir = resolve(process.argv[2] ?? 'data/notion-export')
  const rows = JSON.parse(readFileSync(join(dir, 'tasks.json'), 'utf8')) as Row[]
  const repo = createRepository(openDatabase(process.env.DATABASE_PATH || './data/checkanban.db'), {
    timezone: process.env.APP_TIMEZONE || 'Asia/Seoul'
  })

  const user = repo.upsertUser({ provider: 'mock', providerId: 'local', name: '나' })

  PROJECTS.forEach((p, index) => {
    const project = repo.createProject(user.id, { name: p.name, color: p.color, hidden: p.hidden })
    repo.updateProject(user.id, project.id, { color: p.color, hidden: Boolean(p.hidden), sortOrder: index + 1 })
  })

  let created = 0
  let updated = 0
  for (const row of rows) {
    const status = STATUS[row.status]
    if (!status) throw new Error(`Unknown status: ${row.status}`)
    const pageId = row.notionUrl.split('/').pop()!.split('?')[0]!.replace(/-/g, '')
    const bodyPath = join(dir, 'bodies', `${pageId}.md`)
    const body = existsSync(bodyPath) ? notionToMarkdown(readFileSync(bodyPath, 'utf8')) : ''
    const { progress, summary } = parseProgress(row)

    const result = repo.importTask(user.id, {
      notionUrl: row.notionUrl,
      title: (row.title ?? '').trim(),
      status,
      projectName: row.project,
      progress: status === 'done' ? (progress ?? 100) : progress,
      summary,
      body,
      dueDate: row.dueStart?.slice(0, 10) ?? null,
      dueEndDate: row.dueEnd?.slice(0, 10) ?? null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt
    })
    if (result === 'created') created += 1
    else updated += 1
  }

  console.log(`imported ${rows.length} rows (created ${created}, updated ${updated}) into user ${user.name}`)
}

main()
