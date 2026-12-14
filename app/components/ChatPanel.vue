<script setup lang="ts">
import { useStream } from '@langchain/vue'
import type { ChatMessage } from '../utils/chat'

const { t } = useI18n()

type RawChatMessage = {
  id?: string
  type?: string
  content?: unknown
  additional_kwargs?: Record<string, unknown>
  response_metadata?: Record<string, unknown>
}

const toast = useToast()
const { pendingPrompt, resetChat } = useChatPanel()
const { refreshAll } = useTaskActions()

const threadId = ref<string | null>(localStorage.getItem('checkanban-thread'))
const input = ref('')
const errorText = ref('')
const agentOnline = ref(true)

const stream = useStream({
  apiUrl: new URL('/api/agent', window.location.origin).toString(),
  assistantId: 'kanban_agent',
  threadId,
  onThreadId: (id) => {
    threadId.value = id
    localStorage.setItem('checkanban-thread', id)
  }
})

watch(stream.error, (error) => {
  if (!error) return
  errorText.value = errorMessage(error)
})

// The agent may have changed tasks — refresh views when a run finishes.
watch(() => stream.isLoading.value, (loading, was) => {
  if (was && !loading) refreshAll()
})

const chatMessages = computed(() => {
  const messages = toChatMessages(stream.messages.value as unknown as RawChatMessage[], { keepEmptyAssistant: stream.isLoading.value })
  if (stream.isLoading.value && !messages.some(m => m.role === 'assistant')) {
    return [...messages, { id: 'thinking', role: 'assistant' as const, parts: [] }]
  }
  return messages
})

const status = computed<'ready' | 'submitted' | 'streaming' | 'error'>(() => {
  if (errorText.value) return 'error'
  return stream.isLoading.value ? 'streaming' : 'ready'
})

const assistantProps = { side: 'left' as const, variant: 'naked' as const, avatar: { icon: 'i-lucide-bot' } }
const userProps = { side: 'right' as const, variant: 'soft' as const }

const suggestions = computed(() => [t('chat.suggestion1'), t('chat.suggestion2'), t('chat.suggestion3')])

function submit(text: string) {
  errorText.value = ''
  stream.submit({ messages: [{ type: 'human', content: text }] })
}

function onSubmit() {
  const text = input.value.trim()
  if (!text || status.value === 'streaming') return
  submit(text)
  input.value = ''
}

function retry() {
  const last = [...chatMessages.value].reverse().find(m => m.role === 'user')
  const text = last?.parts.find(p => p.type === 'text')?.text
  if (text) submit(text)
}

async function copyMessage(message: ChatMessage) {
  const text = message.parts.filter(p => p.type === 'text').map(p => p.text).join('\n').trim()
  if (!text) return
  await navigator.clipboard.writeText(text)
  toast.add({ title: t('common.copied'), color: 'neutral' })
}

onMounted(async () => {
  try {
    agentOnline.value = (await $fetch<{ agent: boolean }>('/api/health')).agent
  } catch {
    agentOnline.value = false
  }
  if (pendingPrompt.value) {
    input.value = pendingPrompt.value
    pendingPrompt.value = ''
  }
})
</script>

<template>
  <div class="flex h-full min-h-0 flex-1 flex-col">
    <div class="flex items-center justify-between gap-2 border-b border-default px-4 py-2">
      <div class="flex items-center gap-2 text-xs text-muted">
        <span class="size-2 rounded-full" :class="agentOnline ? 'bg-green-500' : 'bg-stone-400'" />
        {{ agentOnline ? $t('chat.connected') : $t('chat.offline') }}
      </div>
      <UButton icon="i-lucide-rotate-ccw" :label="$t('chat.newChat')" color="neutral" variant="ghost" size="xs" @click="resetChat" />
    </div>

    <UAlert v-if="errorText" class="m-3" color="error" variant="subtle" icon="i-lucide-circle-alert" :description="errorText" />

    <div class="min-h-0 flex-1 overflow-y-auto px-4">
      <UChatMessages
        v-if="chatMessages.length"
        :messages="chatMessages"
        :status="status"
        :user="userProps"
        :assistant="assistantProps"
        should-auto-scroll
        :ui="{ footer: 'pb-3' }"
        data-testid="chat-messages"
      >
        <template #indicator>
          <UChatShimmer :text="$t('chat.thinking')" class="text-sm" />
        </template>
        <template #content="{ message, streaming }">
          <template v-for="(part, index) in message.parts" :key="`${message.id}-${index}`">
            <UChatReasoning v-if="part.type === 'reasoning'" :text="part.text" :streaming="streaming" chevron="leading">
              <MarkdownPreview :value="part.text" />
            </UChatReasoning>
            <UChatTool
              v-else-if="part.type === 'tool'"
              :text="part.text"
              :streaming="streaming && index === message.parts.length - 1"
              icon="i-lucide-wrench"
              chevron="leading"
            />
            <MarkdownPreview v-else-if="message.role === 'assistant'" :value="part.text" />
            <p v-else class="whitespace-pre-wrap">{{ part.text }}</p>
          </template>
        </template>
        <template #actions="{ message, streaming }">
          <UButton
            v-if="message.role === 'assistant' && !streaming && message.parts.some((p: { type: string }) => p.type === 'text')"
            icon="i-lucide-copy"
            color="neutral"
            variant="ghost"
            size="xs"
            :aria-label="$t('common.copy')"
            @click="copyMessage(message)"
          />
        </template>
      </UChatMessages>

      <div v-else class="flex h-full flex-col items-center justify-center gap-3 py-10">
        <UIcon name="i-lucide-bot" class="size-10 text-dimmed" />
        <div class="flex flex-wrap justify-center gap-2">
          <UButton v-for="s in suggestions" :key="s" :label="s" color="neutral" variant="subtle" size="sm" @click="input = s; onSubmit()" />
        </div>
      </div>
    </div>

    <div class="border-t border-default p-3">
      <ChatComposer v-model="input" :status="status" :placeholder="$t('chat.placeholder')" @submit="onSubmit" @stop="stream.stop()" @reload="retry" />
    </div>
  </div>
</template>
