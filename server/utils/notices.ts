import { TASK_EVENT_PREFIX } from '../../shared/utils/calendar-types'
import type { Repository } from './repository'

/**
 * The repository as used by somebody other than the open tab (MCP, the agent, REST with a
 * token): every change also leaves a notice, which the tab shows as a toast. Edits made
 * in the browser go to the plain repository and stay quiet.
 */
export function announcing(repo: Repository): Repository {
  const tell = repo.addNotice

  return {
    ...repo,
    createTask(userId, input) {
      const task = repo.createTask(userId, input)
      tell(userId, { kind: 'taskCreated', title: task.title, taskId: task.id, detail: task.status })
      return task
    },
    updateTask(userId, id, patch) {
      const before = repo.getTask(userId, id)
      const task = repo.updateTask(userId, id, patch)
      // Reordering alone is not news
      if (task && Object.keys(patch).some(key => key !== 'sortOrder')) {
        const moved = before?.status !== task.status
        tell(userId, { kind: moved ? 'taskStatus' : 'taskUpdated', title: task.title, taskId: id, detail: moved ? task.status : null })
      }
      return task
    },
    updateTaskFromEvent(userId, event) {
      const task = repo.updateTaskFromEvent(userId, event)
      if (task) tell(userId, { kind: 'taskUpdated', title: task.title, taskId: task.id })
      return task
    },
    deleteTask(userId, id) {
      const before = repo.getTask(userId, id)
      const deleted = repo.deleteTask(userId, id)
      if (deleted && before) tell(userId, { kind: 'taskDeleted', title: before.title })
      return deleted
    },
    addWorklog(userId, taskId, input) {
      const task = repo.addWorklog(userId, taskId, input)
      if (task) tell(userId, { kind: 'worklogAdded', title: repo.getTask(userId, taskId)?.title ?? '', taskId })
      return task
    },
    createProject(userId, input) {
      const existed = repo.findProjectByName(userId, input.name)
      const project = repo.createProject(userId, input)
      if (!existed) tell(userId, { kind: 'projectCreated', title: project.name })
      return project
    },
    updateProject(userId, id, patch) {
      const project = repo.updateProject(userId, id, patch)
      if (project && Object.keys(patch).some(key => key !== 'sortOrder')) tell(userId, { kind: 'projectUpdated', title: project.name })
      return project
    },
    deleteProject(userId, id) {
      const before = repo.getProject(userId, id)
      const deleted = repo.deleteProject(userId, id)
      if (deleted && before) tell(userId, { kind: 'projectDeleted', title: before.name })
      return deleted
    },
    upsertEvent(userId, input) {
      const existed = !input.id.startsWith(TASK_EVENT_PREFIX) && repo.getEvent(userId, input.id)
      const event = repo.upsertEvent(userId, input)
      tell(userId, { kind: existed ? 'eventUpdated' : 'eventCreated', title: event.title })
      return event
    },
    deleteEvent(userId, id) {
      const before = repo.getEvent(userId, id)
      const deleted = repo.deleteEvent(userId, id)
      if (deleted && before) tell(userId, { kind: 'eventDeleted', title: before.title })
      return deleted
    }
  }
}
