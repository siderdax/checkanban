import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createRepository, migrate, type Repository } from '../../server/utils/repository'
import { runOp } from '../../server/lib/ops'
import { addDays } from '../../shared/dates'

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
  it('counts work done from 16:00 for the next day', () => {
    vi.useFakeTimers({ now: new Date('2026-12-14T15:59:00+09:00') })
    const task = repo.createTask(userId, { title: 'cutoff', projectId: null })
    repo.addWorklog(userId, task.id, { content: 'before' })
    vi.setSystemTime(new Date('2026-12-14T16:00:00+09:00'))
    repo.addWorklog(userId, task.id, { content: 'after' })
    repo.updateTask(userId, task.id, { status: 'done' })
    vi.useRealTimers()

    const logs = (day: string) => repo.dailyReport(userId, day).groups.flatMap(g => g.tasks).flatMap(t => t.worklogs.map(w => w.content))
    expect(logs('2026-12-14')).toEqual(['before'])
    expect(logs('2026-12-15')).toEqual(['after'])
    expect(repo.dailyReport(userId, '2026-12-14').stats).toMatchObject({ created: 1, completed: 0 })
    expect(repo.dailyReport(userId, '2026-12-15').stats).toMatchObject({ completed: 1 })
  })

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
  it('shows status and progress as they stood when the report day closed', () => {
    vi.useFakeTimers({ now: new Date('2026-12-07T10:00:00+09:00') })
    const task = repo.createTask(userId, { title: 'history', projectId: null, status: 'doing' })
    repo.updateTask(userId, task.id, { progress: 60 })
    vi.setSystemTime(new Date('2026-12-08T10:00:00+09:00'))
    repo.updateTask(userId, task.id, { status: 'review', progress: 80 })
    vi.setSystemTime(new Date('2026-12-09T10:00:00+09:00'))
    repo.updateTask(userId, task.id, { status: 'done' })
    vi.useRealTimers()

    const on = (day: string) => repo.dailyReport(userId, day).groups[0]!.tasks[0]!.task
    expect(on('2026-12-07')).toMatchObject({ status: 'doing', progress: 60, completedAt: null })
    expect(on('2026-12-08')).toMatchObject({ status: 'review', progress: 80, completedAt: null })
    expect(on('2026-12-09')).toMatchObject({ status: 'done', progress: 100 })

    const weekly = repo.weeklyReport(userId, '2026-12-08').groups[0]!.tasks[0]!
    expect(weekly.task).toMatchObject({ status: 'done', progress: 100 })
    expect(weekly.states['2026-12-07']).toEqual({ status: 'doing', progress: 60 })
    expect(weekly.states['2026-12-08']).toEqual({ status: 'review', progress: 80 })
  })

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

describe('calendar events', () => {
  it('stores plain events and draws tasks from creation to due day', () => {
    const today = repo.today()
    const project = repo.createProject(userId, { name: 'P' })
    const task = repo.createTask(userId, { title: '작업', projectId: project.id, dueDate: addDays(today, 2) })
    repo.upsertEvent(userId, { id: 'e1', calendarId: 'none', title: '회의', start: `${today}T10:00:00`, end: `${today}T11:00:00` })

    const events = repo.listEvents(userId, `${today}T00:00:00`, `${addDays(today, 7)}T00:00:00`)
    expect(events.find(e => e.id === 'e1')).toMatchObject({ title: '회의', allDay: false })
    expect(events.find(e => e.taskId === task.id)).toMatchObject({
      calendarId: project.id,
      start: `${today}T00:00:00`,
      end: `${addDays(today, 3)}T00:00:00`,
      allDay: true
    })
    expect(repo.listEvents(userId, `${addDays(today, 10)}T00:00:00`, `${addDays(today, 11)}T00:00:00`)).toEqual([])
  })

  it('moves a task due date and project from its calendar event', () => {
    const today = repo.today()
    const task = repo.createTask(userId, { title: 'T', projectId: null, dueDate: addDays(today, 2), dueEndDate: addDays(today, 3) })
    const project = repo.createProject(userId, { name: 'Q' })
    const updated = repo.updateTaskFromEvent(userId, {
      id: `task_${task.id}`,
      calendarId: project.id,
      title: 'T',
      start: `${addDays(today, 1)}T00:00:00`,
      end: `${addDays(today, 6)}T00:00:00`, // last day today+5: the range shifts by 2
      allDay: true
    })!
    expect(updated).toMatchObject({ dueDate: addDays(today, 4), dueEndDate: addDays(today, 5), projectId: project.id })
  })

  it('rejects unknown calendars, other users and task ids on the plain event path', () => {
    expect(() => repo.upsertEvent(userId, { id: 'x', calendarId: 'nope', title: 'a', start: '2026-12-14T10:00:00', end: '2026-12-14T11:00:00' })).toThrow()
    expect(() => repo.upsertEvent(userId, { id: 'task_1', calendarId: 'none', title: 'a', start: '2026-12-14T10:00:00', end: '2026-12-14T11:00:00' })).toThrow()
    repo.upsertEvent(userId, { id: 'mine', calendarId: 'none', title: 'a', start: '2026-12-14T10:00:00', end: '2026-12-14T11:00:00' })
    const other = repo.upsertUser({ provider: 'test', providerId: 'u2', name: 'Other' }).id
    expect(() => repo.upsertEvent(other, { id: 'mine', calendarId: 'none', title: 'b', start: '2026-12-14T10:00:00', end: '2026-12-14T11:00:00' })).toThrow()
    expect(repo.deleteEvent(other, 'mine')).toBe(false)
    expect(repo.deleteEvent(userId, 'mine')).toBe(true)
  })
})

describe('migrate', () => {
  it('drops the legacy notion_url column and keeps tasks', () => {
    const db = new DatabaseSync(':memory:')
    migrate(db)
    db.exec(`ALTER TABLE tasks ADD COLUMN notion_url TEXT;
      CREATE UNIQUE INDEX tasks_notion_url ON tasks(user_id, notion_url) WHERE notion_url IS NOT NULL;
      PRAGMA user_version = 2`)
    const legacy = createRepository(db, { timezone: 'Asia/Seoul' })
    const user = legacy.upsertUser({ provider: 'test', providerId: 'u2', name: 'Old' })
    const task = legacy.createTask(user.id, { title: 'keep me', projectId: null })
    db.prepare('UPDATE tasks SET notion_url = ? WHERE id = ?').run('https://example.invalid/x', task.id)

    migrate(db)

    const columns = (db.prepare('PRAGMA table_info(tasks)').all() as { name: string }[]).map(column => column.name)
    expect(columns).not.toContain('notion_url')
    expect(createRepository(db, { timezone: 'Asia/Seoul' }).getTask(user.id, task.id)?.title).toBe('keep me')
  })
})

describe('project colours', () => {
  it('gives new projects different palette colours until it has to repeat', () => {
    const colors = Array.from({ length: 6 }, (_, i) => repo.createProject(userId, { name: `Auto ${i}` }).color)
    expect(new Set(colors).size).toBe(6)
    expect(colors).not.toContain('neutral')
  })

  it('keeps a colour that is asked for and lets it be changed', () => {
    const project = repo.createProject(userId, { name: 'Pick', color: 'rose' })
    expect(project.color).toBe('rose')
    expect(repo.updateProject(userId, project.id, { color: 'indigo', name: 'Picked' })).toMatchObject({ color: 'indigo', name: 'Picked' })
  })
})

describe('signIn', () => {
  const github = { provider: 'github', providerId: '1', name: 'Owner', email: 'Owner@Example.com' }
  // The suite's own user would count as the owner, so these start from an empty database
  let repo: Repository
  beforeEach(() => {
    const db = new DatabaseSync(':memory:')
    migrate(db)
    repo = createRepository(db, { timezone: 'Asia/Seoul' })
  })

  it('lets the first person take over the mock account with its data', () => {
    const mock = repo.upsertUser({ provider: 'mock', providerId: 'local', name: '나' })
    const task = repo.createTask(mock.id, { title: 'mine', projectId: null })

    const owner = repo.signIn(github)!
    expect(owner.id).toBe(mock.id)
    expect(owner.provider).toBe('github')
    expect(repo.getTask(owner.id, task.id)?.title).toBe('mine')
  })

  it('refuses strangers once there is an owner, but not the owner or the allowed', () => {
    repo.signIn(github)
    expect(repo.signIn({ provider: 'google', providerId: 'x', name: 'Stranger', email: 'x@example.com' })).toBeNull()
    expect(repo.signIn({ provider: 'github', providerId: '1', name: 'Owner' })).not.toBeNull()
    const friend = { provider: 'google', providerId: 'f', name: 'Friend', email: 'Friend@example.com' }
    expect(repo.signIn(friend, { allowedEmails: ['friend@example.com'] })).not.toBeNull()
    expect(repo.signIn({ provider: 'google', providerId: 'y', name: 'Y', email: 'y@example.com' }, { open: true })).not.toBeNull()
  })

  it('with an allowed list, even the first person has to be on it', () => {
    expect(repo.signIn(github, { allowedEmails: ['someone@else.com'] })).toBeNull()
    expect(repo.signIn(github, { allowedEmails: ['owner@example.com'] })).not.toBeNull()
  })

  it('in open mode a stranger gets a fresh account and the owner still inherits the data', () => {
    const mock = repo.upsertUser({ provider: 'mock', providerId: 'local', name: '나' })
    const policy = { open: true, allowedEmails: ['owner@example.com'] }
    const stranger = repo.signIn({ provider: 'google', providerId: 's', name: 'S', email: 's@example.com' }, policy)!
    expect(stranger.id).not.toBe(mock.id)
    expect(repo.signIn(github, policy)!.id).toBe(mock.id)
  })

  it('treats the same email on another provider as the same account', () => {
    const owner = repo.signIn(github)!
    expect(repo.signIn({ provider: 'google', providerId: 'g1', name: 'Owner', email: 'owner@example.com' })?.id).toBe(owner.id)
  })
})

describe('accounts are separate', () => {
  it('one account never sees, edits or deletes another account\'s data', () => {
    const db = new DatabaseSync(':memory:')
    migrate(db)
    const repo = createRepository(db, { timezone: 'Asia/Seoul' })
    const a = repo.signIn({ provider: 'google', providerId: 'a', name: 'A', email: 'a@example.com' }, { open: true })!
    const b = repo.signIn({ provider: 'google', providerId: 'b', name: 'B', email: 'b@example.com' }, { open: true })!
    expect(a.id).not.toBe(b.id)

    const project = repo.createProject(a.id, { name: '공유 이름' })
    const task = repo.createTask(a.id, { title: 'A의 작업', projectId: project.id })

    // B starts empty, may reuse A's project name, and cannot reach A's rows by id
    expect(repo.listProjects(b.id)).toEqual([])
    expect(repo.listTasks(b.id)).toEqual([])
    expect(() => repo.createProject(b.id, { name: '공유 이름' })).not.toThrow()
    expect(repo.getProject(b.id, project.id)).toBeNull()
    expect(repo.updateTask(b.id, task.id, { title: '탈취' })).toBeNull()
    expect(repo.deleteTask(b.id, task.id)).toBe(false)
    expect(repo.listTasks(a.id).map(item => item.title)).toEqual(['A의 작업'])
  })
})

describe('ops: projects and calendar events', () => {
  const run = (name: string, args: object) => JSON.parse(runOp(repo, userId, name, args))

  it('edits a project by name', () => {
    run('create_project', { name: '옛 이름' })
    const changed = run('update_project', { project: '옛 이름', name: '새 이름', color: 'rose', hidden: true })
    expect(changed).toMatchObject({ name: '새 이름', color: 'rose', hidden: true })
    expect(() => runOp(repo, userId, 'update_project', { project: '없음', name: 'x' })).toThrow('찾을 수 없습니다')
  })

  it('creates, lists, moves and deletes events, all-day and timed', () => {
    const project = run('create_project', { name: '일정용' })
    const timed = run('create_event', { title: '회의', date: '2026-12-15', startTime: '15:00', project: '일정용' })
    expect(timed).toMatchObject({ start: '2026-12-15T15:00:00', end: '2026-12-15T16:00:00', allDay: false, project: '일정용' })
    const allDay = run('create_event', { title: '출장', date: '2026-12-16', endDate: '2026-12-17' })
    expect(allDay).toMatchObject({ start: '2026-12-16T00:00:00', end: '2026-12-18T00:00:00', allDay: true, project: null })

    const listed = run('list_events', { start: '2026-12-15', end: '2026-12-17' })
    expect(listed.map((event: { title: string }) => event.title).sort()).toEqual(['출장', '회의'])

    const moved = run('update_event', { id: timed.id, date: '2026-12-18', startTime: '10:30' })
    expect(moved).toMatchObject({ start: '2026-12-18T10:30:00', end: '2026-12-18T11:30:00' })
    const trip = run('update_event', { id: allDay.id, date: '2026-12-20' })
    expect(trip).toMatchObject({ start: '2026-12-20T00:00:00', end: '2026-12-22T00:00:00', allDay: true })
    expect(run('update_event', { id: timed.id, title: '주간 회의' })).toMatchObject({ title: '주간 회의', start: '2026-12-18T10:30:00' })
    expect(run('update_event', { id: timed.id, startTime: null })).toMatchObject({ allDay: true, start: '2026-12-18T00:00:00' })
    expect(run('update_event', { id: timed.id, project: null }).project).toBeNull()
    expect(project.id).toBeTruthy()

    expect(run('delete_event', { id: timed.id })).toEqual({ deleted: timed.id })
    expect(() => runOp(repo, userId, 'delete_event', { id: timed.id })).toThrow('찾을 수 없습니다')
    expect(() => runOp(repo, userId, 'create_event', { title: 'x', date: '2026-12-15', startTime: '15:00', endTime: '14:00' })).toThrow('빠릅니다')
    expect(() => runOp(repo, userId, 'delete_event', { id: 'task_abc' })).toThrow('작업 일정')
  })
})
