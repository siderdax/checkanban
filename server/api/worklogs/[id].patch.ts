import { worklogPatchSchema } from '#shared/schemas'

export default defineEventHandler(async (event) => {
  const input = await readValid(event, worklogPatchSchema)
  return useRepository().updateWorklog(getUserId(event), getRouterParam(event, 'id')!, input) ?? notFound('작업 일지')
})
