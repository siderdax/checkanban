import type { H3Event } from 'h3'
import { openDatabase } from './db-node'
import { announcing } from './notices'
import { createRepository, type Repository } from './repository'

let repository: Repository | undefined

export function useRepository(): Repository {
  if (repository) return repository
  const config = useRuntimeConfig()
  repository = createRepository(openDatabase(String(config.databasePath)), {
    timezone: String(config.public.timezone)
  })
  return repository
}

/** For routes that change data: a request with a token is an outside actor, so its changes are announced */
export function useWriter(event: H3Event): Repository {
  return (event.context as { viaToken?: boolean }).viaToken ? announcing(useRepository()) : useRepository()
}
