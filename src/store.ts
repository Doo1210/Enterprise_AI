import { useApplicationAccess } from './business/stores/applicationAccess'
import { useStartup } from './portal/startup'
import { computed, inject, reactive, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { usePlatformStore, type User } from './business/stores/platform'
import { useOrganizationAdminStore } from './business/stores/organizationAdmin'
import { useSpaces } from './development/spaces/store'
import { entryKey, platforms, recent } from './navigation'

export const useShell = defineStore('shell', () => {
  const entry = inject(entryKey)!
  const platform = entry.id
  const title = platforms.find(p => p.id === platform)!.title
  const store = usePlatformStore()
  const organization = useOrganizationAdminStore()
  function platformsFor(member: User) {
    return platforms.filter(item => item.id === 'portal' ||
      (item.id === 'studio' ? organization.developmentAccessFor(member) : organization.adminAccessFor(member)))
  }
  const available = computed(() => platformsFor(store.currentUser))
  const allowed = computed(() => available.value.some(item => item.id === platform))
  const startup = platform === 'portal' ? useStartup() : undefined
  const home = computed(() => {
    if (!allowed.value) return '/access'
    return startup?.selected.path ?? '/' + (entry.homeId ?? entry.groups[0].items[0].id)
  })
  const logos = computed(() => organization.appearance)
  const identity = computed(() => entry.identity)
  const user = computed(() => {
    const { name, initials, loginName, id } = store.currentUser
    return { name, initials, loginName: loginName || id }
  })
  const compact = ref(startup?.preference.compact ?? false)
  async function enterPortal() {
    if (!startup) return
    compact.value = startup.preference.compact
    await startup.prepare()
  }
  const mobileOpen = ref(false)
  const spaces = platform === 'studio' ? useSpaces() : undefined
  const space = computed(()=>spaces?.current.name ?? '')
  const spaceId = computed(()=>spaces?.current.id ?? '')
  const folded = reactive(new Set<string>())
  const sessions = ref<{ id: string; title: string }[]>([])
  const readKey = computed(() => 'enterpriseai.read.' + platform + '.' + store.currentUser.id)
  const readIds = ref(new Set<string>())
  watch(readKey, key => {
    try { readIds.value = new Set<string>(JSON.parse(sessionStorage.getItem(key) || '[]')) }
    catch { readIds.value = new Set() }
  }, { immediate: true, flush: 'sync' })
  const applications=useApplicationAccess()
  const notices = computed(() => allowed.value ? [...applications.notices(platform),...entry.notices].map(item => ({
    ...item, read: item.read || readIds.value.has(item.id),
  })).sort((a,b) => b.time - a.time) : [])
  const unreadCount = computed(() => notices.value.filter(item => !item.read).length)
  function markRead(id?: string) {
    for (const item of notices.value) {
      if (!item.read && (!id || id === item.id)) readIds.value.add(item.id)
    }
    try { sessionStorage.setItem(readKey.value, JSON.stringify([...readIds.value])) } catch { /* memory only */ }
  }
  const groups = computed(() => {
    if (!allowed.value) return []
    if (!sessions.value.length) return entry.groups
    return [...entry.groups, { title: '最近会话', items: sessions.value.map(c => recent(c.id, c.title)) }]
  })
  const links = computed(() => groups.value.flatMap(group =>
    group.items.map(item => ({
      ...item, platform, area: title, group: group.title, path: '/' + item.id,
    }))
  ))
  function toggleGroup(key: string) {
    if (folded.has(key)) folded.delete(key)
    else folded.add(key)
  }
  return { platform, title, logos, identity, user, platformsFor, available, allowed, home, enterPortal, compact, mobileOpen, folded, sessions, space, spaceId, notices, unreadCount, markRead, groups, links, toggleGroup }
})
