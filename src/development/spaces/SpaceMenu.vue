<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { Check, CircleX, Plus, Search, Settings2, UserRound, UsersRound } from 'lucide-vue-next'
import { useSpaces } from './store'

const emit = defineEmits<{ choose: [id: string] }>()
const d = useSpaces()
const input = ref<HTMLInputElement>()
const list = ref<HTMLElement>()
const search = ref('')
const query = computed(() => search.value.trim().toLowerCase())
const groups = computed(() => {
  const matches = d.mine.flatMap(space => {
    const start = space.name.toLowerCase().indexOf(query.value)
    if (start < 0) return []
    const end = start + query.value.length
    return [{
      space, before: space.name.slice(0, start), match: space.name.slice(start, end), after: space.name.slice(end),
    }]
  })
  return [
    { label: '个人空间', rows: matches.filter(row => row.space.personal) },
    { label: '团队空间', rows: matches.filter(row => !row.space.personal) },
  ].filter(group => group.rows.length)
})

function clear() {
  search.value = ''
  input.value?.focus()
}
function navigate(event: KeyboardEvent) {
  if (event.isComposing) return
  if (event.key === 'Escape' && search.value) {
    event.preventDefault()
    event.stopPropagation()
    clear()
    return
  }
  if (event.key === 'Enter' && event.target === input.value) {
    event.preventDefault()
    list.value?.querySelector<HTMLButtonElement>('.switch')?.click()
    return
  }
  if (!['ArrowUp', 'ArrowDown'].includes(event.key) || !list.value || !input.value) return
  event.preventDefault()
  const stops = [input.value, ...list.value.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')]
  const index = stops.findIndex(el => el === event.target)
  stops[(index + (event.key === 'ArrowDown' ? 1 : -1) + stops.length) % stops.length]?.focus()
}
watch(query, () => list.value?.querySelector('.options')?.scrollTo(0, 0))
onMounted(() => {
  if (matchMedia('(pointer:fine)').matches) input.value?.focus({ preventScroll: true })
})
</script>

<template>
  <div class="picker" @keydown="navigate">
    <div class="search">
      <Search :size="15"/>
      <input ref="input" v-model="search" aria-label="搜索开发空间" placeholder="搜索开发空间" autocomplete="off"/>
      <button v-if="search" aria-label="清空搜索" @click="clear"><CircleX :size="15"/></button>
    </div>
    <div ref="list" class="menu" role="menu" aria-label="开发空间列表">
      <div class="options">
        <section v-for="group in groups" :key="group.label" role="group" :aria-label="group.label">
          <div class="label">{{ group.label }} <span>{{ group.rows.length }}</span></div>
          <button v-for="row in group.rows" :key="row.space.id" class="switch" role="menuitem" :aria-current="row.space.id === d.current.id"
            :aria-label="row.space.name" :aria-description="row.space.members.length + ' 位成员'"
            :title="row.space.name" @click="emit('choose', row.space.id)">
            <component :is="row.space.personal ? UserRound : UsersRound" :size="16"/>
            <span class="name">{{ row.before }}<mark v-if="row.match">{{ row.match }}</mark>{{ row.after }}</span>
            <span class="count">{{ row.space.members.length }} 人</span>
            <span class="tick"><Check v-if="row.space.id === d.current.id" :size="16"/></span>
          </button>
        </section>
        <div v-if="!groups.length" class="empty" role="status">未找到匹配的空间</div>
      </div>
      <div class="actions">
        <button v-if="d.developerCreation" role="menuitem" aria-label="新建开发空间" @click="emit('choose', 'create')"><Plus :size="15"/>新建空间</button>
        <button role="menuitem" aria-label="管理开发空间" @click="emit('choose', 'manage')"><Settings2 :size="15"/>管理空间</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.picker,.menu { display:flex; flex-direction:column; min-height:0; gap:6px }
button,.search,.actions,.label { display:flex; align-items:center }
button { border-radius:7px; justify-content:center; gap:7px; min-height:36px }
.search { flex:none; height:34px; margin:0 2px; padding:0 9px; gap:8px; border-radius:8px; color:var(--rail-muted); background:var(--rail-hover) }
.search:focus-within { box-shadow:inset 0 0 0 1px #bbcbe7; background:var(--rail-bg) }
.search input { flex:1; min-width:0; height:100%; outline:none; color:var(--rail-ink) }
.search input::placeholder { color:var(--rail-muted) }
.search button { width:28px; min-height:28px; margin-right:-6px }
.options { max-height:320px; overflow:auto; overscroll-behavior:contain }
.label { padding:0 9px; gap:6px; height:26px; font-weight:500; font-size:12px; color:var(--rail-muted) }
.label span { font-size:11px; font-weight:400 }
section + section { border-top:1px solid var(--rail-line); margin-top:5px; padding-top:5px }
.switch { width:100%; padding:0 8px; gap:9px; color:var(--rail-icon) }
.switch + .switch { margin-top:2px }
.name { flex:1; text-align:left; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:var(--rail-ink) }
mark { background:var(--rail-avatar); color:var(--rail-accent); font-weight:600 }
.count { font-size:12px; white-space:nowrap; color:var(--rail-muted) }
.tick { width:16px; flex:none; display:flex }
.switch:hover,.search button:hover,.actions button:hover { background:var(--rail-hover) }
.switch[aria-current=true] { background:var(--rail-selected); color:var(--rail-accent) }
.switch[aria-current=true] .name { color:inherit; font-weight:600 }
.actions button:hover { color:var(--rail-accent) }
.empty { text-align:center; color:var(--rail-muted); padding:28px 0 }
.actions { flex:none; border-top:1px solid var(--rail-line); margin:0 -8px; padding:4px 8px 0 }
.actions button { flex:1 }
.actions::before { content:''; order:1; width:1px; height:15px; background:var(--rail-line) }
.actions button:last-child { order:2 }
@media (pointer:coarse) {
  button,.search,.search button { min-height:44px }
  .search button { width:44px }
  .search input { font-size:16px }
}
</style>
