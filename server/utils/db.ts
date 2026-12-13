import { openDatabase } from './db-node'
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
