<script setup lang="ts">
import { STATUS_META, type Activity, type TaskStatus } from '#shared/types'

const props = defineProps<{ activities: Activity[] }>()
const open = ref(false)

function describe(a: Activity): string {
  const status = (v: string | null) => v && v in STATUS_META ? STATUS_META[v as TaskStatus].label : (v ?? '—')
  switch (a.kind) {
    case 'created': return '생성'
    case 'status': return a.fromValue ? `${status(a.fromValue)} → ${status(a.toValue)}` : status(a.toValue)
    case 'progress': return `진행률 ${a.fromValue ?? '—'} → ${a.toValue ?? '—'}%`
    case 'summary': return '수행내역 수정'
    case 'title': return '제목 변경'
    case 'body': return '본문 수정'
    case 'due': return `마감일 ${a.toValue ?? '삭제'}`
    case 'project': return `프로젝트 ${a.toValue ?? '없음'}`
    default: return a.kind
  }
}

const shown = computed(() => open.value ? props.activities : props.activities.slice(0, 0))
</script>

<template>
  <section v-if="activities.length">
    <button type="button" class="flex items-center gap-1.5 text-xs font-bold text-muted hover:text-default" @click="open = !open">
      <UIcon :name="open ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'" class="size-3.5" />
      기록 {{ activities.length }}
    </button>
    <ul v-if="open" class="mt-2 space-y-1 border-l border-default pl-3">
      <li v-for="a in shown" :key="a.id" class="flex gap-3 text-xs">
        <span class="w-24 shrink-0 text-dimmed tabular-nums">{{ a.day.slice(5) }} {{ timeOfDay(a.createdAt) }}</span>
        <span class="text-muted">{{ describe(a) }}</span>
      </li>
    </ul>
  </section>
</template>
