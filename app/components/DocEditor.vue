<script setup lang="ts">
import type { EditorSuggestionMenuItem, EditorToolbarItem } from '@nuxt/ui'

const model = defineModel<string>({ default: '' })
defineProps<{ placeholder?: string }>()

const bubbleItems: EditorToolbarItem[][] = [[
  { kind: 'heading', level: 2, icon: 'i-lucide-heading-2', tooltip: { text: '제목 2' } },
  { kind: 'heading', level: 3, icon: 'i-lucide-heading-3', tooltip: { text: '제목 3' } }
], [
  { kind: 'mark', mark: 'bold', icon: 'i-lucide-bold', tooltip: { text: '굵게' } },
  { kind: 'mark', mark: 'italic', icon: 'i-lucide-italic', tooltip: { text: '기울임' } },
  { kind: 'mark', mark: 'strike', icon: 'i-lucide-strikethrough', tooltip: { text: '취소선' } },
  { kind: 'mark', mark: 'code', icon: 'i-lucide-code', tooltip: { text: '코드' } }
], [
  { kind: 'bulletList', icon: 'i-lucide-list', tooltip: { text: '목록' } },
  { kind: 'orderedList', icon: 'i-lucide-list-ordered', tooltip: { text: '번호 목록' } },
  { kind: 'blockquote', icon: 'i-lucide-text-quote', tooltip: { text: '인용' } }
]]

const slashItems: EditorSuggestionMenuItem[][] = [[
  { type: 'label', label: '텍스트' },
  { kind: 'paragraph', label: '본문', icon: 'i-lucide-type' },
  { kind: 'heading', level: 2, label: '제목 2', icon: 'i-lucide-heading-2' },
  { kind: 'heading', level: 3, label: '제목 3', icon: 'i-lucide-heading-3' }
], [
  { type: 'label', label: '목록' },
  { kind: 'bulletList', label: '글머리 목록', icon: 'i-lucide-list' },
  { kind: 'orderedList', label: '번호 목록', icon: 'i-lucide-list-ordered' }
], [
  { type: 'label', label: '삽입' },
  { kind: 'blockquote', label: '인용', icon: 'i-lucide-text-quote' },
  { kind: 'codeBlock', label: '코드 블록', icon: 'i-lucide-square-code' },
  { kind: 'horizontalRule', label: '구분선', icon: 'i-lucide-separator-horizontal' }
]]
</script>

<template>
  <UEditor
    v-slot="{ editor }"
    v-model="model"
    content-type="markdown"
    :placeholder="{ placeholder: placeholder ?? '/ 로 블록 추가', mode: 'firstLine' }"
    :image="false"
    :mention="false"
    class="doc-editor min-h-40 w-full"
    :ui="{ base: 'px-0 sm:px-0' }"
    data-testid="doc-editor"
  >
    <UEditorToolbar :editor="editor" :items="bubbleItems" layout="bubble" />
    <UEditorSuggestionMenu :editor="editor" :items="slashItems" />
  </UEditor>
</template>
