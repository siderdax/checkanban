import { taskCreateSchema } from '#shared/schemas'

export default defineEventHandler(async (event) => {
  const input = await readValid(event, taskCreateSchema)
  try {
    return useRepository().createTask(getUserId(event), input)
  } catch (error) {
    badRequest(error)
  }
})
