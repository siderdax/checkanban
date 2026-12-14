<script setup lang="ts">
import type { EditorSuggestionMenuItem, EditorToolbarItem } from '@nuxt/ui'

const model = defineModel<string>({ default: '' })
defineProps<{ placeholder?: string }>()
const { t } = useI18n()

const bubbleItems = computed<EditorToolbarItem[][]>(() => [[
  { kind: 'heading', level: 2, icon: 'i-lucide-heading-2', tooltip: { text: t('editor.heading2') } },
  { kind: 'heading', level: 3, icon: 'i-lucide-heading-3', tooltip: { text: t('editor.heading3') } }
], [
  { kind: 'mark', mark: 'bold', icon: 'i-lucide-bold', tooltip: { text: t('editor.bold') } },
  { kind: 'mark', mark: 'italic', icon: 'i-lucide-italic', tooltip: { text: t('editor.italic') } },
  { kind: 'mark', mark: 'strike', icon: 'i-lucide-strikethrough', tooltip: { text: t('editor.strike') } },
  { kind: 'mark', mark: 'code', icon: 'i-lucide-code', tooltip: { text: t('editor.code') } }
], [
  { kind: 'bulletList', icon: 'i-lucide-list', tooltip: { text: t('editor.list') } },
  { kind: 'orderedList', icon: 'i-lucide-list-ordered', tooltip: { text: t('editor.orderedList') } },
  { kind: 'blockquote', icon: 'i-lucide-text-quote', tooltip: { text: t('editor.quote') } }
]])

const slashItems = computed<EditorSuggestionMenuItem[][]>(() => [[
  { type: 'label', label: t('editor.groupText') },
  { kind: 'paragraph', label: t('editor.paragraph'), icon: 'i-lucide-type' },
  { kind: 'heading', level: 2, label: t('editor.heading2'), icon: 'i-lucide-heading-2' },
  { kind: 'heading', level: 3, label: t('editor.heading3'), icon: 'i-lucide-heading-3' }
], [
  { type: 'label', label: t('editor.list') },
  { kind: 'bulletList', label: t('editor.bulletList'), icon: 'i-lucide-list' },
  { kind: 'orderedList', label: t('editor.orderedList'), icon: 'i-lucide-list-ordered' }
], [
  { type: 'label', label: t('editor.groupInsert') },
  { kind: 'blockquote', label: t('editor.quote'), icon: 'i-lucide-text-quote' },
  { kind: 'codeBlock', label: t('editor.codeBlock'), icon: 'i-lucide-square-code' },
  { kind: 'horizontalRule', label: t('editor.divider'), icon: 'i-lucide-separator-horizontal' }
]])
</script>

<template>
  <UEditor
    v-slot="{ editor }"
    v-model="model"
    content-type="markdown"
    :placeholder="{ placeholder: placeholder ?? $t('editor.placeholder'), mode: 'firstLine' }"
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
