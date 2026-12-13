export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  let agent = false
  try {
    const res = await fetch(`${String(config.agentUrl).replace(/\/$/, '')}/ok`, { signal: AbortSignal.timeout(800) })
    agent = res.ok
  } catch {
    agent = false
  }
  useRepository()
  return { ok: true, agent, authMock: Boolean(config.authMock) }
})
