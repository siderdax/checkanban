export interface ChatMessagePart {
  type: 'text' | 'reasoning' | 'tool'
  text: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  parts: ChatMessagePart[]
}

interface RawMessage {
  id?: string
  type?: string
  role?: string
  content?: unknown
  additional_kwargs?: Record<string, unknown>
  response_metadata?: Record<string, unknown>
}

export function contentToParts(content: unknown): ChatMessagePart[] {
  if (typeof content === 'string') {
    return content.trim() ? [{ type: 'text', text: content }] : []
  }
  if (content == null) return []

  if (Array.isArray(content)) {
    const parts: ChatMessagePart[] = []

    for (const item of content) {
      if (typeof item === 'string') {
        if (item.trim()) parts.push({ type: 'text', text: item })
        continue
      }
      if (!item || typeof item !== 'object') continue

      const record = item as {
        type?: unknown
        text?: unknown
        reasoning?: unknown
        name?: unknown
      }

      if (record.type === 'reasoning') {
        const text = typeof record.reasoning === 'string'
          ? record.reasoning
          : typeof record.text === 'string' ? record.text : ''
        if (text.trim()) parts.push({ type: 'reasoning', text })
        continue
      }

      if (record.type === 'tool_call') {
        parts.push({
          type: 'tool',
          text: typeof record.name === 'string' && record.name ? record.name : 'tool'
        })
        continue
      }

      if (typeof record.text === 'string' && record.text.trim()) {
        parts.push({ type: 'text', text: record.text })
      }
    }

    return parts
  }

  if (typeof content === 'object' && 'text' in content) {
    const text = String((content as { text?: unknown }).text ?? '')
    return text.trim() ? [{ type: 'text', text }] : []
  }

  return [{ type: 'text', text: String(content) }]
}

export function contentToText(content: unknown): string {
  return contentToParts(content)
    .filter(part => part.type === 'text')
    .map(part => part.text)
    .join('')
}

export interface ToChatMessagesOptions {
  /**
   * Keep assistant messages that have no parts yet. The chat list uses this
   * while a run is streaming so `UChatMessages` can render its thinking
   * indicator for an empty assistant turn.
   */
  keepEmptyAssistant?: boolean
}

export function toChatMessages(
  messages: RawMessage[],
  options: ToChatMessagesOptions = {}
): ChatMessage[] {
  const result: ChatMessage[] = []
  let assistant: ChatMessage | null = null

  for (const [index, message] of messages.entries()) {
    if (!message || message.type === 'system' || message.type === 'tool') continue

    const isUser = message.type === 'human' || message.role === 'user'
    const parts = contentToParts(message.content)
      .filter(part => !isUser || part.type === 'text')

    if (isUser) {
      assistant = null
      if (parts.length) {
        result.push({
          id: message.id ?? `message-${index}`,
          role: 'user',
          parts
        })
      }
      continue
    }

    if (!parts.some(part => part.type === 'reasoning')) {
      const reasoning = message.additional_kwargs?.reasoning_content
        ?? message.response_metadata?.reasoning_content
      if (typeof reasoning === 'string' && reasoning.trim()) {
        parts.unshift({ type: 'reasoning', text: reasoning })
      }
    }

    if (!assistant) {
      assistant = {
        id: message.id ?? `assistant-${index}`,
        role: 'assistant',
        parts: []
      }
      result.push(assistant)
    }

    assistant.parts.push(...parts)
  }

  return result.filter(message =>
    message.parts.length > 0
    || (options.keepEmptyAssistant && message.role === 'assistant')
  )
}
