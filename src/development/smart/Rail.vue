<script setup lang="ts">
import NewConversationIcon from '@/components/NewConversationIcon.vue'
import { computed, nextTick, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { ElDropdown, ElDropdownItem, ElDropdownMenu, ElMessageBox } from 'element-plus'
import { Search, X, ChevronDown, FolderOpen, FolderClosed, Archive, Ellipsis, Trash2, Pencil, ArchiveRestore, SlidersHorizontal, Check } from 'lucide-vue-next'
import { useBuilder,type Session } from './store'
import { kinds } from './objects'
const b=useBuilder()
const {w,s}=storeToRefs(b)
const query=ref('')
const search=ref<HTMLInputElement>()
const searching=ref(false)
const searchButton=ref<HTMLButtonElement>()
const folded=ref(new Set<string>())
const views=['按时间分组','按对象类型分组','不分组'] as const
const view=ref<typeof views[number]>(views[0])
function focusSearch(){
  searching.value=true
  nextTick(()=>search.value?.focus())
}
function closeSearch(){
  query.value=''
  searching.value=false
  nextTick(()=>searchButton.value?.focus())
}
watch(w,()=>{query.value='';searching.value=false;folded.value.clear()})
function setting(key:typeof views[number]|'archive'){
  if(key==='archive') w.value.archive=!w.value.archive
  else view.value=key
  folded.value.clear()
}
function toggle(label:string){
  if(folded.value.has(label)) folded.value.delete(label)
  else folded.value.add(label)
}
const groups=computed(()=>{
  const today=new Date().setHours(0,0,0,0)
  const term=query.value.trim().toLowerCase()
  const list=w.value.sessions.filter(t=>t.archived===w.value.archive && (t.title || t.draft || t.files.length || t.mentions.length) && (t.title+t.draft+t.turns.map(turn=>turn.user).join(' ')).toLowerCase().includes(term)).sort((a,b)=>b.updated-a.updated)
  const grouped=new Map<string,Session[]>()
  for(const t of list){
    const first=b.find(t.ids[0])
    let label=''
    if(!term && view.value==='按时间分组') label=t.updated>=today?'今天':t.updated>=today-86400000?'昨天':'更早'
    if(!term && view.value==='按对象类型分组') label=first?kinds[first.kind].title:t.plan?'开发方案':'未关联对象'
    if(!grouped.has(label)) grouped.set(label,[])
    grouped.get(label)!.push(t)
  }
  return Array.from(grouped,([label,items])=>({label,items}))
})
function fresh(){
  b.fresh()
  folded.value.clear()
}
async function manage(t:Session,action:string) {
  try {
    if(action==='rename') {
      const result=await ElMessageBox.prompt('会话名称','重命名',{inputValue:t.title,inputPattern:/\S/,inputErrorMessage:'请输入名称'})
      t.title=result.value.trim()
    } else {
      if(action==='delete') await ElMessageBox.confirm('删除此开发会话？工作空间中的对象会保留。','删除会话')
      b.remove(t,action==='archive')
    }
  } catch { /* 关闭对话框 */ }
}
</script>
<template>
  <aside class="builder-rail" aria-label="开发会话列表">
    <div v-if="searching" class="search-box" @keydown.esc.stop.prevent="closeSearch">
      <Search :size="16"/>
      <input ref="search" v-model="query" aria-label="搜索会话" placeholder="搜索会话"/>
      <button class="icon" @click="closeSearch" aria-label="关闭会话搜索" title="关闭会话搜索"><X :size="14"/></button>
    </div>
    <div v-else class="rail-top">
      <button ref="searchButton" class="icon" aria-label="搜索会话" title="搜索会话" @click="focusSearch"><Search :size="15"/></button>
      <ElDropdown trigger="click" placement="bottom-start" :show-arrow="false" @command="setting">
        <button class="icon" aria-label="会话列表展示设置" title="视图选项"><SlidersHorizontal :size="15"/></button>
        <template #dropdown><ElDropdownMenu>
          <ElDropdownItem v-for="v in views" :key="v" :command="v" :aria-current="view===v">{{ v }}<Check v-if="view===v" :size="15"/></ElDropdownItem>
          <ElDropdownItem divided command="archive" :icon="Archive">{{ w.archive?'返回开发会话':'已归档会话' }}</ElDropdownItem>
        </ElDropdownMenu></template>
      </ElDropdown>
      <button class="new" @click="fresh"><NewConversationIcon/>新建会话</button>
    </div>
    <button v-if="w.archive" class="row back" @click="setting('archive')"><ArchiveRestore :size="15"/>返回开发会话</button>
    <div class="rail-scroll">
      <section v-for="g in groups" :key="g.label">
        <button v-if="g.label" class="group" :aria-expanded="!folded.has(g.label)" @click="toggle(g.label)">
          <component class="folder" :is="folded.has(g.label)?FolderClosed:FolderOpen" :size="16"/>
          <ChevronDown class="chevron" :size="16"/>{{ g.label }}
        </button>
        <template v-if="!g.label||!folded.has(g.label)">
          <div v-for="t in g.items" :key="t.id" class="history-item" :class="{on:t.id===s.id,indented:g.label}">
            <button class="thread-btn" @click="t.archived?manage(t,'archive'):b.activate(t)" :title="t.title || t.draft" :aria-current="t.id===s.id">
              <span class="clip">{{ t.title || t.draft || '开发草稿' }}</span>
            </button>
            <ElDropdown trigger="click" @command="(action:string)=>manage(t,action)">
              <button class="icon" :aria-label="(t.title||t.draft||'开发草稿')+'更多操作'"><Ellipsis :size="16"/></button>
              <template #dropdown><ElDropdownMenu>
                <ElDropdownItem command="rename" :icon="Pencil">重命名</ElDropdownItem>
                <ElDropdownItem command="archive" :icon="t.archived?ArchiveRestore:Archive">{{ t.archived?'恢复会话':'归档会话' }}</ElDropdownItem>
                <ElDropdownItem divided command="delete" :icon="Trash2">删除会话</ElDropdownItem>
              </ElDropdownMenu></template>
            </ElDropdown>
          </div>
        </template>
      </section>
      <p v-if="!groups.length" class="muted">{{ query?'未找到匹配的会话':w.archive?'暂无归档会话':'暂无会话' }}</p>
    </div>
  </aside>
</template>
<style scoped>
.builder-rail { display:flex; flex-direction:column; min-width:0; background:white; padding:6px 10px 0; color:#1f2329; font-size:13px }
.rail-top,.search-box { display:flex; align-items:center; gap:2px; height:32px; flex:none; margin:0 0 5px -2px }
.builder-rail .icon { width:32px; height:32px; color:#60697b }
.builder-rail .icon:hover,.group:hover,.history-item:hover,.new:hover,.back:hover { background:#f3f4f6 }
.new { display:flex; justify-content:center; align-items:center; flex:1; margin-left:8px; gap:6px; height:100%; border:1px solid #d2d9e4; border-radius:7px; box-shadow:0 1px 3px #20345414; font-weight:600; white-space:nowrap }
.search-box { gap:6px; margin-inline:4px; padding-inline:6px 2px; border-radius:8px; color:var(--muted); box-shadow:inset 0 0 0 1px var(--line) }
.search-box:focus-within { box-shadow:inset 0 0 0 1px #a9bad4 }
.search-box input { flex:1; min-width:0; outline:none; color:var(--ink) }
.search-box .icon,.history-item .icon { width:26px; height:26px }
.rail-scroll { flex:1; overflow:auto; margin-right:-10px; padding:0 10px 12px 0 }
section+section { margin-top:6px }
.group,.history-item,.back { display:flex; align-items:center; width:100%; height:34px; border-radius:7px; padding-inline:6px 3px }
.group { gap:5px; font-weight:600 }
.group svg,.back { color:#60697b }
.group .chevron,.group:is(:hover,:focus-visible) .folder { display:none }
.group:is(:hover,:focus-visible) .chevron { display:block }
.group[aria-expanded=false] .chevron { transform:rotate(-90deg) }
.history-item.indented { padding-left:27px }
.history-item .el-dropdown { opacity:0 }
.history-item:is(:hover,:focus-within) .el-dropdown { opacity:1 }
.thread-btn { display:flex; align-items:center; min-width:0; flex:1; height:100% }
.history-item.on { color:var(--blue); background:var(--soft) }
@media(hover:none){.history-item .el-dropdown{opacity:1}}
</style>
