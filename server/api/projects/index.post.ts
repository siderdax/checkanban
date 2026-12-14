import { projectCreateSchema } from '#shared/schemas'

export default defineEventHandler(async (event) => {
  const input = await readValid(event, projectCreateSchema)
  return useWriter(event).createProject(getUserId(event), input)
})
