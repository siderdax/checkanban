export default defineEventHandler((event) => {
  if (!useWriter(event).deleteProject(getUserId(event), getRouterParam(event, 'id')!)) notFound('프로젝트')
  return { ok: true }
})
