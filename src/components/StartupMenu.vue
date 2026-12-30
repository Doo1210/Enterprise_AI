<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { Check, ChevronDown, ChevronRight, House, Search } from 'lucide-vue-next'
import { useStartup } from '@/portal/startup'

const startup = useStartup()
const trigger = ref<HTMLButtonElement>()
const panel = ref<HTMLElement>()
const picker = ref<HTMLButtonElement>()
const search = ref<HTMLInputElement>()
const expanded = ref(false)
const choosing = ref(false)
const query = ref('')
const failed = ref(false)
const groups = computed(() => startup.groups.map(g => ({
  title: g.title, items: g.items.filter(i => i.name.toLowerCase().includes(query.value.trim().toLowerCase())),
})).filter(g => g.items.length))
let timer: number | undefined
function cancel() { clearTimeout(timer) }
function leave() {
  if (!choosing.value) timer = window.setTimeout(() => panel.value?.hidePopover(), 250)
}
function position() {
  if (!panel.value || !trigger.value) return
  const box = trigger.value.getBoundingClientRect()
  const menu = trigger.value.closest('.account-menu')!.getBoundingClientRect()
  const left = Math.min(menu.right + 6, innerWidth - panel.value.offsetWidth - 8)
  const bottom = Math.max(8, Math.min(innerHeight - box.bottom - 12, innerHeight - panel.value.offsetHeight - 8))
  Object.assign(panel.value.style, { left: left + 'px', bottom: bottom + 'px' })
}
function show(focus = false) {
  cancel()
  if (!expanded.value) {
    void startup.prepare()
    panel.value?.showPopover()
    position()
  }
  if (focus) picker.value?.focus()
}
function toggle(event: Event) {
  expanded.value = (event as ToggleEvent).newState === 'open'
  if (expanded.value) window.addEventListener('resize', position)
  else {
    window.removeEventListener('resize', position)
    choosing.value = failed.value = false
    query.value = ''
    cancel()
  }
}
onBeforeUnmount(() => { cancel(); window.removeEventListener('resize', position) })
async function choose(open: boolean) {
  choosing.value = open
  query.value = ''
  await nextTick()
  position()
  if (open) search.value?.focus()
  else picker.value?.focus()
}
function save(change: Partial<typeof startup.preference>) {
  failed.value = !startup.save(change)
  if (change.path && !failed.value) void choose(false)
  else void nextTick(position)
}
function back() {
  if (choosing.value) void choose(false)
  else {
    panel.value?.hidePopover()
    trigger.value?.focus()
  }
}
</script>

<template>
  <button ref="trigger" class="startup-trigger" type="button" aria-haspopup="dialog" aria-controls="startup-menu"
    :aria-expanded="expanded" @pointerenter="$event.pointerType === 'mouse' && show()" @pointerleave="$event.pointerType === 'mouse' && leave()"
    @click="show(true)" @keydown.right.prevent="show(true)">
    <House :size="17" aria-hidden="true"/>启动偏好<ChevronRight :size="15" aria-hidden="true"/>
  </button>
  <section ref="panel" popover="auto" id="startup-menu" role="dialog" aria-label="启动偏好"
    @beforetoggle="toggle" @pointerenter="cancel" @pointerleave="$event.pointerType === 'mouse' && leave()"
    @keydown.stop @keydown.esc.prevent="back">
    <label for="home-picker">应用平台首页</label>
    <button id="home-picker" ref="picker" class="picker" :aria-expanded="choosing" @click="choose(!choosing)">
      <component :is="startup.selected.icon" :size="16"/><span>{{ startup.selected.name }}</span><ChevronDown :size="15"/>
    </button>
    <div v-if="choosing" class="choices">
      <div class="search"><Search :size="15"/><input ref="search" v-model="query" placeholder="搜索菜单" aria-label="搜索菜单"/></div>
      <div class="results">
        <div v-for="group in groups" :key="group.title">
          <small>{{ group.title }}</small>
          <button v-for="item in group.items" :key="item.path" :title="item.name"
            :aria-pressed="startup.selected.path === item.path" @click="save({ path: item.path })">
            <component :is="item.icon" :size="16"/><span>{{ item.name }}</span>
            <Check v-if="startup.selected.path === item.path" :size="15"/>
          </button>
        </div>
        <small v-if="!groups.length">未找到匹配的菜单</small>
      </div>
    </div>
    <template v-else>
      <label id="initial-state">导航栏初始状态</label>
      <div class="states" role="group" aria-labelledby="initial-state">
        <button v-for="compact in [false, true]" :key="String(compact)"
          :aria-pressed="startup.preference.compact === compact" @click="save({ compact })">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"
            stroke-width="1.2" stroke-linecap="round" aria-hidden="true">
            <rect x="2" y="3" width="12" height="10" rx="2"/>
            <path :d="compact ? 'M6 6.5v3' : 'M6 3v10'"/>
          </svg>
          {{ compact ? '收起' : '展开' }}
        </button>
      </div>
    </template>
    <p v-if="failed" role="alert">保存失败，请允许浏览器使用本地存储。</p>
    <p v-else>下次进入应用平台时生效</p>
  </section>
</template>

<style scoped>
.startup-trigger svg { color:var(--muted); stroke-width:1.8 }
.startup-trigger svg:last-child { margin-left:auto }
.account-menu .startup-trigger[aria-expanded=true] { background:var(--surface-hover) }
#startup-menu {
  position:fixed; inset:auto; width:min(258px, 100vw - 16px); max-height:calc(100dvh - 16px);
  overflow:auto; margin:0; padding:16px; border:1px solid var(--line); border-radius:14px;
  background:white; color:var(--text); font-size:14px; box-shadow:0 12px 32px #1f2d4817, 0 2px 7px #1f2d480d;
}
label { display:block; margin-bottom:8px; font-weight:500 }
button:not(.startup-trigger) { display:flex; align-items:center; gap:8px; width:100%; height:34px; padding:0 9px; border:0; border-radius:6px; background:transparent; color:inherit; font:inherit }
button:not(.startup-trigger):hover { background:var(--surface-hover) }
button span { flex:1; min-width:0; text-align:left; white-space:nowrap; overflow:hidden; text-overflow:ellipsis }
.picker { border:1px solid var(--line); margin-bottom:16px }
.picker[aria-expanded=true] { border-color:var(--rail-accent); margin-bottom:6px }
.states { display:flex; padding:3px; background:#f3f5f9; border-radius:8px }
.states button { justify-content:center; height:30px; color:var(--muted) }
.states button[aria-pressed=true] { color:var(--rail-accent); background:white; box-shadow:0 1px 4px #14253d15 }
.choices { border:1px solid var(--line); border-radius:8px }
.search { display:flex; align-items:center; gap:7px; padding:9px; color:var(--muted); border-bottom:1px solid var(--line) }
input { min-width:0; outline:none; border:0; color:var(--text); font:inherit }
.results { max-height:min(270px, 100dvh - 210px); overflow:auto; padding:4px }
.results button[aria-pressed=true] { color:var(--rail-accent); background:var(--rail-hover) }
small, p { display:block; font-size:12px; color:var(--muted) }
small { padding:7px 9px 4px }
p { margin:12px 0 0 }
p[role=alert] { color:#bd3434 }
</style>
