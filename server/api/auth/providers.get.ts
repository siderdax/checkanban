export default defineEventHandler((event) => {
  const config = useRuntimeConfig(event)
  return {
    github: Boolean(config.oauth?.github?.clientId && config.oauth?.github?.clientSecret),
    google: Boolean(config.oauth?.google?.clientId && config.oauth?.google?.clientSecret),
    mock: Boolean(config.authMock)
  }
})
