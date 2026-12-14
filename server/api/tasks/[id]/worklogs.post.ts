import { worklogCreateSchema } from '#shared/schemas'

export default defineEventHandler(async (event) => {
  const input = await readValid(event, worklogCreateSchema)
  return useWriter(event).addWorklog(getUserId(event), getRouterParam(event, 'id')!, input) ?? notFound('작업')
})
