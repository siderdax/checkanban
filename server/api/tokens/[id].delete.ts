export default defineEventHandler((event) => {
  if (!useRepository().deleteToken(getUserId(event), getRouterParam(event, 'id')!)) notFound('토큰')
  return { ok: true }
})
