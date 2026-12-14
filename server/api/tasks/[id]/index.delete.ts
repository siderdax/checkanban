export default defineEventHandler((event) => {
  if (!useWriter(event).deleteTask(getUserId(event), getRouterParam(event, 'id')!)) notFound('작업')
  return { ok: true }
})
