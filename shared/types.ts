export const TASK_STATUSES = ['todo', 'doing', 'testing', 'review', 'done'] as const
export type TaskStatus = typeof TASK_STATUSES[number]

export const STATUS_META: Record<TaskStatus, { label: string, group: 'todo' | 'progress' | 'done', icon: string }> = {
  todo: { label: '시작 전', group: 'todo', icon: 'i-lucide-circle-dashed' },
  doing: { label: '개발 중', group: 'progress', icon: 'i-lucide-code-xml' },
  testing: { label: '테스트 중', group: 'progress', icon: 'i-lucide-flask-conical' },
  review: { label: '리뷰 중', group: 'progress', icon: 'i-lucide-eye' },
  done: { label: '완료', group: 'done', icon: 'i-lucide-circle-check' }
}

export const PROJECT_COLORS = [
  'neutral', 'stone', 'red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan', 'sky',
  'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose'
] as const
export type ProjectColor = typeof PROJECT_COLORS[number]

export interface AuthUser {
  id: string
  provider: string
  name: string
  email: string | null
  avatar: string | null
}

export interface Project {
  id: string
  name: string
  color: ProjectColor
  sortOrder: number
  hidden: boolean
  createdAt: string
  taskCount?: number
  openCount?: number
}

export interface Task {
  id: string
  title: string
  status: TaskStatus
  projectId: string | null
  progress: number | null
  summary: string
  dueDate: string | null
  dueEndDate: string | null
  sortOrder: number
  createdAt: string
  updatedAt: string
  completedAt: string | null
  hasBody?: boolean
  body?: string
}

export interface Worklog {
  id: string
  taskId: string
  date: string
  content: string
  createdAt: string
  updatedAt: string
}

export const ACTIVITY_KINDS = ['created', 'status', 'progress', 'summary', 'title', 'due', 'project', 'body', 'worklog'] as const
export type ActivityKind = typeof ACTIVITY_KINDS[number]

export interface Activity {
  id: string
  taskId: string
  kind: ActivityKind
  fromValue: string | null
  toValue: string | null
  day: string
  createdAt: string
}

export interface TaskDetail extends Task {
  body: string
  worklogs: Worklog[]
  activities: Activity[]
}

export type TaskState = Pick<Task, 'status' | 'progress'>

export interface ReportTask {
  /** status and progress as of the close of the report's last day, not as of now */
  task: Task
  /** the same, per day that has entries (weekly day view) */
  states: Record<string, TaskState>
  worklogs: Worklog[]
  activities: Activity[]
}

export interface ReportProjectGroup {
  project: Project | null
  tasks: ReportTask[]
}

export interface DailyReport {
  date: string
  groups: ReportProjectGroup[]
  stats: { worked: number, completed: number, created: number, worklogs: number }
}

export interface WeeklyReport {
  start: string
  end: string
  days: string[]
  groups: ReportProjectGroup[]
  stats: { worked: number, completed: number, created: number, worklogs: number }
}

export interface ApiToken {
  id: string
  name: string
  prefix: string
  createdAt: string
  lastUsedAt: string | null
}

export interface CalendarData {
  start: string
  end: string
  /** Tasks whose span (created day → due day) touches the range */
  tasks: Task[]
  /** Open tasks without a due date */
  undated: Task[]
  /** Days with worklogs or activity */
  activeDays: string[]
}

export const NOTICE_KINDS = ['taskCreated', 'taskStatus', 'taskUpdated', 'taskDeleted', 'worklogAdded', 'projectCreated', 'projectUpdated', 'projectDeleted', 'eventCreated', 'eventUpdated', 'eventDeleted'] as const
export type NoticeKind = typeof NOTICE_KINDS[number]

/** Something changed by an outside actor, shown as a toast. `detail` is the status a task is in, for `taskCreated` and `taskStatus` */
export interface Notice {
  id: number
  kind: NoticeKind
  title: string
  detail: string | null
  taskId: string | null
}
