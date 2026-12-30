<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { BellOff, CheckCheck, MailOpen, Search, X } from 'lucide-vue-next'
import { useShell } from '@/store'
import { categories, clock, dateKey, dayLabel, useNoticeClock, type Notice } from '@/notifications'
import NoticeIcon from './NoticeIcon.vue'

import { usePortalDemo } from '@/portal/demo'
const shell = useShell()
const demo=shell.platform==='portal'?usePortalDemo():undefined
const preview=ref<Notice[]>([])
watch(()=>demo?.scene,scene=>{
  preview.value=scene==='empty'?[]:shell.notices.map(n=>({...n,read:scene==='read'}))
},{immediate:true})
const notices=computed(()=>demo?.scene?preview.value:shell.notices)
const unreadCount=computed(()=>notices.value.filter(n=>!n.read).length)
function markRead(id?:string){
  if(!demo?.scene)return shell.markRead(id)
  for(const n of preview.value)if(!id||n.id===id)n.read=true
}
const now = useNoticeClock()
const unread = ref(false)
const kind = ref('')
const search = ref('')
const start = ref('')
const end = ref('')
const list = ref<HTMLElement>()
const types = computed(() => [...new Set(notices.value.map(n => n.kind))])
const filtered = computed(() => !!(kind.value || search.value.trim() || start.value || end.value))
const invalid = computed(() => !!(start.value && end.value && start.value > end.value))
const groups = computed(() => {
  const result = new Map<string, Notice[]>()
  const term = search.value.trim().toLowerCase()
  for (const item of notices.value) {
    if ((unread.value && item.read) || (kind.value && item.kind !== kind.value)) continue
    if (term && !(item.title + ' ' + item.desc).toLowerCase().includes(term)) continue
    const day = dateKey(item.time)
    if ((start.value && day < start.value) || (end.value && day > end.value)) continue
    if (!result.has(day)) result.set(day, [])
    result.get(day)!.push(item)
  }
  return [...result.entries()]
})
function clear() {
  search.value = kind.value = start.value = end.value = ''
}
watch(()=>demo?.scene,()=>{unread.value=false;clear()})
watch([unread, search, kind, start, end], () => list.value?.scrollTo(0, 0))
</script>

<template>
  <section class="center" :style="shell.identity?.style" aria-label="通知中心">
    <header>
      <h1>通知中心</h1>
      <button class="mark-all" :disabled="!unreadCount" @click="markRead()"><CheckCheck :size="17"/>全部已读</button>
    </header>
    <div class="toolbar">
      <nav aria-label="阅读状态">
        <button :aria-pressed="!unread" @click="unread=false">全部 <span>{{ notices.length }}</span></button>
        <button :aria-pressed="unread" @click="unread=true">未读 <span>{{ unreadCount }}</span></button>
      </nav>
      <label class="search"><Search :size="16"/><input type="search" placeholder="搜索通知" aria-label="搜索通知" v-model="search"/></label>
      <select v-model="kind" aria-label="通知类型">
        <option value="">全部类型</option>
        <option v-for="type in types" :key="type" :value="type">{{ categories[type][0] }}</option>
      </select>
      <div class="dates">
        <input type="date" aria-label="开始日期" v-model="start" :max="end || undefined"/>
        <span>至</span>
        <input type="date" aria-label="结束日期" v-model="end" :min="start || undefined"/>
      </div>
      <button v-if="filtered" class="clear" aria-label="清空筛选" title="清空筛选" @click="clear"><X :size="16"/></button>
    </div>
    <div class="feed" ref="list">
      <section v-for="[day, items] in groups" :key="day">
        <h2>{{ dayLabel(items[0].time, now) }}</h2>
        <div v-for="item in items" :key="item.id" class="row" :class="{fresh:!item.read}">
          <RouterLink :to="item.path" @click="markRead(item.id)">
            <NoticeIcon :kind="item.kind"/>
            <span class="message">
              <span class="line"><b>{{ item.title }}</b><i v-if="!item.read" aria-label="未读"/></span>
              <span class="desc">{{ item.desc }}</span>
            </span>
            <span class="type">{{ categories[item.kind][0] }}</span>
            <time :datetime="new Date(item.time).toISOString()" :title="day+' '+clock(item.time,true)">{{ clock(item.time) }}</time>
          </RouterLink>
          <button v-if="!item.read" class="mark" :aria-label="'标记已读：'+item.title" title="标记已读" @click="markRead(item.id)">
            <MailOpen :size="16"/>
          </button>
        </div>
      </section>
      <div v-if="!groups.length" class="empty" role="status">
        <BellOff :size="30"/>
        {{ invalid ? '结束日期不能早于开始日期' : filtered ? '没有符合条件的通知' : unread ? '暂无未读通知' : '暂无通知' }}
        <button v-if="filtered" @click="clear">清空筛选条件</button>
        <button v-else-if="unread" @click="unread=false">查看全部通知</button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.center { --pad:clamp(16px,2.1vw,36px); display:flex;flex-direction:column;height:100%;color:var(--rail-ink);background:white;container-type:inline-size }
header,.toolbar,.mark-all,nav,.dates,.search,.line,.row a { display:flex;align-items:center }
header { justify-content:space-between;padding:22px var(--pad) 18px }
h1 { font-size:20px;font-weight:650;line-height:30px }
.mark-all { color:var(--rail-accent);gap:6px;font-size:13px;padding:6px 9px;border-radius:7px }
.mark-all:disabled { color:var(--rail-muted);cursor:default }
.toolbar { padding:0 var(--pad) 16px;gap:10px;flex-wrap:wrap;border-bottom:1px solid var(--rail-line) }
nav { background:var(--rail-hover);border-radius:10px;padding:3px;margin-right:auto }
nav button { height:30px;padding:0 14px;border-radius:8px;color:var(--rail-muted);font-size:13px }
nav span { font-variant-numeric:tabular-nums;margin-left:3px }
nav button[aria-pressed=true] { background:white;color:var(--rail-accent);box-shadow:0 1px 4px #18202e1c;font-weight:600 }
select,.dates,.search { height:35px;border:1px solid var(--rail-line);border-radius:8px;padding:0 9px;background:white;color:var(--rail-text);font:inherit;font-size:13px;gap:7px }
select { cursor:pointer }
.search { order:1;color:var(--rail-muted);width:clamp(158px,18vw,280px) }
input { font:inherit;border:0;background:none;color:var(--rail-text);min-width:0;outline:none;padding:0 }
input[type=search] { flex:1 }
input[type=date] { width:121px;font-variant-numeric:tabular-nums }
.dates span { color:var(--rail-muted) }
.search:focus-within,.dates:focus-within { border-color:var(--rail-accent) }
.feed { min-height:0;overflow:auto;padding:0 var(--pad) 24px }
h2 { margin:20px 0 4px;font-size:13px;color:var(--rail-muted);font-weight:550 }
.row { position:relative;border-radius:10px }
.row + .row::before { content:'';position:absolute;left:59px;right:12px;top:0;border-top:1px solid var(--rail-line) }
.row a { gap:14px;padding:17px 56px 17px 11px;border-radius:inherit }
.row:is(:hover,:focus-within) { background:var(--rail-hover) }
.message { flex:1;min-width:0;overflow-wrap:anywhere }
.line { gap:8px;line-height:21px }
b { font-weight:500;color:var(--rail-text) }
.fresh b { font-weight:600;color:var(--rail-ink) }
i { width:7px;height:7px;border-radius:50%;background:var(--rail-accent);flex:none }
.desc { display:block;font-size:13px;line-height:20px;color:var(--rail-muted);margin-top:4px }
.type,time { font-size:12px;color:var(--rail-muted) }
time { text-align:right;font-variant-numeric:tabular-nums;width:56px }
.mark,.clear { display:grid;place-items:center;width:30px;height:30px;color:var(--rail-muted);border-radius:7px }
.mark { position:absolute;top:50%;transform:translateY(-50%);right:10px }
.mark:hover,.clear:hover,.mark-all:enabled:hover { color:var(--rail-accent);background:var(--rail-selected) }
.empty { display:grid;justify-items:center;gap:14px;padding:12vh 0;color:var(--rail-muted) }
.empty button { color:var(--rail-accent) }
@container (max-width:850px) {
  .search { order:0;flex:1;min-width:120px }
  .dates { margin-right:auto }
  .toolbar { gap:8px }
  nav button { padding:0 9px }
}
@container (max-width:680px) {
  .type { display:none }
  .row a { padding:14px 34px 14px 0;gap:9px }
  .mark { right:0 }
  time { width:auto }
  .row + .row::before { left:43px }
  .dates { width:100%;order:2;justify-content:space-between }
  .dates input { flex:1;min-width:0 }
  select { flex:1 }
}
</style>
