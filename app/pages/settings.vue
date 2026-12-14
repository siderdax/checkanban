<script setup lang="ts">
const { preference } = useLanguage()
const { primary, mode } = useTheme()
import type { ApiToken } from '#shared/types'

const { t } = useI18n()

useHead({ title: () => `${t('nav.settings')} · Chickanban` })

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
  toast.add({ title: t('common.copied'), icon: 'i-lucide-clipboard-check', color: 'neutral' })
}

const mcpConfig = computed(() => JSON.stringify({
  mcpServers: {
    chickanban: {
      url: `${origin.value}/mcp`,
      headers: { Authorization: `Bearer ${created.value ?? '<token>'}` }
    }
  }
}, null, 2))
</script>

<template>
  <UDashboardPanel id="settings">
    <template #header>
      <UDashboardNavbar :title="$t('nav.settings')">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <div class="mx-auto w-full max-w-2xl space-y-8">
        <section class="space-y-3">
          <h2 class="text-sm font-extrabold">{{ $t('settings.display') }}</h2>
          <div class="flex flex-wrap items-center gap-x-6 gap-y-3">
            <!-- The mode preference lives in localStorage, unknown to the server render -->
            <ClientOnly>
              <UFieldGroup>
              <UButton
                v-for="item in COLOR_MODES"
                :key="item.value"
                :icon="item.icon"
                :label="$t(item.key)"
                color="neutral"
                :variant="mode === item.value ? 'solid' : 'outline'"
                size="sm"
                :data-testid="`mode-${item.value}`"
                @click="mode = item.value"
              />
              </UFieldGroup>
              <template #fallback>
                <USkeleton class="h-8 w-56" />
              </template>
            </ClientOnly>
            <UFieldGroup>
              <UButton
                v-for="item in LANGUAGE_OPTIONS"
                :key="item.value"
                :label="item.key ? $t(item.key) : item.label"
                color="neutral"
                :variant="preference === item.value ? 'solid' : 'outline'"
                size="sm"
                :data-testid="`language-${item.value}`"
                @click="preference = item.value"
              />
            </UFieldGroup>
            <div class="flex flex-wrap gap-1.5" role="radiogroup" :aria-label="$t('settings.accent')">
              <button
                v-for="(swatch, color) in PRIMARY_COLORS"
                :key="color"
                type="button"
                role="radio"
                :aria-checked="primary === color"
                :aria-label="color"
                :title="color"
                class="flex size-6 items-center justify-center rounded-full ring-offset-2 ring-offset-(--ui-bg) transition"
                :class="[swatch, primary === color ? 'ring-2 ring-(--ui-border-inverted)' : 'hover:scale-110']"
                :data-testid="`accent-${color}`"
                @click="primary = color"
              >
                <UIcon v-if="primary === color" name="i-lucide-check" class="size-3.5 text-white" />
              </button>
            </div>
          </div>
        </section>

        <USeparator />

        <section class="space-y-3">
          <h2 class="text-sm font-extrabold">{{ $t('settings.tokens') }}</h2>
          <form class="flex gap-2" @submit.prevent="createToken">
            <UInput v-model="tokenName" :placeholder="$t('settings.tokenName')" class="flex-1" />
            <UButton type="submit" :label="$t('settings.issueToken')" icon="i-lucide-key-round" />
          </form>

          <UAlert v-if="created" color="warning" variant="subtle" icon="i-lucide-key-round" :title="$t('settings.onceOnly')">
            <template #description>
              <div class="mt-1 flex items-center gap-2">
                <code class="min-w-0 flex-1 truncate font-mono text-xs">{{ created }}</code>
                <UButton icon="i-lucide-copy" size="xs" color="neutral" variant="outline" square :aria-label="$t('common.copy')" @click="copy(created!)" />
              </div>
            </template>
          </UAlert>

          <ul v-if="tokens?.length" class="divide-y divide-default rounded-lg border border-default">
            <li v-for="token in tokens" :key="token.id" class="flex items-center gap-3 px-3 py-2 text-sm">
              <span class="font-bold">{{ token.name }}</span>
              <code class="font-mono text-xs text-muted">{{ token.prefix }}…</code>
              <span class="ms-auto text-xs text-dimmed">{{ token.lastUsedAt ? relativeTime(token.lastUsedAt) : $t('settings.unused') }}</span>
              <UButton icon="i-lucide-trash-2" color="neutral" variant="ghost" size="xs" square :aria-label="$t('settings.revoke')" @click="revoke(token.id)" />
            </li>
          </ul>

          <div class="relative">
            <pre class="overflow-x-auto rounded-lg bg-elevated p-3 font-mono text-xs">{{ mcpConfig }}</pre>
            <UButton icon="i-lucide-copy" size="xs" color="neutral" variant="ghost" square :aria-label="$t('common.copy')" class="absolute right-2 top-2" @click="copy(mcpConfig)" />
          </div>
        </section>

        <section class="space-y-3">
          <h2 class="text-sm font-extrabold">{{ $t('settings.data') }}</h2>
          <UButton :label="$t('settings.exportJson')" icon="i-lucide-download" color="neutral" variant="outline" to="/api/export" external />
        </section>
      </div>
    </template>
  </UDashboardPanel>
</template>
