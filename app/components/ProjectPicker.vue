<script setup lang="ts">
import type { ProjectColor } from '#shared/types'

const { t } = useI18n()

const model = defineModel<string | null>({ default: null })
defineProps<{ size?: 'xs' | 'sm' | 'md' }>()
const { projects, createProject } = useProjects()

interface Item { label: string, value: string | null, color?: ProjectColor }

const items = computed<Item[]>(() => [
  { label: t('common.none'), value: null },
  ...projects.value.map(p => ({ label: p.name, value: p.id, color: p.color }))
])

async function onCreate(name: string) {
  const project = await createProject(name)
  model.value = project.id
}
</script>

<template>
  <USelectMenu
    v-model="model"
    :items="items"
    value-key="value"
    :placeholder="$t('common.projectLabel')"
    create-item
    :size="size ?? 'sm'"
    variant="ghost"
    class="min-w-40"
    @create="onCreate"
  >
    <template #item-leading="{ item }">
      <span class="size-2 rounded-full" :class="(item as Item).color ? COLOR_CLASSES[(item as Item).color!].dot : 'bg-transparent ring ring-default'" />
    </template>
  </USelectMenu>
</template>
