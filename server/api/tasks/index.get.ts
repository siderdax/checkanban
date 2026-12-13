import { taskListQuerySchema } from '#shared/schemas'

export default defineEventHandler((event) => {
  return useRepository().listTasks(getUserId(event), queryValid(event, taskListQuerySchema))
})
