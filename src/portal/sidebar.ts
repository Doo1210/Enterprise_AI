import { computed, reactive, shallowRef, watch, type ComputedRef } from 'vue'
import type { LucideIcon } from 'lucide-vue-next'

export interface NavEntry {
  id: string
  name: string
  icon: LucideIcon
}

interface Preferences { ids: string[], limit: number, removed: string[] }

function load(key: string, legacyKey: string, limit: number): Preferences {
  try {
    const pref = JSON.parse(localStorage.getItem(key) ?? localStorage.getItem(legacyKey) ?? 'null')
    if (Array.isArray(pref?.ids) && Number.isInteger(pref.limit) && pref.limit >= 0) {
      return { ids: pref.ids, limit: pref.limit, removed: Array.isArray(pref.removed) ? pref.removed : [] }
    }
  } catch { /* Storage may be disabled in a private window. */ }
  return { ids: [], limit, removed: [] }
}

export function createNavList(title: '智能体' | '工作台', catalog: ComputedRef<NavEntry[]>, defaultLimit: number, memberId: ComputedRef<string>, fixedId?: string) {
  const legacyKey = 'enterpriseai.portal.sidebar.' + title
  const key = computed(() => legacyKey + '.' + memberId.value)
  const preferences = shallowRef(load(key.value, legacyKey, defaultLimit))
  watch(key, next => { preferences.value = load(next, legacyKey, defaultLimit) }, { flush: 'sync' })
  const removed = computed(() => catalog.value.filter(item =>
    item.id !== fixedId && preferences.value.removed.includes(item.id)))
  // Resolve IDs against the current catalog, including newly granted workbenches.
  const entries = computed(() => {
    const remaining = new Map(catalog.value.map(entry => [entry.id, entry]))
    for (const item of removed.value) remaining.delete(item.id)
    const ordered: NavEntry[] = []
    for (const id of [fixedId, ...preferences.value.ids]) {
      if (!id) continue
      const entry = remaining.get(id)
      if (entry) ordered.push(entry)
      remaining.delete(id)
    }
    return ordered.concat([...remaining.values()])
  })
  const configuredLimit = computed(() => Math.max(fixedId ? 1 : 0, preferences.value.limit))
  const limit = computed(() => Math.min(entries.value.length, configuredLimit.value))
  const visible = computed(() => entries.value.slice(0, limit.value))
  const more = computed(() => entries.value.slice(limit.value))
  function save(ids: string[], count: number, removedIds: string[]) {
    const available = new Set(catalog.value.map(item => item.id))
    const unavailable = preferences.value.removed.filter(id => !available.has(id))
    const removed = [...unavailable, ...removedIds].filter(id => id !== fixedId)
    preferences.value = { ids, removed, limit: Math.max(fixedId ? 1 : 0, count) }
    try { localStorage.setItem(key.value, JSON.stringify(preferences.value)) } catch { /* Keep in memory. */ }
  }
  function addToSidebar(id: string) {
    if (!removed.value.some(item => item.id === id)) return false
    const ids = entries.value.map(item => item.id)
    const count = Math.max(configuredLimit.value, fixedId ? 2 : 1)
    ids.splice(count - 1, 0, id)
    save(ids, count, removed.value.filter(item => item.id !== id).map(item => item.id))
    return true
  }
  return reactive({ addToSidebar, title, fixedId, defaultLimit, configuredLimit, catalog, entries, removed, limit, visible, more, save })
}
export type NavList = ReturnType<typeof createNavList>
