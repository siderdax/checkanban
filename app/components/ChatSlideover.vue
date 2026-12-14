<script setup lang="ts">
const { open, sessionKey } = useChatPanel()
</script>

<template>
  <USlideover
    v-model:open="open"
    side="right"
    :title="$t('chat.title')"
    :description="$t('chat.description')"
    :ui="{ content: 'sm:max-w-2xl bg-default/73 dark:bg-elevated/76 [--glass-filter:blur(7.8px)_saturate(1.5)]', header: 'min-h-14 pt-5 pb-3 sm:px-5', body: 'p-0 sm:p-0 flex flex-col min-h-0' }"
  >
    <template #body>
      <ClientOnly>
        <ChatPanel :key="sessionKey" />
      </ClientOnly>
    </template>
  </USlideover>
</template>
