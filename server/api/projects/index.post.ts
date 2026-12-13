import { projectCreateSchema } from '#shared/schemas'

export default defineEventHandler(async (event) => {
  const input = await readValid(event, projectCreateSchema)
  return useRepository().createProject(getUserId(event), input)
})
