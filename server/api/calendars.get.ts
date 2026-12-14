export default defineEventHandler(event => useRepository().calendars(getUserId(event)))
