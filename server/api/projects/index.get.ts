export default defineEventHandler(event => useRepository().listProjects(getUserId(event)))
