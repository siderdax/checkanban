export default defineEventHandler(event => useRepository().listTokens(getUserId(event)))
