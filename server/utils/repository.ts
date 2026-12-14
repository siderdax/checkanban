import { createHash, randomBytes, randomUUID } from 'node:crypto'
import type { DatabaseSync, SQLInputValue } from 'node:sqlite'
import { PROJECT_COLORS, type Notice, type NoticeKind } from '../../shared/types'
import { addDays, dayKey, DEFAULT_TIMEZONE, diffDays, reportDay, reportWeek } from '../../shared/dates'
import { overlaps, shiftDue, taskSpan } from '../../shared/calendar'
import { NO_PROJECT_CALENDAR, TASK_EVENT_PREFIX, type Calendar, type CalendarEvent } from '../../shared/utils/calendar-types'
import type {
  Activity,
  ActivityKind,
  ApiToken,
  AuthUser,
  DailyReport,
  Project,
  ProjectColor,
  ReportProjectGroup,
  ReportTask,
  Task,
  TaskDetail,
  TaskState,
  TaskStatus,
  WeeklyReport,
  Worklog
} from '../../shared/types'
import type { TaskCreateInput, TaskListQuery, TaskPatchInput } from '../../shared/schemas'

type Row = Record<string, unknown>

const SCHEMA_VERSION = 4

export function migrate(db: DatabaseSync) {
  const version = Number((db.prepare('PRAGMA user_version').get() as Row).user_version ?? 0)
  if (version >= SCHEMA_VERSION) return

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      provider TEXT NOT NULL,
      provider_id TEXT NOT NULL,
      name TEXT NOT NULL,
      email TEXT,
      avatar TEXT,
      created_at TEXT NOT NULL,
      UNIQUE (provider, provider_id)
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT 'neutral',
      sort_order REAL NOT NULL DEFAULT 0,
      hidden INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      UNIQUE (user_id, name)
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
      title TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'todo',
      progress INTEGER,
      summary TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL DEFAULT '',
      due_date TEXT,
      due_end_date TEXT,
      sort_order REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      completed_at TEXT,
      completed_day TEXT
    );
    CREATE INDEX IF NOT EXISTS tasks_user_status ON tasks(user_id, status, sort_order);
    CREATE INDEX IF NOT EXISTS tasks_user_completed ON tasks(user_id, completed_day);

    CREATE TABLE IF NOT EXISTS worklogs (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS worklogs_user_date ON worklogs(user_id, date);
    CREATE INDEX IF NOT EXISTS worklogs_task ON worklogs(task_id, date);

    CREATE TABLE IF NOT EXISTS activities (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      from_value TEXT,
      to_value TEXT,
      day TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS activities_user_day ON activities(user_id, day);
    CREATE INDEX IF NOT EXISTS activities_task ON activities(task_id, created_at);

    CREATE TABLE IF NOT EXISTS api_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      prefix TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL,
      last_used_at TEXT
    );

    -- Calendar events (meetings etc.). Datetimes are floating local YYYY-MM-DDTHH:mm:ss.
    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      calendar_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      start TEXT NOT NULL,
      "end" TEXT NOT NULL,
      all_day INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS events_user_range ON events(user_id, start, "end");

    -- v4: what outside actors changed, for the toasts of open tabs
    CREATE TABLE IF NOT EXISTS notices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      detail TEXT,
      task_id TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS notices_user ON notices(user_id, id);
  `)
  // v3: the Notion link column is gone along with the import
  const columns = db.prepare('PRAGMA table_info(tasks)').all() as Row[]
  if (columns.some(column => column.name === 'notion_url')) {
    db.exec('DROP INDEX IF EXISTS tasks_notion_url; ALTER TABLE tasks DROP COLUMN notion_url;')
  }
  db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`)
}

function nowIso() {
  return new Date().toISOString()
}

function str(value: unknown): string {
  return value == null ? '' : String(value)
}

function strOrNull(value: unknown): string | null {
  return value == null || value === '' ? null : String(value)
}

function toUser(row: Row): AuthUser {
  return {
    id: str(row.id),
    provider: str(row.provider),
    name: str(row.name),
    email: strOrNull(row.email),
    avatar: strOrNull(row.avatar)
  }
}

function toProject(row: Row): Project {
  return {
    id: str(row.id),
    name: str(row.name),
    color: str(row.color) as ProjectColor,
    sortOrder: Number(row.sort_order ?? 0),
    hidden: Boolean(row.hidden),
    createdAt: str(row.created_at),
    ...(row.task_count != null ? { taskCount: Number(row.task_count) } : {}),
    ...(row.open_count != null ? { openCount: Number(row.open_count) } : {})
  }
}

function toTask(row: Row, withBody = false): Task {
  const task: Task = {
    id: str(row.id),
    title: str(row.title),
    status: str(row.status) as TaskStatus,
    projectId: strOrNull(row.project_id),
    progress: row.progress == null ? null : Number(row.progress),
    summary: str(row.summary),
    dueDate: strOrNull(row.due_date),
    dueEndDate: strOrNull(row.due_end_date),
    sortOrder: Number(row.sort_order ?? 0),
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
    completedAt: strOrNull(row.completed_at),
    hasBody: row.has_body != null ? Boolean(row.has_body) : undefined
  }
  if (withBody) task.body = str(row.body)
  return task
}

function toWorklog(row: Row): Worklog {
  return {
    id: str(row.id),
    taskId: str(row.task_id),
    date: str(row.date),
    content: str(row.content),
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at)
  }
}

function toActivity(row: Row): Activity {
  return {
    id: str(row.id),
    taskId: str(row.task_id),
    kind: str(row.kind) as ActivityKind,
    fromValue: strOrNull(row.from_value),
    toValue: strOrNull(row.to_value),
    day: str(row.day),
    createdAt: str(row.created_at)
  }
}

const TASK_COLUMNS = `t.id, t.title, t.status, t.project_id, t.progress, t.summary, t.due_date, t.due_end_date,
  t.sort_order, t.created_at, t.updated_at, t.completed_at, (length(t.body) > 0) AS has_body`

/** Text fields that are coalesced into one activity per task per day. */
const COALESCED_KINDS = new Set<ActivityKind>(['title', 'summary', 'body', 'progress', 'due'])

export interface RepositoryOptions {
  timezone?: string
}

export function createRepository(db: DatabaseSync, options: RepositoryOptions = {}) {
  const timezone = options.timezone || DEFAULT_TIMEZONE
  const today = () => dayKey(new Date(), timezone)
  const toDay = (iso: string) => dayKey(iso, timezone)
  /** The day work counts for (worklogs, activities): closes at 16:00, unlike the calendar day */
  const workDay = (iso?: string) => reportDay(iso, timezone)

  function all(sql: string, ...params: SQLInputValue[]): Row[] {
    return db.prepare(sql).all(...params) as Row[]
  }

  function get(sql: string, ...params: SQLInputValue[]): Row | undefined {
    return db.prepare(sql).get(...params) as Row | undefined
  }

  function run(sql: string, ...params: SQLInputValue[]) {
    return db.prepare(sql).run(...params)
  }

  function transaction<T>(fn: () => T): T {
    db.exec('BEGIN')
    try {
      const result = fn()
      db.exec('COMMIT')
      return result
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }

  function logActivity(userId: string, taskId: string, kind: ActivityKind, fromValue: unknown, toValue: unknown, at = nowIso()) {
    const day = workDay(at)
    const from = fromValue == null ? null : String(fromValue)
    const to = toValue == null ? null : String(toValue)

    if (COALESCED_KINDS.has(kind)) {
      const existing = get(
        'SELECT id, from_value FROM activities WHERE task_id = ? AND kind = ? AND day = ? ORDER BY created_at DESC LIMIT 1',
        taskId, kind, day
      )
      if (existing) {
        // Keep the first "from" of the day; drop the entry when the value returned to where it started.
        if (strOrNull(existing.from_value) === to && kind !== 'body') {
          run('DELETE FROM activities WHERE id = ?', str(existing.id))
        } else {
          run('UPDATE activities SET to_value = ?, created_at = ? WHERE id = ?', kind === 'body' ? null : to, at, str(existing.id))
        }
        return
      }
    }

    run(
      'INSERT INTO activities (id, task_id, user_id, kind, from_value, to_value, day, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      randomUUID(), taskId, userId, kind, kind === 'body' ? null : from, kind === 'body' ? null : to, day, at
    )
  }

  // ---------------------------------------------------------------- users

  function upsertUser(input: { provider: string, providerId: string, name: string, email?: string | null, avatar?: string | null }): AuthUser {
    const existing = get('SELECT * FROM users WHERE provider = ? AND provider_id = ?', input.provider, input.providerId)
    if (existing) {
      run('UPDATE users SET name = ?, email = ?, avatar = ? WHERE id = ?',
        input.name, input.email ?? null, input.avatar ?? null, str(existing.id))
      return toUser({ ...existing, name: input.name, email: input.email ?? null, avatar: input.avatar ?? null })
    }
    const id = randomUUID()
    run('INSERT INTO users (id, provider, provider_id, name, email, avatar, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      id, input.provider, input.providerId, input.name, input.email ?? null, input.avatar ?? null, nowIso())
    return toUser(get('SELECT * FROM users WHERE id = ?', id)!)
  }

  /**
   * Sign-in for a real provider. Who gets in:
   * - an identity seen before, or one whose email belongs to an existing account (the same person on the other provider)
   * - anyone on the allowed list, or anyone at all in `open` mode
   * - with no list: the very first person. Whoever becomes the first user takes over the mock account's data so nothing is lost
   * Everybody else is refused (`null`).
   */
  function signIn(
    input: { provider: string, providerId: string, name: string, email?: string | null, avatar?: string | null },
    policy: { allowedEmails?: string[], open?: boolean } = {}
  ): AuthUser | null {
    const email = input.email?.trim().toLowerCase() || null
    const known = get('SELECT * FROM users WHERE provider = ? AND provider_id = ?', input.provider, input.providerId)
      ?? (email ? get('SELECT * FROM users WHERE provider != \'mock\' AND lower(email) = ?', email) : undefined)
    if (known) {
      run('UPDATE users SET name = ?, avatar = COALESCE(?, avatar) WHERE id = ?', input.name, input.avatar ?? null, str(known.id))
      return toUser(get('SELECT * FROM users WHERE id = ?', str(known.id))!)
    }

    const realUsers = Number(get('SELECT COUNT(*) AS n FROM users WHERE provider != \'mock\'')?.n ?? 0)
    const listed = Boolean(email && policy.allowedEmails?.some(item => item.trim().toLowerCase() === email))
    // With a list, the first person has to be on it too; without one, whoever arrives first is the owner
    const allowed = policy.open || listed || (realUsers === 0 && !policy.allowedEmails?.length)
    if (!allowed) return null

    // The mock account's data goes to the first owner: a listed email, or whoever comes first when there is no list
    const owner = !policy.allowedEmails?.length || listed
    const mock = owner ? get('SELECT id FROM users WHERE provider = \'mock\' ORDER BY created_at LIMIT 1') : undefined
    if (mock) {
      run('UPDATE users SET provider = ?, provider_id = ?, name = ?, email = ?, avatar = ? WHERE id = ?',
        input.provider, input.providerId, input.name, email, input.avatar ?? null, str(mock.id))
      return toUser(get('SELECT * FROM users WHERE id = ?', str(mock.id))!)
    }
    return upsertUser({ ...input, email })
  }

  function getUser(id: string): AuthUser | null {
    const row = get('SELECT * FROM users WHERE id = ?', id)
    return row ? toUser(row) : null
  }

  // ---------------------------------------------------------------- tokens

  function hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex')
  }

  function createToken(userId: string, name: string): { token: string, info: ApiToken } {
    const token = `ckb_${randomBytes(24).toString('base64url')}`
    const id = randomUUID()
    const createdAt = nowIso()
    const prefix = token.slice(0, 10)
    run('INSERT INTO api_tokens (id, user_id, name, prefix, token_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      id, userId, name, prefix, hashToken(token), createdAt)
    return { token, info: { id, name, prefix, createdAt, lastUsedAt: null } }
  }

  function listTokens(userId: string): ApiToken[] {
    return all('SELECT * FROM api_tokens WHERE user_id = ? ORDER BY created_at DESC', userId).map(row => ({
      id: str(row.id),
      name: str(row.name),
      prefix: str(row.prefix),
      createdAt: str(row.created_at),
      lastUsedAt: strOrNull(row.last_used_at)
    }))
  }

  function deleteToken(userId: string, id: string): boolean {
    return Number(run('DELETE FROM api_tokens WHERE id = ? AND user_id = ?', id, userId).changes) > 0
  }

  function verifyToken(token: string): AuthUser | null {
    const row = get('SELECT * FROM api_tokens WHERE token_hash = ?', hashToken(token))
    if (!row) return null
    // Once a minute at most: every write wakes the open tabs (/api/changes)
    run('UPDATE api_tokens SET last_used_at = ? WHERE id = ? AND (last_used_at IS NULL OR last_used_at < ?)',
      nowIso(), str(row.id), new Date(Date.now() - 60_000).toISOString())
    return getUser(str(row.user_id))
  }

  // ---------------------------------------------------------------- projects

  function listProjects(userId: string): Project[] {
    return all(`
      SELECT p.*,
        (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) AS task_count,
        (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.status != 'done') AS open_count
      FROM projects p WHERE p.user_id = ? ORDER BY p.sort_order, p.created_at
    `, userId).map(toProject)
  }

  function getProject(userId: string, id: string): Project | null {
    const row = get('SELECT * FROM projects WHERE id = ? AND user_id = ?', id, userId)
    return row ? toProject(row) : null
  }

  function findProjectByName(userId: string, name: string): Project | null {
    const row = get('SELECT * FROM projects WHERE user_id = ? AND lower(name) = lower(?)', userId, name.trim())
    return row ? toProject(row) : null
  }

  /** The palette colour the fewest projects wear (the greys and browns are left for projects that ask for them) */
  function leastUsedColor(userId: string): ProjectColor {
    const used = new Map(all('SELECT color, COUNT(*) AS n FROM projects WHERE user_id = ? GROUP BY color', userId).map(row => [str(row.color), Number(row.n)]))
    const candidates = PROJECT_COLORS.filter(color => color !== 'neutral' && color !== 'stone')
    return candidates.reduce((best, color) => (used.get(color) ?? 0) < (used.get(best) ?? 0) ? color : best)
  }

  function createProject(userId: string, input: { name: string, color?: ProjectColor, hidden?: boolean }): Project {
    const existing = findProjectByName(userId, input.name)
    if (existing) return existing
    const id = randomUUID()
    const max = Number(get('SELECT COALESCE(MAX(sort_order), 0) AS m FROM projects WHERE user_id = ?', userId)?.m ?? 0)
    run('INSERT INTO projects (id, user_id, name, color, sort_order, hidden, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      id, userId, input.name.trim(), input.color ?? leastUsedColor(userId), max + 1, input.hidden ? 1 : 0, nowIso())
    return getProject(userId, id)!
  }

  function updateProject(userId: string, id: string, patch: { name?: string, color?: ProjectColor, hidden?: boolean, sortOrder?: number }): Project | null {
    const current = getProject(userId, id)
    if (!current) return null
    if (patch.name && patch.name.trim().toLowerCase() !== current.name.toLowerCase()) {
      const clash = findProjectByName(userId, patch.name)
      if (clash && clash.id !== id) throw new Error('같은 이름의 프로젝트가 있습니다.')
    }
    run('UPDATE projects SET name = ?, color = ?, hidden = ?, sort_order = ? WHERE id = ? AND user_id = ?',
      patch.name?.trim() ?? current.name,
      patch.color ?? current.color,
      (patch.hidden ?? current.hidden) ? 1 : 0,
      patch.sortOrder ?? current.sortOrder,
      id, userId)
    return getProject(userId, id)
  }

  function deleteProject(userId: string, id: string): boolean {
    return Number(run('DELETE FROM projects WHERE id = ? AND user_id = ?', id, userId).changes) > 0
  }

  function resolveProjectId(userId: string, projectId: string | null | undefined): string | null {
    if (!projectId) return null
    const byId = getProject(userId, projectId)
    if (byId) return byId.id
    const byName = findProjectByName(userId, projectId)
    if (byName) return byName.id
    throw new Error('프로젝트를 찾을 수 없습니다.')
  }

  // ---------------------------------------------------------------- tasks

  function listTasks(userId: string, query: TaskListQuery = {}): Task[] {
    const where: string[] = ['t.user_id = ?']
    const params: SQLInputValue[] = [userId]

    if (query.q) {
      where.push('(t.title LIKE ? OR t.summary LIKE ? OR t.body LIKE ?)')
      const like = `%${query.q}%`
      params.push(like, like, like)
    }
    if (query.status) {
      where.push('t.status = ?')
      params.push(query.status)
    }
    if (query.projectId) {
      if (query.projectId === 'none') {
        where.push('t.project_id IS NULL')
      } else {
        where.push('t.project_id = ?')
        params.push(query.projectId)
      }
    }
    if (query.openOnly) {
      where.push(`t.status != 'done'`)
    } else if (query.doneSince) {
      where.push(`(t.status != 'done' OR t.completed_day >= ?)`)
      params.push(query.doneSince)
    }

    params.push(query.limit ?? 2000)
    return all(`
      SELECT ${TASK_COLUMNS} FROM tasks t
      WHERE ${where.join(' AND ')}
      ORDER BY CASE WHEN t.status = 'done' THEN 1 ELSE 0 END, t.sort_order, t.updated_at DESC
      LIMIT ?
    `, ...params).map(row => toTask(row))
  }

  function getTask(userId: string, id: string): TaskDetail | null {
    const row = get(`SELECT ${TASK_COLUMNS}, t.body FROM tasks t WHERE t.id = ? AND t.user_id = ?`, id, userId)
    if (!row) return null
    return {
      ...toTask(row, true),
      body: str(row.body),
      worklogs: all('SELECT * FROM worklogs WHERE task_id = ? ORDER BY date DESC, created_at DESC', id).map(toWorklog),
      activities: all('SELECT * FROM activities WHERE task_id = ? ORDER BY created_at DESC LIMIT 200', id).map(toActivity)
    }
  }

  function topSortOrder(userId: string, status: TaskStatus): number {
    const min = get('SELECT MIN(sort_order) AS m FROM tasks WHERE user_id = ? AND status = ?', userId, status)?.m
    return min == null ? 0 : Number(min) - 1024
  }

  function createTask(userId: string, input: TaskCreateInput): TaskDetail {
    const id = randomUUID()
    const at = nowIso()
    const status = input.status ?? 'todo'
    const projectId = resolveProjectId(userId, input.projectId)
    const progress = status === 'done' ? 100 : (input.progress ?? null)

    transaction(() => {
      run(`INSERT INTO tasks (id, user_id, project_id, title, status, progress, summary, body, due_date, due_end_date,
          sort_order, created_at, updated_at, completed_at, completed_day)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id, userId, projectId, (input.title ?? '').trim(), status, progress, input.summary ?? '', input.body ?? '',
      input.dueDate ?? null, input.dueEndDate ?? null, topSortOrder(userId, status), at, at,
      status === 'done' ? at : null, status === 'done' ? toDay(at) : null)
      logActivity(userId, id, 'created', null, status, at)
    })

    return getTask(userId, id)!
  }

  function updateTask(userId: string, id: string, patch: TaskPatchInput): TaskDetail | null {
    const current = get('SELECT * FROM tasks WHERE id = ? AND user_id = ?', id, userId)
    if (!current) return null
    const at = nowIso()

    const next = {
      title: patch.title ?? str(current.title),
      status: (patch.status ?? str(current.status)) as TaskStatus,
      projectId: patch.projectId !== undefined ? resolveProjectId(userId, patch.projectId) : strOrNull(current.project_id),
      progress: patch.progress !== undefined ? patch.progress : (current.progress == null ? null : Number(current.progress)),
      summary: patch.summary ?? str(current.summary),
      body: patch.body ?? str(current.body),
      dueDate: patch.dueDate !== undefined ? patch.dueDate : strOrNull(current.due_date),
      dueEndDate: patch.dueEndDate !== undefined ? patch.dueEndDate : strOrNull(current.due_end_date),
      sortOrder: patch.sortOrder ?? Number(current.sort_order),
      completedAt: strOrNull(current.completed_at),
      completedDay: strOrNull(current.completed_day)
    }

    const statusChanged = next.status !== current.status
    if (statusChanged) {
      if (next.status === 'done') {
        next.completedAt = at
        next.completedDay = toDay(at)
        if (patch.progress === undefined) next.progress = 100
      } else if (current.status === 'done') {
        next.completedAt = null
        next.completedDay = null
      }
      if (patch.sortOrder === undefined) next.sortOrder = topSortOrder(userId, next.status)
    }

    transaction(() => {
      run(`UPDATE tasks SET title = ?, status = ?, project_id = ?, progress = ?, summary = ?, body = ?, due_date = ?,
          due_end_date = ?, sort_order = ?, completed_at = ?, completed_day = ?, updated_at = ?
        WHERE id = ? AND user_id = ?`,
      next.title, next.status, next.projectId, next.progress, next.summary, next.body, next.dueDate, next.dueEndDate,
      next.sortOrder, next.completedAt, next.completedDay, at, id, userId)

      if (statusChanged) logActivity(userId, id, 'status', current.status, next.status, at)
      if (next.title !== current.title) logActivity(userId, id, 'title', current.title, next.title, at)
      if (next.projectId !== strOrNull(current.project_id)) {
        const name = (pid: string | null) => pid ? (getProject(userId, pid)?.name ?? null) : null
        logActivity(userId, id, 'project', name(strOrNull(current.project_id)), name(next.projectId), at)
      }
      const currentProgress = current.progress == null ? null : Number(current.progress)
      if (next.progress !== currentProgress) logActivity(userId, id, 'progress', currentProgress, next.progress, at)
      if (next.summary !== current.summary) logActivity(userId, id, 'summary', current.summary, next.summary, at)
      if (next.body !== current.body) logActivity(userId, id, 'body', null, null, at)
      if (next.dueDate !== strOrNull(current.due_date)) logActivity(userId, id, 'due', current.due_date, next.dueDate, at)
    })

    return getTask(userId, id)
  }

  function deleteTask(userId: string, id: string): boolean {
    return Number(run('DELETE FROM tasks WHERE id = ? AND user_id = ?', id, userId).changes) > 0
  }

  // ---------------------------------------------------------------- worklogs

  function touchTask(taskId: string, at: string) {
    run('UPDATE tasks SET updated_at = ? WHERE id = ?', at, taskId)
  }

  function addWorklog(userId: string, taskId: string, input: { date?: string, content: string }): Worklog | null {
    const task = get('SELECT id FROM tasks WHERE id = ? AND user_id = ?', taskId, userId)
    if (!task) return null
    const id = randomUUID()
    const at = nowIso()
    run('INSERT INTO worklogs (id, task_id, user_id, date, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      id, taskId, userId, input.date ?? workDay(), input.content.trim(), at, at)
    touchTask(taskId, at)
    return toWorklog(get('SELECT * FROM worklogs WHERE id = ?', id)!)
  }

  function updateWorklog(userId: string, id: string, patch: { date?: string, content?: string }): Worklog | null {
    const current = get('SELECT * FROM worklogs WHERE id = ? AND user_id = ?', id, userId)
    if (!current) return null
    const at = nowIso()
    run('UPDATE worklogs SET date = ?, content = ?, updated_at = ? WHERE id = ?',
      patch.date ?? str(current.date), patch.content?.trim() ?? str(current.content), at, id)
    touchTask(str(current.task_id), at)
    return toWorklog(get('SELECT * FROM worklogs WHERE id = ?', id)!)
  }

  function deleteWorklog(userId: string, id: string): boolean {
    return Number(run('DELETE FROM worklogs WHERE id = ? AND user_id = ?', id, userId).changes) > 0
  }

  // ---------------------------------------------------------------- reports

  /** Status and progress when report day `day` closed: the first change after it still holds the old value. */
  function stateAt(task: Task, changes: Activity[], day: string): TaskState {
    const status = changes.find(a => a.kind === 'status' && a.day > day)
    const progress = changes.find(a => a.kind === 'progress' && a.day > day)
    return {
      status: status?.fromValue ? status.fromValue as TaskStatus : task.status,
      progress: !progress ? task.progress : progress.fromValue == null ? null : Number(progress.fromValue)
    }
  }

  function buildReport(userId: string, start: string, end: string) {
    const worklogs = all('SELECT * FROM worklogs WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date, created_at', userId, start, end).map(toWorklog)
    const activities = all('SELECT * FROM activities WHERE user_id = ? AND day BETWEEN ? AND ? ORDER BY created_at', userId, start, end).map(toActivity)

    const taskIds = new Set<string>([...worklogs.map(w => w.taskId), ...activities.map(a => a.taskId)])
    const tasks = new Map<string, ReportTask>()
    for (const taskId of taskIds) {
      const row = get(`SELECT ${TASK_COLUMNS} FROM tasks t WHERE t.id = ?`, taskId)
      if (row) tasks.set(taskId, { task: toTask(row), states: {}, worklogs: [], activities: [] })
    }
    for (const worklog of worklogs) tasks.get(worklog.taskId)?.worklogs.push(worklog)
    for (const activity of activities) tasks.get(activity.taskId)?.activities.push(activity)

    const changes = all(`SELECT * FROM activities WHERE user_id = ? AND kind IN ('status', 'progress') AND day > ?
      ORDER BY day, created_at, rowid`, userId, start).map(toActivity)
    for (const [taskId, item] of tasks) {
      const own = changes.filter(a => a.taskId === taskId)
      for (const day of [...item.worklogs.map(w => w.date), ...item.activities.map(a => a.day)]) {
        item.states[day] ??= stateAt(item.task, own, day)
      }
      const state = stateAt(item.task, own, end)
      item.task = { ...item.task, ...state, completedAt: state.status === 'done' ? item.task.completedAt : null }
    }

    const projects = listProjects(userId)
    const byProject = new Map<string | null, ReportProjectGroup>()
    for (const item of tasks.values()) {
      const key = item.task.projectId
      if (!byProject.has(key)) {
        byProject.set(key, { project: projects.find(p => p.id === key) ?? null, tasks: [] })
      }
      byProject.get(key)!.tasks.push(item)
    }

    const statusRank = (status: TaskStatus) => ['done', 'review', 'testing', 'doing', 'todo'].indexOf(status)
    const groups = [...byProject.values()]
      .sort((a, b) => (a.project?.sortOrder ?? Number.MAX_SAFE_INTEGER) - (b.project?.sortOrder ?? Number.MAX_SAFE_INTEGER))
    for (const group of groups) {
      group.tasks.sort((a, b) => statusRank(a.task.status) - statusRank(b.task.status) || a.task.title.localeCompare(b.task.title, 'ko'))
    }

    const stats = {
      worked: tasks.size,
      completed: new Set(activities.filter(a => a.kind === 'status' && a.toValue === 'done').map(a => a.taskId)).size,
      created: activities.filter(a => a.kind === 'created').length,
      worklogs: worklogs.length
    }

    return { groups, stats }
  }

  function dailyReport(userId: string, date: string): DailyReport {
    return { date, ...buildReport(userId, date, date) }
  }

  function weeklyReport(userId: string, anchor: string): WeeklyReport {
    const { start, end, days } = reportWeek(anchor)
    return { start, end, days, ...buildReport(userId, start, end) }
  }

  /** Tasks whose span (created day → due day) touches [start, end], plus open tasks with no due date. */
  function calendar(userId: string, start: string, end: string) {
    const scheduled = all(`
      SELECT ${TASK_COLUMNS} FROM tasks t
      WHERE t.user_id = ? AND t.due_date IS NOT NULL AND COALESCE(t.due_end_date, t.due_date) >= ?
      ORDER BY t.due_date, t.sort_order
    `, userId, start).map(row => toTask(row))
      .filter((task) => {
        const span = taskSpan(task, timezone)
        return span != null && overlaps(span, start, end)
      })
    const undated = all(`
      SELECT ${TASK_COLUMNS} FROM tasks t
      WHERE t.user_id = ? AND t.due_date IS NULL AND t.status != 'done'
      ORDER BY t.sort_order, t.updated_at DESC
    `, userId).map(row => toTask(row))
    return { start, end, tasks: scheduled, undated, activeDays: activeDays(userId, start, end) }
  }

  // ---------------------------------------------------------------- calendar events

  function calendars(userId: string): Calendar[] {
    return [
      ...listProjects(userId).map(project => ({ id: project.id, name: project.name, color: project.color })),
      { id: NO_PROJECT_CALENDAR, name: '일반', color: 'neutral' as const }
    ]
  }

  function calendarExists(userId: string, calendarId: string) {
    return calendarId === NO_PROJECT_CALENDAR || getProject(userId, calendarId) != null
  }

  function toEvent(row: Row): CalendarEvent {
    return {
      id: str(row.id),
      calendarId: str(row.calendar_id),
      title: str(row.title),
      ...(row.description ? { description: str(row.description) } : {}),
      start: str(row.start),
      end: str(row.end),
      allDay: Boolean(row.all_day)
    }
  }

  /** A task as an all-day event from its creation day to its due day (end exclusive). */
  function taskEvent(task: Task): CalendarEvent | null {
    const span = taskSpan(task, timezone)
    if (!span) return null
    return {
      id: `${TASK_EVENT_PREFIX}${task.id}`,
      calendarId: task.projectId ?? NO_PROJECT_CALENDAR,
      title: task.title || '(제목 없음)',
      start: `${span.start}T00:00:00`,
      end: `${addDays(span.end, 1)}T00:00:00`,
      allDay: true,
      taskId: task.id,
      status: task.status
    }
  }

  /** Events and task spans overlapping [start, end) (floating local datetimes). */
  function listEvents(userId: string, start: string, end: string, options: { includeDone?: boolean } = {}): CalendarEvent[] {
    const events = all('SELECT * FROM events WHERE user_id = ? AND start < ? AND "end" > ? ORDER BY start', userId, end, start).map(toEvent)
    const lastDay = end.slice(11) === '00:00:00' ? addDays(end.slice(0, 10), -1) : end.slice(0, 10)
    const tasks = calendar(userId, start.slice(0, 10), lastDay).tasks
      .filter(task => options.includeDone || task.status !== 'done')
      .flatMap(task => taskEvent(task) ?? [])
    return [...events, ...tasks]
  }

  function getEvent(userId: string, id: string): CalendarEvent | null {
    const row = get('SELECT * FROM events WHERE id = ? AND user_id = ?', id, userId)
    return row ? toEvent(row) : null
  }

  /** Create or replace a plain event (PATCH upserts, so offline replays are idempotent). */
  function upsertEvent(userId: string, event: CalendarEvent): CalendarEvent {
    if (event.id.startsWith(TASK_EVENT_PREFIX)) throw new Error('task events are updated through the task')
    if (!calendarExists(userId, event.calendarId)) throw new Error('알 수 없는 캘린더입니다.')
    const owner = get('SELECT user_id FROM events WHERE id = ?', event.id)
    if (owner && owner.user_id !== userId) throw new Error('알 수 없는 일정입니다.')
    const at = new Date().toISOString()
    run(`INSERT INTO events (id, user_id, calendar_id, title, description, start, "end", all_day, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET calendar_id = excluded.calendar_id, title = excluded.title,
        description = excluded.description, start = excluded.start, "end" = excluded."end",
        all_day = excluded.all_day, updated_at = excluded.updated_at`,
    event.id, userId, event.calendarId, event.title, event.description ?? null, event.start, event.end,
    event.allDay ? 1 : 0, at, at)
    return getEvent(userId, event.id)!
  }

  function deleteEvent(userId: string, id: string): boolean {
    return Number(run('DELETE FROM events WHERE id = ? AND user_id = ?', id, userId).changes) > 0
  }

  /**
   * A task event moved, renamed or recoloured on the calendar: its end sets the due day
   * (a due range shifts as a whole), its calendar the project. The start stays the creation day.
   */
  function updateTaskFromEvent(userId: string, event: CalendarEvent): TaskDetail | null {
    const taskId = event.id.slice(TASK_EVENT_PREFIX.length)
    const task = getTask(userId, taskId)
    if (!task) return null
    const patch: TaskPatchInput = {}
    const current = taskSpan(task, timezone)
    const end = event.end.slice(11) === '00:00:00' ? addDays(event.end.slice(0, 10), -1) : event.end.slice(0, 10)
    if (current && end !== current.end) Object.assign(patch, shiftDue(task, diffDays(current.end, end)))
    if (!current) Object.assign(patch, { dueDate: end, dueEndDate: null })
    if (event.title && event.title !== task.title && event.title !== '(제목 없음)') patch.title = event.title
    const projectId = event.calendarId === NO_PROJECT_CALENDAR ? null : event.calendarId
    if (projectId !== task.projectId && calendarExists(userId, event.calendarId)) patch.projectId = projectId
    return Object.keys(patch).length ? updateTask(userId, taskId, patch) : task
  }

  /** Days in [start, end] that have any worklog or activity — for calendar dots. */
  function activeDays(userId: string, start: string, end: string): string[] {
    return all(`
      SELECT date AS d FROM worklogs WHERE user_id = ? AND date BETWEEN ? AND ?
      UNION SELECT day AS d FROM activities WHERE user_id = ? AND day BETWEEN ? AND ?
      ORDER BY d
    `, userId, start, end, userId, start, end).map(row => str(row.d))
  }

  function stats(userId: string) {
    const counts = Object.fromEntries(
      all('SELECT status, COUNT(*) AS n FROM tasks WHERE user_id = ? GROUP BY status', userId).map(row => [str(row.status), Number(row.n)])
    ) as Partial<Record<TaskStatus, number>>
    const day = today()
    const overdue = Number(get(`SELECT COUNT(*) AS n FROM tasks WHERE user_id = ? AND status != 'done' AND due_date IS NOT NULL AND COALESCE(due_end_date, due_date) < ?`, userId, day)?.n ?? 0)
    const dueSoon = Number(get(`SELECT COUNT(*) AS n FROM tasks WHERE user_id = ? AND status != 'done' AND due_date IS NOT NULL AND COALESCE(due_end_date, due_date) BETWEEN ? AND ?`, userId, day, addDays(day, 3))?.n ?? 0)
    return { counts, overdue, dueSoon, today: day }
  }

  // ---------------------------------------------------------------- export

  function exportAll(userId: string) {
    return {
      exportedAt: nowIso(),
      projects: listProjects(userId),
      tasks: all('SELECT * FROM tasks WHERE user_id = ? ORDER BY created_at', userId).map(row => toTask(row, true)),
      worklogs: all('SELECT * FROM worklogs WHERE user_id = ? ORDER BY date, created_at', userId).map(toWorklog),
      activities: all('SELECT * FROM activities WHERE user_id = ? ORDER BY created_at', userId).map(toActivity)
    }
  }

  // ---------------------------------------------------------------- notices

  /** Kept for a day: long enough for a tab that was hidden to catch up */
  function addNotice(userId: string, notice: { kind: NoticeKind, title: string, detail?: string | null, taskId?: string | null }) {
    run('DELETE FROM notices WHERE created_at < ?', new Date(Date.now() - 86_400_000).toISOString())
    run('INSERT INTO notices (user_id, kind, title, detail, task_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      userId, notice.kind, notice.title, notice.detail ?? null, notice.taskId ?? null, nowIso())
  }

  /** The newest 50 after `id`, oldest first */
  function noticesAfter(userId: string, id: number): Notice[] {
    return all('SELECT * FROM notices WHERE user_id = ? AND id > ? ORDER BY id DESC LIMIT 50', userId, id)
      .reverse()
      .map(row => ({
        id: Number(row.id),
        kind: str(row.kind) as NoticeKind,
        title: str(row.title),
        detail: row.detail == null ? null : str(row.detail),
        taskId: row.task_id == null ? null : str(row.task_id)
      }))
  }

  function latestNoticeId(userId: string): number {
    return Number(get('SELECT MAX(id) AS id FROM notices WHERE user_id = ?', userId)?.id ?? 0)
  }

  return {
    timezone,
    today,
    workDay,
    upsertUser,
    signIn,
    getUser,
    createToken,
    listTokens,
    deleteToken,
    verifyToken,
    listProjects,
    getProject,
    findProjectByName,
    createProject,
    updateProject,
    deleteProject,
    listTasks,
    getTask,
    createTask,
    updateTask,
    deleteTask,
    addWorklog,
    updateWorklog,
    deleteWorklog,
    dailyReport,
    weeklyReport,
    activeDays,
    calendar,
    calendars,
    listEvents,
    getEvent,
    upsertEvent,
    deleteEvent,
    updateTaskFromEvent,
    stats,
    exportAll,
    addNotice,
    noticesAfter,
    latestNoticeId
  }
}

export type Repository = ReturnType<typeof createRepository>
