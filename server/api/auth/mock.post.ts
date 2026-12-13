// Mock login: one local account, no password. Replace with a real provider (nuxt-auth-utils OAuth) later.
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  if (!config.authMock) throw createError({ statusCode: 404, statusMessage: 'Not found' })

  const body = await readBody(event).catch(() => ({})) as { name?: string } | undefined
  const name = body?.name?.trim().slice(0, 40) || '나'
  const user = useRepository().upsertUser({ provider: 'mock', providerId: 'local', name })
  await setUserSession(event, { user, loggedInAt: new Date().toISOString() })
  return { user }
})
