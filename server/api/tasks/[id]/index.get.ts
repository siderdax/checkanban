export default defineEventHandler((event) => {
  return useRepository().getTask(getUserId(event), getRouterParam(event, 'id')!) ?? notFound('작업')
})
