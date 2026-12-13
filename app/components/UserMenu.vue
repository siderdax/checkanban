<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'

defineProps<{ collapsed?: boolean }>()

const colorMode = useColorMode()
const { user, clear } = useUserSession()

const items = computed<DropdownMenuItem[][]>(() => [[{
  type: 'label',
  label: user.value?.name ?? ''
}], [{
  label: '테마',
  icon: 'i-lucide-sun-moon',
  children: (['light', 'dark', 'system'] as const).map(mode => ({
    label: mode === 'light' ? '라이트' : mode === 'dark' ? '다크' : '시스템',
    icon: mode === 'light' ? 'i-lucide-sun' : mode === 'dark' ? 'i-lucide-moon' : 'i-lucide-monitor',
    type: 'checkbox' as const,
    checked: colorMode.preference === mode,
    onSelect(event: Event) {
      event.preventDefault()
      colorMode.preference = mode
    }
  }))
}, {
  label: '설정',
  icon: 'i-lucide-settings',
  to: '/settings'
}], [{
  label: '로그아웃',
  icon: 'i-lucide-log-out',
  async onSelect() {
    await clear()
    await navigateTo('/login')
  }
}]])
</script>

<template>
  <UDropdownMenu
    :items="items"
    :content="{ align: 'center', collisionPadding: 12 }"
    :ui="{ content: collapsed ? 'w-48' : 'w-(--reka-dropdown-menu-trigger-width)' }"
  >
    <UButton
      :avatar="{ text: (user?.name ?? '?').slice(0, 1), alt: user?.name }"
      :label="collapsed ? undefined : user?.name"
      :trailing-icon="collapsed ? undefined : 'i-lucide-chevrons-up-down'"
      color="neutral"
      variant="ghost"
      block
      :square="collapsed"
      class="data-[state=open]:bg-elevated"
      :ui="{ trailingIcon: 'text-dimmed' }"
      data-testid="user-menu"
    />
  </UDropdownMenu>
</template>
