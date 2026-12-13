<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'

defineProps<{ collapsed?: boolean }>()

const { primary, mode } = useTheme()
const { user, clear } = useUserSession()

const items = computed<DropdownMenuItem[][]>(() => [[{
  type: 'label',
  label: user.value?.name ?? ''
}], [{
  label: '모드',
  icon: 'i-lucide-sun-moon',
  children: COLOR_MODES.map(item => ({
    label: item.label,
    icon: item.icon,
    type: 'checkbox' as const,
    checked: mode.value === item.value,
    onSelect(event: Event) {
      event.preventDefault()
      mode.value = item.value
    }
  }))
}, {
  label: '강조색',
  icon: 'i-lucide-palette',
  slot: 'accent' as const,
  children: (Object.keys(PRIMARY_COLORS) as PrimaryColor[]).map(color => ({
    label: color,
    slot: 'swatch' as const,
    swatch: PRIMARY_COLORS[color],
    type: 'checkbox' as const,
    checked: primary.value === color,
    onSelect(event: Event) {
      event.preventDefault()
      primary.value = color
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

    <template #accent-trailing>
      <span class="block size-2.5 shrink-0 rounded-full" :class="PRIMARY_COLORS[primary]" />
    </template>
    <template #swatch-leading="{ item }">
      <span class="ms-0.5 block size-2.5 shrink-0 self-center rounded-full" :class="(item as { swatch: string }).swatch" />
    </template>
  </UDropdownMenu>
</template>
