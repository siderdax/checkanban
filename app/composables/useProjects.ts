import type { Project } from '#shared/types'

export function useProjects() {
  const request = useFetch<Project[]>('/api/projects', {
    key: 'projects',
    default: () => []
  })
  const { data, refresh, status } = request

  const projects = computed(() => data.value ?? [])
  const byId = computed(() => new Map(projects.value.map(project => [project.id, project])))

  function projectOf(id: string | null | undefined) {
    return id ? byId.value.get(id) ?? null : null
  }

  async function createProject(name: string) {
    const project = await $fetch<Project>('/api/projects', { method: 'POST', body: { name } })
    await refresh()
    return project
  }

  return { projects, projectOf, refresh, status, createProject, request }
}
