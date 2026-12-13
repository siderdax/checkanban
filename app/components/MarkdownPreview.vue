<script setup lang="ts">
import { marked } from 'marked'
import DOMPurify from 'dompurify'

const props = defineProps<{ value: string }>()

const html = computed(() => {
  if (!import.meta.client || !props.value) return ''
  const raw = marked.parse(props.value, { async: false }) as string
  return DOMPurify.sanitize(raw)
})
</script>

<template>
  <ClientOnly>
    <div class="markdown-body" v-html="html" />
    <template #fallback>
      <pre class="whitespace-pre-wrap text-sm leading-7">{{ value }}</pre>
    </template>
  </ClientOnly>
</template>
