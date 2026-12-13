export default defineEventHandler((event) => {
  if (!useRepository().deleteWorklog(getUserId(event), getRouterParam(event, 'id')!)) notFound('작업 일지')
  return { ok: true }
})
