import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useShell } from '@/store'

export function useAdminSection() {
  const shell = useShell()
  const route = useRoute()
  return computed(() => {
    if (shell.platform !== 'admin') return
    const {name, matched, path} = route
    let canonical = matched[0]?.aliasOf?.path.split('/:')[0] ?? path
    if (name === 'admin-overview') canonical = '/overview'
    if (name === 'employee-management' || name === 'admin-employees') canonical = '/admin/runs'
    if (name === 'admin-connections' && route.query.resource) canonical = '/admin/' + route.query.resource
    for (const item of shell.links) {
      const page = (item.pages ?? [item]).find(p => canonical === '/' + p.id || canonical.startsWith('/' + p.id + '/'))
      if (page) return {item, page}
    }
  })
}
