import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import { createRepository, migrate, type Repository } from '../../server/utils/repository'
import { runOp } from '../../server/lib/ops'

let repo: Repository
let userId: string

beforeEach(() => {
  const db = new DatabaseSync(':memory:')
  db.exec('PRAGMA foreign_keys = ON')
  migrate(db)
  repo = createRepository(db, { timezone: 'Asia/Seoul' })
  userId = repo.upsertUser({ provider: 'test', providerId: 'u1', name: 'Tester' }).id
})

describe('tasks', () => {
  it('creates, moves to done, and logs activities', () => {
    const task = repo.createTask(userId, { title: 'A', projectId: null })
    expect(task.status).toBe('todo')

    const done = repo.updateTask(userId, task.id, { status: 'done' })!
    expect(done.progress).toBe(100)
    expect(done.completedAt).not.toBeNull()
    expect(done.activities.map(a => a.kind)).toEqual(expect.arrayContaining(['created', 'status', 'progress']))

    const reopened = repo.updateTask(userId, task.id, { status: 'doing' })!
    expect(reopened.completedAt).toBeNull()
  })

  it('coalesces repeated text edits into one activity per day', () => {
    const task = repo.createTask(userId, { title: 'A' })
    repo.updateTask(userId, task.id, { summary: 'one' })
    repo.updateTask(userId, task.id, { summary: 'two' })
    repo.updateTask(userId, task.id, { body: '# x' })
    repo.updateTask(userId, task.id, { body: '# y' })
    const detail = repo.getTask(userId, task.id)!
    expect(detail.activities.filter(a => a.kind === 'summary')).toHaveLength(1)
    expect(detail.activities.filter(a => a.kind === 'body')).toHaveLength(1)
  })

  it('resolves projects by id or name and isolates users', () => {
    const project = repo.createProject(userId, { name: 'COSMOS-100', color: 'red' })
    const task = repo.createTask(userId, { title: 'B', projectId: 'cosmos-100' })
    expect(task.projectId).toBe(project.id)

    const other = repo.upsertUser({ provider: 'test', providerId: 'u2', name: 'Other' }).id
    expect(repo.getTask(other, task.id)).toBeNull()
    expect(repo.listTasks(other)).toHaveLength(0)
  })

  it('filters board by doneSince', () => {
    const a = repo.createTask(userId, { title: 'open' })
    const b = repo.createTask(userId, { title: 'done', status: 'done' })
    const today = repo.today()
    expect(repo.listTasks(userId, { doneSince: today }).map(t => t.id).sort()).toEqual([a.id, b.id].sort())
    expect(repo.listTasks(userId, { doneSince: '2999-01-01' }).map(t => t.id)).toEqual([a.id])
  })
})

describe('reports', () => {
  it('groups worklogs and activities by project for a day and the Fri–Thu week', () => {
    const p = repo.createProject(userId, { name: 'P1' })
    const task = repo.createTask(userId, { title: 'Work', projectId: p.id })
    repo.addWorklog(userId, task.id, { date: '2026-12-04', content: 'friday work' })
    repo.addWorklog(userId, task.id, { date: '2026-12-10', content: 'thursday work' })
    repo.addWorklog(userId, task.id, { date: '2026-12-11', content: 'next friday' })

    const daily = repo.dailyReport(userId, '2026-12-04')
    expect(daily.groups[0]!.project?.name).toBe('P1')
    expect(daily.groups[0]!.tasks[0]!.worklogs.map(w => w.content)).toEqual(['friday work'])

    const weekly = repo.weeklyReport(userId, '2026-12-08')
    expect(weekly.start).toBe('2026-12-04')
    expect(weekly.end).toBe('2026-12-10')
    expect(weekly.groups[0]!.tasks[0]!.worklogs.map(w => w.content)).toEqual(['friday work', 'thursday work'])
    expect(weekly.stats.worklogs).toBe(2)
  })
})

describe('api tokens', () => {
  it('verifies issued tokens and revokes them', () => {
    const { token, info } = repo.createToken(userId, 'hermes')
    expect(repo.verifyToken(token)?.id).toBe(userId)
    expect(repo.verifyToken('ckb_wrong')).toBeNull()
    repo.deleteToken(userId, info.id)
    expect(repo.verifyToken(token)).toBeNull()
  })
})

describe('ops (agent / MCP tools)', () => {
  it('create → search → worklog → daily report', () => {
    const created = JSON.parse(runOp(repo, userId, 'create_task', { title: '배속 적용', project: 'IWM-1000D', status: 'doing' }))
    expect(created.project).toBe('IWM-1000D')

    const found = JSON.parse(runOp(repo, userId, 'search_tasks', { query: '배속' }))
    expect(found.tasks[0].id).toBe(created.id)

    runOp(repo, userId, 'add_worklog', { taskId: created.id, content: '시간 조사', date: '2026-12-10' })
    const updated = JSON.parse(runOp(repo, userId, 'update_task', { id: created.id, status: 'done' }))
    expect(updated.progress).toBe(100)

    const report = JSON.parse(runOp(repo, userId, 'daily_report', { date: '2026-12-10' }))
    expect(report.stats.worklogs).toBe(1)
  })

  it('rejects invalid input', () => {
    expect(() => runOp(repo, userId, 'add_worklog', { taskId: 'x', content: '' })).toThrow()
    expect(() => runOp(repo, userId, 'nope', {})).toThrow(/Unknown tool/)
  })
})

describe('calendar', () => {
  it('returns tasks whose created → due span touches the range, and undated open tasks', () => {
    const today = repo.today()
    const far = repo.createTask(userId, { title: 'far', projectId: null, dueDate: '2099-01-10' })
    const near = repo.createTask(userId, { title: 'near', projectId: null, dueDate: today })
    repo.createTask(userId, { title: 'undated', projectId: null })

    // A range in the middle of `far`'s span (today → 2099-01-10) still includes it
    const middle = repo.calendar(userId, '2050-01-01', '2050-01-31')
    expect(middle.tasks.map(t => t.title)).toEqual(['far'])
    expect(middle.undated.map(t => t.title)).toEqual(['undated'])

    const now = repo.calendar(userId, today, today)
    expect(now.tasks.map(t => t.id).sort()).toEqual([far.id, near.id].sort())

    const schedule = JSON.parse(runOp(repo, userId, 'schedule', { start: today, end: today }))
    expect(schedule.tasks).toHaveLength(2)
    expect(schedule.tasks[0].span).toEqual({ start: today, end: today })
    expect(schedule.undatedOpenCount).toBe(1)
  })
})
