<script setup lang="ts">
const { open, sessionKey } = useChatPanel()
</script>

<template>
  <USlideover
    v-model:open="open"
    side="right"
    title="에이전트"
    description="업무 관리 에이전트"
    :ui="{ content: 'sm:max-w-2xl', header: 'min-h-12 py-2 sm:px-4', body: 'p-0 sm:p-0 flex flex-col min-h-0' }"
  >
    <template #body>
      <ClientOnly>
        <ChatPanel :key="sessionKey" />
      </ClientOnly>
    </template>
  </USlideover>
</template>
