import { projectPatchSchema } from '#shared/schemas'

export default defineEventHandler(async (event) => {
  const input = await readValid(event, projectPatchSchema)
  try {
    return useWriter(event).updateProject(getUserId(event), getRouterParam(event, 'id')!, input) ?? notFound('프로젝트')
  } catch (error) {
    if ((error as { statusCode?: number }).statusCode) throw error
    badRequest(error)
  }
})
