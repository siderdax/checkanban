import { createDeepAgent } from 'deepagents'
import { ChatOpenAI } from '@langchain/openai'
import { dayKey } from '../shared/dates'
import { systemPrompt } from './prompt'
import { tools } from './tools'

const model = new ChatOpenAI({
  model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
  apiKey: process.env.OPENAI_API_KEY || 'not-configured',
  temperature: 0.2,
  configuration: {
    baseURL: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1'
  }
})

export const agent = createDeepAgent({
  model,
  tools,
  systemPrompt: systemPrompt(dayKey(new Date(), process.env.APP_TIMEZONE || 'Asia/Seoul'))
})
