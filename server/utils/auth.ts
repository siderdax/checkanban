import type { H3Event } from 'h3'
import type { ZodType } from 'zod'

export function getUserId(event: H3Event): string {
  const userId = (event.context as { userId?: string }).userId
  if (!userId) throw createError({ statusCode: 401, statusMessage: '로그인이 필요합니다.' })
  return userId
}

export async function readValid<T>(event: H3Event, schema: ZodType<T>): Promise<T> {
  const body = await readBody(event).catch(() => undefined)
  const result = schema.safeParse(body ?? {})
  if (!result.success) {
    throw createError({ statusCode: 400, statusMessage: result.error.issues[0]?.message ?? '잘못된 요청' })
  }
  return result.data
}

export function queryValid<T>(event: H3Event, schema: ZodType<T>): T {
  const result = schema.safeParse(getQuery(event))
  if (!result.success) {
    throw createError({ statusCode: 400, statusMessage: result.error.issues[0]?.message ?? '잘못된 요청' })
  }
  return result.data
}

export function notFound(what = '항목'): never {
  throw createError({ statusCode: 404, statusMessage: `${what}을(를) 찾을 수 없습니다.` })
}

export function badRequest(error: unknown): never {
  throw createError({ statusCode: 400, statusMessage: error instanceof Error ? error.message : String(error) })
}
