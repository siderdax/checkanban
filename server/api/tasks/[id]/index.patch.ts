import { taskPatchSchema } from '#shared/schemas'

export default defineEventHandler(async (event) => {
  const input = await readValid(event, taskPatchSchema)
  let task
  try {
    task = useWriter(event).updateTask(getUserId(event), getRouterParam(event, 'id')!, input)
  } catch (error) {
    badRequest(error)
  }
  return task ?? notFound('작업')
})
