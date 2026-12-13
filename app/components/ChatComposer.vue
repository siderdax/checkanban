<script setup lang="ts">
type ChatStatus = 'ready' | 'submitted' | 'streaming' | 'error'

const input = defineModel<string>({ default: '' })

withDefaults(defineProps<{
  status?: ChatStatus
  placeholder?: string
  disabled?: boolean
}>(), {
  status: 'ready',
  placeholder: undefined,
  disabled: false
})

const emit = defineEmits<{
  submit: [event?: Event]
  stop: []
  reload: []
}>()
</script>

<template>
  <UChatPrompt
    v-model="input"
    :status="status"
    :placeholder="placeholder"
    color="neutral"
    variant="subtle"
    :ui="{ base: ['px-1.5'] }"
    data-testid="chat-prompt"
    @submit="emit('submit', $event)"
  >
    <template #footer>
      <div class="ms-auto flex items-center gap-1">
        <UChatPromptSubmit
          :status="status"
          :disabled="disabled || (!input.trim() && status !== 'error')"
          color="primary"
          size="sm"
          data-testid="chat-submit"
          @stop="emit('stop')"
          @reload="emit('reload')"
        />
      </div>
    </template>
  </UChatPrompt>
</template>
