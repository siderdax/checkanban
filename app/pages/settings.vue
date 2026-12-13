<script setup lang="ts">
import type { ApiToken } from '#shared/types'

useHead({ title: '설정 · Checkanban' })

const toast = useToast()
const { data: tokens, refresh } = useFetch<ApiToken[]>('/api/tokens', { default: () => [] })
const tokenName = ref('hermes')
const created = ref<string | null>(null)
const origin = ref('')
onMounted(() => { origin.value = window.location.origin })

async function createToken() {
  const result = await $fetch<{ token: string }>('/api/tokens', { method: 'POST', body: { name: tokenName.value || 'token' } })
  created.value = result.token
  await refresh()
}

async function revoke(id: string) {
  await $fetch(`/api/tokens/${id}`, { method: 'DELETE' })
  await refresh()
}

async function copy(text: string) {
  await navigator.clipboard.writeText(text)
  toast.add({ title: '복사됨', icon: 'i-lucide-clipboard-check', color: 'neutral' })
}

const mcpConfig = computed(() => JSON.stringify({
  mcpServers: {
    checkanban: {
      url: `${origin.value}/mcp`,
      headers: { Authorization: `Bearer ${created.value ?? '<token>'}` }
    }
  }
}, null, 2))
</script>

<template>
  <UDashboardPanel id="settings">
    <template #header>
      <UDashboardNavbar title="설정">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <div class="mx-auto w-full max-w-2xl space-y-8">
        <section class="space-y-3">
          <h2 class="text-sm font-extrabold">API 토큰 · MCP</h2>
          <form class="flex gap-2" @submit.prevent="createToken">
            <UInput v-model="tokenName" placeholder="이름" class="flex-1" />
            <UButton type="submit" label="토큰 발급" icon="i-lucide-key-round" />
          </form>

          <UAlert v-if="created" color="warning" variant="subtle" icon="i-lucide-key-round" title="한 번만 표시됩니다">
            <template #description>
              <div class="mt-1 flex items-center gap-2">
                <code class="min-w-0 flex-1 truncate font-mono text-xs">{{ created }}</code>
                <UButton icon="i-lucide-copy" size="xs" color="neutral" variant="outline" square aria-label="복사" @click="copy(created!)" />
              </div>
            </template>
          </UAlert>

          <ul v-if="tokens?.length" class="divide-y divide-default rounded-lg border border-default">
            <li v-for="token in tokens" :key="token.id" class="flex items-center gap-3 px-3 py-2 text-sm">
              <span class="font-bold">{{ token.name }}</span>
              <code class="font-mono text-xs text-muted">{{ token.prefix }}…</code>
              <span class="ms-auto text-xs text-dimmed">{{ token.lastUsedAt ? relativeTime(token.lastUsedAt) : '미사용' }}</span>
              <UButton icon="i-lucide-trash-2" color="neutral" variant="ghost" size="xs" square aria-label="폐기" @click="revoke(token.id)" />
            </li>
          </ul>

          <div class="relative">
            <pre class="overflow-x-auto rounded-lg bg-elevated p-3 font-mono text-xs">{{ mcpConfig }}</pre>
            <UButton icon="i-lucide-copy" size="xs" color="neutral" variant="ghost" square aria-label="복사" class="absolute right-2 top-2" @click="copy(mcpConfig)" />
          </div>
        </section>

        <section class="space-y-3">
          <h2 class="text-sm font-extrabold">데이터</h2>
          <UButton label="JSON 내보내기" icon="i-lucide-download" color="neutral" variant="outline" to="/api/export" external />
        </section>
      </div>
    </template>
  </UDashboardPanel>
</template>
