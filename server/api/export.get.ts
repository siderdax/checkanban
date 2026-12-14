export default defineEventHandler((event) => {
  const data = useRepository().exportAll(getUserId(event))
  setHeader(event, 'content-disposition', `attachment; filename="chickanban-${data.exportedAt.slice(0, 10)}.json"`)
  return data
})
