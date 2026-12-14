<script setup lang="ts">
import { PROJECT_COLORS, type Project, type ProjectColor } from '#shared/types'

// One dialog for both: no `project` creates, a `project` edits it
const props = defineProps<{ project?: Project | null }>()
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ saved: [] }>()

const { t } = useI18n()
const toast = useToast()

const name = ref('')
const color = ref<ProjectColor>('blue')
const visible = ref(true)
const saving = ref(false)

// Each opening starts from the project (or a fresh colour), not from what the last one left behind
watch(open, (value) => {
  if (!value) return
  name.value = props.project?.name ?? ''
  color.value = props.project?.color ?? nextColor()
  visible.value = !(props.project?.hidden ?? false)
})

const { projects } = useProjects()

/** The first palette colour no project wears yet, for a new project to start on */
function nextColor(): ProjectColor {
  const used = new Set(projects.value.map(project => project.color))
  return PROJECT_COLORS.find(candidate => candidate !== 'neutral' && candidate !== 'stone' && !used.has(candidate)) ?? 'blue'
}

const editing = computed(() => Boolean(props.project))
const duplicate = computed(() => {
  const wanted = name.value.trim().toLowerCase()
  return Boolean(wanted) && projects.value.some(project => project.id !== props.project?.id && project.name.toLowerCase() === wanted)
})
const canSave = computed(() => Boolean(name.value.trim()) && !duplicate.value && !saving.value)

async function save() {
  if (!canSave.value) return
  saving.value = true
  try {
    const body = { name: name.value.trim(), color: color.value, hidden: !visible.value }
    if (props.project) {
      await $fetch(`/api/projects/${props.project.id}`, { method: 'PATCH', body })
    } else {
      const created = await $fetch<Project>('/api/projects', { method: 'POST', body: { name: body.name, color: body.color } })
      if (!visible.value) await $fetch(`/api/projects/${created.id}`, { method: 'PATCH', body: { hidden: true } })
    }
    open.value = false
    emit('saved')
  } catch (error) {
    toast.add({ title: t('common.saveFailed'), description: errorMessage(error), color: 'error' })
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UModal v-model:open="open" :title="editing ? $t('projects.edit') : $t('projects.add')" :ui="{ footer: 'justify-end' }">
    <template #body>
      <form class="space-y-5" @submit.prevent="save">
        <div class="flex items-center gap-3">
          <span class="size-8 shrink-0 rounded-full ring-2 ring-default" :class="COLOR_CLASSES[color].dot" />
          <UInput
            v-model="name"
            :color="duplicate ? 'error' : undefined"
            :placeholder="$t('projects.namePlaceholder')"
            :aria-label="$t('projects.name')"
            :maxlength="80"
            autofocus
            class="flex-1"
            data-testid="project-name"
          />
        </div>

        <p v-if="duplicate" class="-mt-3 text-xs text-error" data-testid="project-duplicate">{{ $t('projects.duplicate') }}</p>

        <div>
          <p class="mb-2 text-xs font-bold text-muted">{{ $t('projects.color') }}</p>
          <div class="grid grid-cols-10 gap-2" role="radiogroup" :aria-label="$t('projects.color')">
            <button
              v-for="option in PROJECT_COLORS"
              :key="option"
              type="button"
              role="radio"
              :aria-checked="color === option"
              :aria-label="$t(`projects.colorNames.${option}`)"
              :title="$t(`projects.colorNames.${option}`)"
              :data-testid="`project-color-${option}`"
              class="flex size-8 items-center justify-center rounded-full ring-offset-2 ring-offset-default transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              :class="[COLOR_CLASSES[option].dot, color === option ? 'ring-2 ring-(--ui-border-inverted)' : 'hover:scale-110']"
              @click="color = option"
            >
              <UIcon v-if="color === option" name="i-lucide-check" class="size-4 text-black/60" />
            </button>
          </div>
        </div>

        <USwitch v-model="visible" :label="$t('projects.showOnBoardSwitch')" />
        <button type="submit" class="hidden" />
      </form>
    </template>
    <template #footer>
      <UButton :label="$t('common.cancel')" color="neutral" variant="ghost" @click="open = false" />
      <UButton :label="editing ? $t('projects.save') : $t('common.add')" :loading="saving" :disabled="!canSave" data-testid="project-save" @click="save" />
    </template>
  </UModal>
</template>
