import { openDatabase } from '../server/utils/db-node'
import { createRepository, type Repository } from '../server/utils/repository'

let repository: Repository | undefined

export function getAgentRepository(): Repository {
  repository ??= createRepository(openDatabase(process.env.DATABASE_PATH || './data/checkanban.db'), {
    timezone: process.env.APP_TIMEZONE || 'Asia/Seoul'
  })
  return repository
}
