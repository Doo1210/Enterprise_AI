import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { demoStorage } from '@/business/demoStorage'
import { usePlatformStore, type Conversation } from '@/business/stores/platform'
import { conversationActivity } from '@/business/stores/conversationUi'
import { activityTime, reconcileConversationOrder } from '@/business/conversationOrder'
import { workspaceDirectoryKey } from '@/business/workspaceDirectory'

type Grouping = 'directory' | 'assistant'
interface Preferences {
  listCollapsed: boolean
  groupBy: Grouping | 'flat'
  sortBy: 'recent' | 'manual'
  archiveFilter: 'hide' | 'all' | 'archived'
  groupOrders: Record<Grouping, string[]>
  orders: Record<string, string[]>
  aliases: Record<string, string>
  removed: string[]
  collapsed: string[]
}

export interface HistoryRow {
  chat: Conversation
  assistant?: string
  directory?: string
  path?: string
  directoryIssue: string
  assistantIssue: string
  status: ReturnType<typeof conversationActivity>
  snippet?: string
}
export interface HistoryGroup {
  id: string
  label?: string
  original?: string
  issue?: string
  rows: HistoryRow[]
  members: HistoryRow[]
}
const normalize = (text = '') => text.normalize('NFKC').toLowerCase().trim().replace(/\s+/g, ' ')
function rankName(name: string, term: string) {
  if (name.startsWith(term)) return 0
  if (name.includes(term)) return 1
  let n = 0
  for (const c of name) if (term[n] === c) n++
  return n === term.length ? 2 : Infinity
}

function searchRow(row: HistoryRow, terms: string[], body: boolean, aliases: string[]) {
  const names = [row.chat.title, row.directory, row.assistant, ...aliases].map(normalize)
  const literal = [row.path, row.chat.id].map(normalize)
  const scores = terms.map(term => Math.min(...names.map(name => rankName(name, term)),
    literal.some(value => value.includes(term)) ? 3 : Infinity))
  let snippet: string | undefined
  if (body) {
    for (const message of row.chat.messages) {
      const text = normalize(message.text)
      const hits = terms.map(term => text.indexOf(term))
      if (!hits.every((index, i) => index >= 0 || Number.isFinite(scores[i]))) continue
      const first = Math.min(...hits.filter(index => index >= 0))
      if (!Number.isFinite(first)) continue
      const from = Math.max(0, first - 16)
      const line = message.text.trim().replace(/\s+/g, ' ')
      snippet = (from ? '…' : '') + line.slice(from, first + 60) + (first + 60 < line.length ? '…' : '')
      break
    }
  }
  const rank = Math.max(...scores)
  if (Number.isFinite(rank) || snippet) return { row: { ...row, snippet }, rank: Number.isFinite(rank) ? rank : 4 }
}

const directoryKey = (chat: Conversation) => 'directory:' + workspaceDirectoryKey(chat.directory ?? {})
const directoryPreviewSize = 5
export interface ConversationScope {
  assistantId?: string
  directory?: Conversation['directory']
}
export function useConversationList(scope?: () => ConversationScope | undefined) {
  const store = usePlatformStore()
  const assistantKey = (chat: Conversation) => 'assistant:' + store.resolveAssistantId(chat.assistantId)
  const route = useRoute()
  const owner = store.currentUser.id
  const key = (scope?.() ? 'portal-conversations:' : 'conversation-view:') + owner
  const prefs = reactive<Preferences>(JSON.parse(demoStorage.get(key) ?? 'null') ?? {
    listCollapsed: false, groupBy: 'directory', sortBy: 'recent', archiveFilter: 'hide', groupOrders: { directory: [], assistant: [] },
    aliases: {}, removed: [], collapsed: [], orders: {},
  })
  if (scope?.() && prefs.groupBy === 'assistant') prefs.groupBy = 'directory'
  watch(prefs, () => demoStorage.set(key, JSON.stringify(prefs)), { flush: 'sync' })
  const query = ref('')
  const term = computed(() => normalize(query.value))
  const searched = ref('')
  watch(term, (text, _, cleanup) => {
    searched.value = ''
    if (!text) return
    const timer = setTimeout(() => { searched.value = text }, 250)
    cleanup(() => clearTimeout(timer))
  })
  const currentId = computed(() => route.path.startsWith('/work/chat/') ? String(route.params.id) : undefined)
  // A record is allocated before the first send finishes routing. Only list it once a message exists.
  const history = computed(() => store.personalConversations.filter(chat => chat.messages.length > 0))
  const catalog = computed(() => {
    const filter = scope?.()
    const matches = (chat: Conversation) => {
      if (filter?.assistantId && store.resolveAssistantId(chat.assistantId) !== filter.assistantId) return false
      return !filter?.directory || workspaceDirectoryKey(chat.directory ?? {}) === workspaceDirectoryKey(filter.directory)
    }
    const chats = history.value.filter(matches)
    const assistants = new Map(store.visibleAssistants.map(item => [item.id, item.name]))
    const pastNames = new Map<string, string>()
    const pastPaths = new Map<string, NonNullable<Conversation['directoryLabel']>>()
    for (const chat of chats) {
      const name = chat.assistantLabel || chat.assistantConfiguration?.assistantName
      if (name) pastNames.set(chat.assistantId, name)
      if (chat.directoryLabel) pastPaths.set(directoryKey(chat), chat.directoryLabel)
    }
    const rows: HistoryRow[] = []
    const scopes = new Map<string, HistoryGroup>()
    function add(id: string, row: HistoryRow, original?: string, issue?: string) {
      let group = scopes.get(id)
      if (!group) {
        group = { id, label: prefs.aliases[id] || original, original, issue, rows: [], members: [] }
        scopes.set(id, group)
      }
      group.members.push(row)
    }
    const directories = new Map<string, ReturnType<typeof store.resolveConversationDirectory>>()
    const issues = new Map<string, string>()
    for (const chat of chats) {
      const dirKey = directoryKey(chat)
      if (!directories.has(dirKey)) directories.set(dirKey, store.resolveConversationDirectory(chat.directory))
      const dir = directories.get(dirKey)
      const directory = dir ?? chat.directoryLabel ?? pastPaths.get(dirKey)
      const assistant = assistants.get(store.resolveAssistantId(chat.assistantId)) ?? pastNames.get(chat.assistantId)
      if (!issues.has(chat.assistantId)) issues.set(chat.assistantId, store.conversationAssistantIssue(chat.assistantId))
      const row: HistoryRow = { chat, directory: directory?.label, path: directory?.path, assistant,
        assistantIssue: issues.get(chat.assistantId)!,
        directoryIssue: dir ? '' : store.conversationDirectoryIssue(chat.directory), status: conversationActivity(chat) }
      rows.push(row)
      add('flat', row)
      add(dirKey, row, row.directory, row.directoryIssue)
      add(assistantKey(chat), row, assistant, row.assistantIssue)
    }
    return { rows, scopes }
  })
  const orders = computed(() => {
    const result: Record<string, string[]> = {}
    for (const group of catalog.value.scopes.values()) {
      const chats = group.members.map(row => row.chat)
      result[group.id] = prefs.sortBy === 'manual' ? reconcileConversationOrder(chats, prefs.orders[group.id])
        : chats.map(chat => chat.id)
    }
    const flat = catalog.value.scopes.get('flat')
    if (flat) {
      for (const key of ['loose:directory', 'loose:assistant']) {
        result[key] = prefs.sortBy === 'manual'
          ? reconcileConversationOrder(flat.members.map(row => row.chat), prefs.orders[key]) : result.flat!
      }
    }
    return result
  })
  function sort(mode: Preferences['sortBy']) {
    if (prefs.sortBy === mode) return
    prefs.orders = mode === 'manual' ? orders.value : {}
    prefs.sortBy = mode
  }
  function place(chatId: string, before?: string) {
    if (prefs.sortBy !== 'manual') return
    const next = { ...orders.value }
    for (const [id, ids] of Object.entries(next)) {
      if (!ids.includes(chatId)) continue
      const others = ids.filter(item => item !== chatId)
      others.splice(before ? Math.max(0, others.indexOf(before)) : 0, 0, chatId)
      next[id] = others
    }
    prefs.orders = next
  }
  watch(() => history.value.map(chat => chat.id), (ids, previous) => {
    const current = currentId.value
    if (current && ids.includes(current) && !previous.includes(current)) place(current)
  })
  function pin(chat: Conversation) {
    if (chat.archived) return
    chat.pinned = !chat.pinned
    if (chat.pinned) place(chat.id)
  }
  function visible({ chat }: HistoryRow) {
    return prefs.archiveFilter === 'all' || !!chat.archived === (prefs.archiveFilter === 'archived')
  }
  const search = computed(() => {
    if (!term.value) return []
    const terms = term.value.split(' ')
    return catalog.value.rows.flatMap(row => {
      if (!visible(row)) return []
      const match = searchRow(row, terms, searched.value === term.value,
        [prefs.aliases[directoryKey(row.chat)], prefs.aliases[assistantKey(row.chat)]].filter(Boolean))
      return match ? [match] : []
    }).sort((a, b) => a.rank - b.rank).map(item => item.row)
  })
  const named = computed(() => {
    const mode = prefs.groupBy
    if (mode === 'flat') return []
    const saved = prefs.groupOrders[mode]
    const initial = mode === 'directory' ? 'directory:' + workspaceDirectoryKey({}) : 'assistant:' + store.preferredAssistantId
    const priority = (id: string) => saved.includes(id) ? saved.indexOf(id) : id === initial ? saved.length : Infinity
    return [...catalog.value.scopes.values()].filter(group => group.id.startsWith(mode + ':'))
      .sort((a, b) => (scope?.() && prefs.sortBy === 'recent'
        ? activityTime(b.members[0].chat) - activityTime(a.members[0].chat)
        : priority(a.id) - priority(b.id)) ||
        (a.members[0]?.path && mode === 'directory' ? a.members[0].path : a.label || '')
          .localeCompare(mode === 'directory' ? b.members[0]?.path ?? '' : b.label ?? '', 'zh-CN'))
  })
  function ordered(group: HistoryGroup) {
    const map = new Map(group.members.map(row => [row.chat.id, row]))
    return orders.value[group.id]!.map(id => map.get(id)!).filter(visible).sort((a, b) => Number(!!b.chat.pinned) - Number(!!a.chat.pinned))
  }
  const groups = computed<HistoryGroup[]>(() => {
    if (term.value) return search.value.length ? [{ id: 'search', rows: search.value.slice(0, 20), members: [] }] : []
    const flat = catalog.value.scopes.get('flat')
    if (!flat) return []
    if (prefs.groupBy === 'flat') {
      const rows = ordered(flat)
      return rows.length ? [{ ...flat, rows }] : []
    }
    const result: HistoryGroup[] = []
    const loose = new Set<string>()
    for (const group of named.value) {
      const rows = ordered(group)
      if (!rows.length) continue
      if (group.label && !prefs.removed.includes(group.id)) result.push({ ...group, rows })
      else rows.forEach(row => loose.add(row.chat.id))
    }
    if (loose.size) {
      const section = { ...flat, id: 'loose:' + prefs.groupBy }
      result.push({ ...section, rows: ordered(section).filter(row => loose.has(row.chat.id)) })
    }
    return result
  })
  // 目录标题控制整组显隐，组尾按钮只切换前五条与全部会话。
  const fullDirectories = reactive(new Set<string>())
  function setExpanded(id: string, open: boolean) {
    if (open === !prefs.collapsed.includes(id)) return
    prefs.collapsed = prefs.collapsed.filter(key => key !== id)
    if (!open) {
      prefs.collapsed.push(id)
      fullDirectories.delete(id)
    }
  }
  const display = computed(() => groups.value.map(group => {
    const extra = prefs.groupBy === 'directory' && group.label ? Math.max(0, group.rows.length - directoryPreviewSize) : 0
    const showAll = fullDirectories.has(group.id)
    return { ...group, expanded: !prefs.collapsed.includes(group.id), extra, showAll,
      shown: extra && !showAll ? group.rows.slice(0, directoryPreviewSize) : group.rows,
      toggleMore() {
        if (showAll) fullDirectories.delete(group.id)
        else fullDirectories.add(group.id)
      },
    }
  }))
  async function reveal(id: string) {
    await nextTick()
    const group = groups.value.find(group => group.rows.some(row => row.chat.id === id))
    if (!group) return
    if (group.label) {
      setExpanded(group.id, true)
      if (prefs.groupBy === 'directory' && group.rows.findIndex(row => row.chat.id === id) >= directoryPreviewSize) {
        fullDirectories.add(group.id)
      }
    }
    await nextTick()
    document.querySelector<HTMLElement>('[data-history-id="' + CSS.escape(id) + '"]')?.scrollIntoView({ block: 'nearest' })
  }
  // 应用平台切换单列表和目录分组时保留折叠状态，打开另一条会话时再定位到对应目录。
  const currentScope = computed(() => {
    const row = catalog.value.rows.find(item => item.chat.id === currentId.value)
    if (!row || !visible(row)) return
    if (scope?.()) return directoryKey(row.chat)
    return prefs.groupBy === 'flat' ? 'flat' : prefs.groupBy === 'assistant' ? assistantKey(row.chat) : directoryKey(row.chat)
  })
  watch([currentId, currentScope], ([id, scope]) => {
    if (id && scope && !term.value) void reveal(id)
  }, { immediate: true })
  return { prefs, query, term, currentId, orders, named, display, pin, place, sort, setExpanded, reveal,
    searching: computed(() => term.value !== searched.value), truncated: computed(() => search.value.length > 20) }
}

export function useHistoryClock() {
  const now = ref(Date.now())
  let clock: ReturnType<typeof setInterval>
  onMounted(() => { clock = setInterval(() => { now.value = Date.now() }, 30_000) })
  onBeforeUnmount(() => clearInterval(clock))
  return now
}

export function timeLabel(chat: Conversation | number, now: number, compact = false) {
  const time = typeof chat === 'number' ? chat : activityTime(chat)
  const seconds = Math.max(0, Math.floor((now - time) / 1000))
  if (seconds < 60) return '刚刚'
  if (seconds < 3600) return Math.floor(seconds / 60) + (compact ? '分' : '分钟')
  if (seconds < 86400) return Math.floor(seconds / 3600) + (compact ? '时' : '小时')
  if (seconds < 86400 * 30) return Math.floor(seconds / 86400) + '天'
  const date = new Date(time)
  return compact ? (date.getMonth() + 1) + '/' + date.getDate() : date.toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })
}
