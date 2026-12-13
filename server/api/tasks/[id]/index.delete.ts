export default defineEventHandler((event) => {
  if (!useRepository().deleteTask(getUserId(event), getRouterParam(event, 'id')!)) notFound('작업')
  return { ok: true }
})
