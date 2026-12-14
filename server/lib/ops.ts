/**
 * Work-management operations shared by the in-app LangGraph agent and the MCP endpoint (/mcp).
 * Each op is a plain function over the repository so any agent runtime (e.g. Hermes) gets the same tools.
 */
import { z } from 'zod'
import { taskSpan } from '../../shared/calendar'
import { addDays, isDayKey } from '../../shared/dates'
import { PROJECT_COLORS, STATUS_META, TASK_STATUSES, type Task } from '../../shared/types'
import { NO_PROJECT_CALENDAR } from '../../shared/utils/calendar-types'
import { announcing } from '../utils/notices'
import type { Repository } from '../utils/repository'

const day = z.string().refine(isDayKey, 'YYYY-MM-DD')
const status = z.enum(TASK_STATUSES).describe(
  TASK_STATUSES.map(key => `${key}=${STATUS_META[key].label}`).join(', ')
)

export interface Op<S extends z.ZodObject = z.ZodObject> {
  name: string
  description: string
  schema: S
  readOnly?: boolean
  run: (repo: Repository, userId: string, input: z.infer<S>) => unknown
}

function defineOp<S extends z.ZodObject>(op: Op<S>): Op<S> {
  return op
}

function brief(task: Task, projectName?: string | null) {
  return {
    id: task.id,
    title: task.title,
    status: task.status,
    statusLabel: STATUS_META[task.status].label,
    project: projectName ?? null,
    progress: task.progress,
    summary: task.summary || undefined,
    dueDate: task.dueDate,
    updatedAt: task.updatedAt
  }
}

function projectNames(repo: Repository, userId: string) {
  return new Map(repo.listProjects(userId).map(project => [project.id, project.name]))
}


const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'HH:mm')

/** Floating local datetimes for an event: all-day (end exclusive) when there is no start time, else timed (one hour by default) */
function eventSpan(input: { date: string, startTime?: string, endTime?: string, endDate?: string }) {
  const endDate = input.endDate ?? input.date
  if (endDate < input.date) throw new Error('종료일이 시작일보다 빠릅니다.')
  if (!input.startTime) return { allDay: true, start: `${input.date}T00:00:00`, end: `${addDays(endDate, 1)}T00:00:00` }
  const [hour = 0, minute = 0] = input.startTime.split(':').map(Number)
  const end = input.endTime ?? `${String(Math.min(hour + 1, 23)).padStart(2, '0')}:${hour >= 23 ? '59' : String(minute).padStart(2, '0')}`
  if (`${endDate}T${end}` <= `${input.date}T${input.startTime}`) throw new Error('종료 시각이 시작보다 빠릅니다.')
  return { allDay: false, start: `${input.date}T${input.startTime}:00`, end: `${endDate}T${end}:00` }
}

/** A project given by name or id → the calendar id events hang on ("none" without a project) */
function calendarFor(repo: Repository, userId: string, project?: string | null) {
  if (!project) return NO_PROJECT_CALENDAR
  const found = repo.getProject(userId, project) ?? repo.findProjectByName(userId, project)
  if (!found) throw new Error(`프로젝트 "${project}"을(를) 찾을 수 없습니다.`)
  return found.id
}

function briefEvent(event: { id: string, title: string, start: string, end: string, allDay?: boolean, description?: string, calendarId: string }, names: Map<string, string>) {
  return {
    id: event.id,
    title: event.title,
    start: event.start,
    end: event.end,
    allDay: Boolean(event.allDay),
    project: names.get(event.calendarId) ?? null,
    ...(event.description ? { description: event.description } : {})
  }
}

export const ops = [
  defineOp({
    name: 'list_projects',
    description: '프로젝트 목록과 각 프로젝트의 전체/진행 중 작업 수를 가져온다.',
    readOnly: true,
    schema: z.object({}),
    run: (repo, userId) => repo.listProjects(userId).map(p => ({
      id: p.id, name: p.name, color: p.color, hidden: p.hidden, taskCount: p.taskCount, openCount: p.openCount
    }))
  }),

  defineOp({
    name: 'search_tasks',
    description: '작업을 키워드·상태·프로젝트로 검색한다. 기본은 완료되지 않은 작업만. 작업을 수정하기 전에 먼저 호출해 ID를 확인한다.',
    readOnly: true,
    schema: z.object({
      query: z.string().optional().describe('제목/수행내역/본문 검색어'),
      status: status.optional(),
      project: z.string().optional().describe('프로젝트 이름 또는 ID'),
      includeDone: z.boolean().optional().default(false),
      limit: z.number().int().min(1).max(100).optional().default(30)
    }),
    run: (repo, userId, input) => {
      const names = projectNames(repo, userId)
      const projectId = input.project
        ? (repo.getProject(userId, input.project)?.id ?? repo.findProjectByName(userId, input.project)?.id ?? 'missing')
        : undefined
      const tasks = repo.listTasks(userId, {
        q: input.query,
        status: input.status,
        projectId,
        openOnly: !input.includeDone && input.status !== 'done',
        limit: input.limit
      })
      return { total: tasks.length, tasks: tasks.map(task => brief(task, task.projectId ? names.get(task.projectId) : null)) }
    }
  }),

  defineOp({
    name: 'get_task',
    description: '작업 ID로 속성, 본문(마크다운), 작업 일지, 변경 이력을 가져온다.',
    readOnly: true,
    schema: z.object({ id: z.string() }),
    run: (repo, userId, input) => {
      const task = repo.getTask(userId, input.id)
      if (!task) throw new Error('작업을 찾을 수 없습니다.')
      const project = task.projectId ? repo.getProject(userId, task.projectId)?.name : null
      return { ...task, project, activities: task.activities.slice(0, 30) }
    }
  }),

  defineOp({
    name: 'create_task',
    description: '새 작업 카드를 만든다. 프로젝트는 이름으로 지정할 수 있고, 없으면 만든다.',
    schema: z.object({
      title: z.string().min(1).max(300),
      status: status.optional().default('todo'),
      project: z.string().optional().describe('프로젝트 이름'),
      dueDate: day.optional(),
      progress: z.number().int().min(0).max(100).optional(),
      summary: z.string().max(5000).optional().describe('수행내역 한 줄 요약'),
      body: z.string().max(100_000).optional().describe('마크다운 본문')
    }),
    run: (repo, userId, input) => {
      const projectId = input.project ? repo.createProject(userId, { name: input.project }).id : null
      const task = repo.createTask(userId, { ...input, projectId })
      return brief(task, input.project ?? null)
    }
  }),

  defineOp({
    name: 'update_task',
    description: '작업의 제목·상태·프로젝트·진행률·수행내역·마감일·본문을 수정한다. 상태를 done으로 바꾸면 진행률이 100이 된다.',
    schema: z.object({
      id: z.string(),
      title: z.string().min(1).max(300).optional(),
      status: status.optional(),
      project: z.string().nullable().optional().describe('프로젝트 이름, null이면 해제'),
      progress: z.number().int().min(0).max(100).nullable().optional(),
      summary: z.string().max(5000).optional(),
      dueDate: day.nullable().optional(),
      body: z.string().max(100_000).optional()
    }),
    run: (repo, userId, input) => {
      const { id, project, ...rest } = input
      const projectId = project === undefined
        ? undefined
        : project === null ? null : repo.createProject(userId, { name: project }).id
      const task = repo.updateTask(userId, id, { ...rest, projectId })
      if (!task) throw new Error('작업을 찾을 수 없습니다.')
      return brief(task, task.projectId ? repo.getProject(userId, task.projectId)?.name : null)
    }
  }),

  defineOp({
    name: 'add_worklog',
    description: '작업에 그날 한 일을 기록한다(작업 일지). 일별/주간 리포트의 근거가 된다. date를 생략하면 오늘.',
    schema: z.object({
      taskId: z.string(),
      content: z.string().min(1).max(10_000),
      date: day.optional().describe('보고일. 비우면 지금의 보고일(16:00 이후는 다음 날)')
    }),
    run: (repo, userId, input) => {
      const worklog = repo.addWorklog(userId, input.taskId, { content: input.content, date: input.date })
      if (!worklog) throw new Error('작업을 찾을 수 없습니다.')
      return worklog
    }
  }),

  defineOp({
    name: 'daily_report',
    description: '특정 보고일(기본 지금의 보고일)에 진행한 작업: 작업 일지, 상태 변화, 생성/완료를 프로젝트별로 가져온다. 보고일 하루는 전날 16:00부터 당일 16:00 전까지다.',
    readOnly: true,
    schema: z.object({ date: day.optional() }),
    run: (repo, userId, input) => repo.dailyReport(userId, input.date ?? repo.workDay())
  }),

  defineOp({
    name: 'weekly_report',
    description: '주간 리포트. 기준일이 속한 주의 "지난주 금요일 ~ 이번 주 목요일" 범위로 진행한 작업을 프로젝트별로 가져온다.',
    readOnly: true,
    schema: z.object({ date: day.optional().describe('기준일, 기본 오늘') }),
    run: (repo, userId, input) => repo.weeklyReport(userId, input.date ?? repo.today())
  }),

  defineOp({
    name: 'schedule',
    description: '일정(캘린더). 기간에 걸친 작업을 생성일~마감일 범위로 가져온다. 기본은 오늘부터 14일. 마감일 없는 미완료 작업 수도 함께 준다.',
    readOnly: true,
    schema: z.object({
      start: day.optional().describe('시작일, 기본 오늘'),
      end: day.optional().describe('종료일, 기본 시작일+13일'),
      includeDone: z.boolean().optional().default(false)
    }),
    run: (repo, userId, input) => {
      const start = input.start ?? repo.today()
      const end = input.end ?? addDays(start, 13)
      if (end < start) throw new Error('종료일이 시작일보다 빠릅니다.')
      const names = projectNames(repo, userId)
      const { tasks, undated } = repo.calendar(userId, start, end)
      return {
        start,
        end,
        tasks: tasks
          .filter(task => input.includeDone || task.status !== 'done')
          .map(task => ({ ...brief(task, task.projectId ? names.get(task.projectId) : null), span: taskSpan(task, repo.timezone) })),
        undatedOpenCount: undated.length
      }
    }
  }),

  defineOp({
    name: 'board_overview',
    description: '보드 현황: 상태별 작업 수, 마감 지남/임박 수, 진행 중인 작업 목록.',
    readOnly: true,
    schema: z.object({}),
    run: (repo, userId) => {
      const names = projectNames(repo, userId)
      const today = repo.today()
      const open = repo.listTasks(userId, { openOnly: true })
      return {
        ...repo.stats(userId),
        overdueTasks: open.filter(t => t.dueDate && (t.dueEndDate ?? t.dueDate) < today)
          .map(t => brief(t, t.projectId ? names.get(t.projectId) : null)),
        openTasks: open.map(t => brief(t, t.projectId ? names.get(t.projectId) : null))
      }
    }
  }),

  defineOp({
    name: 'create_project',
    description: '프로젝트를 만든다. 같은 이름이 있으면 기존 것을 돌려준다.',
    schema: z.object({
      name: z.string().min(1).max(80),
      color: z.enum(PROJECT_COLORS).optional()
    }),
    run: (repo, userId, input) => repo.createProject(userId, input)
  }),

  defineOp({
    name: 'update_project',
    description: '프로젝트 이름·색·보드 표시를 바꾼다. project는 이름 또는 ID.',
    schema: z.object({
      project: z.string().min(1),
      name: z.string().min(1).max(80).optional(),
      color: z.enum(PROJECT_COLORS).optional(),
      hidden: z.boolean().optional().describe('true면 보드에서 숨김')
    }),
    run: (repo, userId, input) => {
      const found = repo.getProject(userId, input.project) ?? repo.findProjectByName(userId, input.project)
      if (!found) throw new Error(`프로젝트 "${input.project}"을(를) 찾을 수 없습니다.`)
      const { project: _ignored, ...patch } = input
      return repo.updateProject(userId, found.id, patch)
    }
  }),

  defineOp({
    name: 'list_events',
    description: '캘린더의 시간·종일 일정(작업 막대 제외)을 기간으로 조회한다. 작업 일정은 schedule을 쓴다.',
    readOnly: true,
    schema: z.object({
      start: day.optional().describe('시작일, 기본 오늘'),
      end: day.optional().describe('종료일(포함), 기본 시작일+13일')
    }),
    run: (repo, userId, input) => {
      const start = input.start ?? repo.today()
      const end = input.end ?? addDays(start, 13)
      if (end < start) throw new Error('종료일이 시작일보다 빠릅니다.')
      const names = projectNames(repo, userId)
      return repo.listEvents(userId, `${start}T00:00:00`, `${addDays(end, 1)}T00:00:00`)
        .filter(event => !event.id.startsWith('task_'))
        .map(event => briefEvent(event, names))
    }
  }),

  defineOp({
    name: 'create_event',
    description: '캘린더 일정을 만든다. startTime이 없으면 종일 일정, 있으면 시간 일정(endTime 기본 +1시간). 여러 날이면 endDate. project는 이름 또는 ID(없으면 일반).',
    schema: z.object({
      title: z.string().min(1).max(200),
      date: day,
      startTime: time.optional(),
      endTime: time.optional(),
      endDate: day.optional(),
      project: z.string().optional(),
      description: z.string().max(1000).optional()
    }),
    run: (repo, userId, input) => {
      const span = eventSpan(input)
      const event = repo.upsertEvent(userId, {
        id: crypto.randomUUID(),
        calendarId: calendarFor(repo, userId, input.project),
        title: input.title,
        ...(input.description ? { description: input.description } : {}),
        ...span
      })
      return briefEvent(event, projectNames(repo, userId))
    }
  }),

  defineOp({
    name: 'update_event',
    description: '일정을 수정한다(list_events의 id). 날짜·시간은 date/startTime/endTime/endDate 중 주는 것만 바꾼다. startTime을 null로 주면 종일로 바뀐다.',
    schema: z.object({
      id: z.string().min(1),
      title: z.string().min(1).max(200).optional(),
      description: z.string().max(1000).optional(),
      project: z.string().nullable().optional().describe('null이면 프로젝트 없음'),
      date: day.optional(),
      startTime: time.nullable().optional(),
      endTime: time.optional(),
      endDate: day.optional()
    }),
    run: (repo, userId, input) => {
      const current = input.id.startsWith('task_') ? null : repo.getEvent(userId, input.id)
      if (!current) throw new Error('일정을 찾을 수 없습니다. 작업 일정은 update_task로 바꾼다.')

      const moves = input.date !== undefined || input.startTime !== undefined || input.endTime !== undefined || input.endDate !== undefined
      let span: { allDay: boolean, start: string, end: string } = { allDay: Boolean(current.allDay), start: current.start, end: current.end }
      if (moves) {
        const date = input.date ?? current.start.slice(0, 10)
        const wasTimed = !current.allDay
        const startTime = input.startTime === null ? undefined : input.startTime ?? (wasTimed ? current.start.slice(11, 16) : undefined)
        const oldDate = current.start.slice(0, 10)
        const lastDay = current.allDay ? addDays(current.end.slice(0, 10), -1) : current.end.slice(0, 10)
        // A new date moves the whole event, keeping how many days it spans
        const lengthDays = Math.round((Date.parse(`${lastDay}T00:00:00Z`) - Date.parse(`${oldDate}T00:00:00Z`)) / 86_400_000)
        const endDate = input.endDate ?? addDays(date, lengthDays)
        span = eventSpan({
          date,
          startTime,
          endTime: input.endTime ?? (wasTimed && startTime && input.startTime === undefined ? current.end.slice(11, 16) : undefined),
          endDate
        })
      }
      const event = repo.upsertEvent(userId, {
        ...current,
        title: input.title ?? current.title,
        ...(input.description !== undefined ? { description: input.description } : {}),
        calendarId: input.project === undefined ? current.calendarId : calendarFor(repo, userId, input.project),
        ...span
      })
      return briefEvent(event, projectNames(repo, userId))
    }
  }),

  defineOp({
    name: 'delete_event',
    description: '일정을 지운다(list_events의 id). 작업 일정은 지울 수 없다.',
    schema: z.object({ id: z.string().min(1) }),
    run: (repo, userId, input) => {
      if (input.id.startsWith('task_')) throw new Error('작업 일정은 지울 수 없습니다. 작업을 삭제하세요.')
      if (!repo.deleteEvent(userId, input.id)) throw new Error('일정을 찾을 수 없습니다.')
      return { deleted: input.id }
    }
  })
]

export function findOp(name: string) {
  return ops.find(op => op.name === name)
}

/** Runs an op with zod validation and returns a JSON string. */
export function runOp(repo: Repository, userId: string, name: string, args: unknown): string {
  const op = findOp(name)
  if (!op) throw new Error(`Unknown tool: ${name}`)
  const input = op.schema.parse(args ?? {})
  // MCP and the agent are the callers: their changes are announced to open tabs
  return JSON.stringify(op.run(announcing(repo), userId, input as never))
}
