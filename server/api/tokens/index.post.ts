import { tokenCreateSchema } from '#shared/schemas'

export default defineEventHandler(async (event) => {
  const { name } = await readValid(event, tokenCreateSchema)
  return useRepository().createToken(getUserId(event), name)
})
