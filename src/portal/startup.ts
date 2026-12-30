import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { Clock, FolderOpen, LayoutGrid, Library } from 'lucide-vue-next'
import { link } from '@/navigation'
import { usePlatformStore } from '@/business/stores/platform'
import { workAgent } from './catalog'
import { usePortal } from './store'

export const portalMenus = [
  link('apps', '应用探索', LayoutGrid),
  link('resources', '资源中心', Library),
  link('files', '工作空间', FolderOpen),
  link('work/automations', '自动化任务', Clock),
]

const fallback = '/work/chat'
export const useStartup = defineStore('startup', () => {
  const platform = usePlatformStore()
  const key = computed(() => 'enterpriseai.portal.startup.v1.' + platform.currentUser.id)
  const preference = ref({ path: fallback, compact: false })
  watch(key, storageKey => {
    let saved
    try { saved = JSON.parse(localStorage.getItem(storageKey) || 'null') } catch { /* Use defaults */ }
    preference.value = {
      path: typeof saved?.path === 'string' ? saved.path : fallback,
      compact: saved?.compact === true,
    }
  }, { immediate: true, flush: 'sync' })

  const portal = usePortal()
  async function prepare() {
    const { connectDirectories } = await import('./migration')
    connectDirectories(portal)
  }
  const groups = computed(() => [
    { title: '基础菜单', items: portalMenus.map(m => ({ name: m.title, icon: m.icon, path: '/' + m.id })) },
    { title: '智能体', items: portal.agentNav.visible.map(a => ({
      name: a.name, icon: a.icon, path: a.id === portal.defaultId ? fallback :
        fallback + '?assistant=' + encodeURIComponent(workAgent(a.id)),
    })) },
    { title: '工作台', items: portal.boardNav.visible.map(b => ({
      name: b.name, icon: b.icon, path: portal.boardPath(b.id),
    })) },
  ])
  // Only resolve saved destinations against the current member's available menu.
  const selected = computed(() => groups.value.flatMap(g => g.items)
    .find(item => item.path === preference.value.path) ?? groups.value[1].items[0])
  function save(change: Partial<typeof preference.value>) {
    const next = { ...preference.value, ...change }
    try { localStorage.setItem(key.value, JSON.stringify(next)) } catch { return false }
    preference.value = next
    return true
  }
  return { groups, selected, preference, prepare, save }
})
