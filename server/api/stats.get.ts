export default defineEventHandler(event => useRepository().stats(getUserId(event)))
