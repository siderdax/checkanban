import { tool } from 'langchain'
import type { RunnableConfig } from '@langchain/core/runnables'
import { ops, runOp } from '../server/lib/ops'
import { getAgentRepository } from './db'

function userIdFrom(config?: RunnableConfig): string {
  const userId = config?.configurable?.userId
  if (typeof userId !== 'string' || !userId) throw new Error('사용자 세션이 없습니다.')
  return userId
}

export const tools = ops.map(op => tool(
  async (input, config) => runOp(getAgentRepository(), userIdFrom(config), op.name, input),
  { name: op.name, description: op.description, schema: op.schema }
))
