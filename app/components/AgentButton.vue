<script setup lang="ts">
// The one floating action: opens the agent chat (also `a`, or ⌘K)
const { open, openChat } = useChatPanel()
</script>

<template>
  <UButton
    icon="i-lucide-bot"
    size="xl"
    square
    class="fixed right-6 bottom-6 z-30 rounded-full p-3 shadow-lg"
    :class="{ invisible: open }"
    :ui="{ leadingIcon: 'size-6' }"
    :aria-label="$t('nav.agent')"
    aria-haspopup="dialog"
    data-testid="chat-fab"
    @click="openChat()"
  />
</template>
