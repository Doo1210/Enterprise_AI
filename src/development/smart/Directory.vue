<script setup lang="ts">
import { computed, ref } from 'vue'
import PanelToggleIcon from '@/components/PanelToggleIcon.vue'
import { ElDropdown, ElDropdownMenu, ElDropdownItem, ElMessageBox } from 'element-plus'
import { Search, ChevronRight, Pin, PinOff, Plus, X, FolderOpen, Ellipsis, PencilLine, AtSign, FolderMinus, FolderInput } from 'lucide-vue-next'
import { useBuilder } from './store'
import { developmentKinds, kinds, type Resource, type Kind } from './objects'
import ObjectIcon from './ObjectIcon.vue'

const b=useBuilder()
const emit=defineEmits<{close:[];pick:[];chat:[]}>()
const query=ref('')
const folded=ref(new Set<Kind>())
const tree=computed(()=>{
  const objects=b.w.scope==='工作空间'?b.w.objects:b.w.scope==='已打开'?b.w.objects.filter(o=>b.s.tabs.includes(o.id)):b.linked
  return developmentKinds.map(kind=>({
    kind,items:objects.filter(o=>o.kind===kind && (o.config.name+kinds[kind].title).toLowerCase().includes(query.value.trim().toLowerCase()))
  })).filter(group=>group.items.length)
})
function toggle(kind:Kind) {
  if(folded.value.has(kind)) folded.value.delete(kind)
  else folded.value.add(kind)
}
async function nameObject(kind:Kind,o?:Resource) {
  const title=kinds[kind].title
  const result=await ElMessageBox.prompt(title+'名称',o?'重命名':'新建'+title,{
    inputValue:o?.config.name||'',inputPlaceholder:'输入'+title+'名称',
    inputValidator:value=>!value?.trim()?'请输入名称':value.trim().length>40?'名称不能超过 40 个字符':
      b.w.objects.some(item=>item!==o&&item.kind===kind&&item.config.name===value.trim())?'名称已存在':true,
  }).catch(()=>undefined)
  if(!result) return
  if(o) b.rename(o,result.value.trim())
  else {query.value='';folded.value.delete(kind);b.create(kind,result.value.trim())}
}
function action(o:Resource,key:string) {
  if(key==='rename') return nameObject(o.kind,o)
  if(key==='mention') {
    if(!b.s.mentions.includes(o.id)) b.s.mentions.push(o.id)
    emit('chat')
  } else if(key==='detach') {
    b.s.ids=b.s.ids.filter(id=>id!==o.id)
    b.s.mentions=b.s.mentions.filter(id=>id!==o.id)
    b.close(o.id)
  }
}
</script>
<template>
  <aside class="work-tree" aria-label="工作目录">
    <header class="row">
      <span class="row dir-label"><FolderOpen :size="14"/>工作目录</span>
      <ElDropdown class="end" trigger="click" @command="(key:Kind|'existing')=>key==='existing'?emit('pick'):nameObject(key)">
        <button class="icon" aria-label="添加开发对象" title="添加开发对象"><Plus :size="17"/></button>
        <template #dropdown><ElDropdownMenu>
          <ElDropdownItem command="existing" :icon="FolderInput">添加已有对象</ElDropdownItem>
          <ElDropdownItem v-for="k in (b.directory.edit?developmentKinds:[])" :key="k" :divided="k==='agents'" :command="k" :icon="kinds[k].icon">新建{{ kinds[k].title }}</ElDropdownItem>
        </ElDropdownMenu></template>
      </ElDropdown>
      <button v-if="b.w.layout==='agent'" class="icon pin" :aria-pressed="b.w.pinned" :title="b.w.pinned?'取消固定工作目录':'固定工作目录'" @click="b.w.pinned=!b.w.pinned;b.s.directory=true">
        <component :is="b.w.pinned?PinOff:Pin" :size="15"/>
      </button>
      <button class="icon" aria-label="关闭工作目录" title="关闭工作目录" @click="emit('close')"><PanelToggleIcon :side="b.w.layout==='agent'?'right':'left'" expanded/></button>
    </header>
    <div class="filters">
      <div class="row search">
        <Search :size="15"/>
        <input v-model="query" aria-label="搜索对象" placeholder="搜索对象" @keydown.esc="query=''">
        <button v-if="query" class="icon" aria-label="清空搜索" @click="query=''"><X :size="13"/></button>
      </div>
      <select v-model="b.w.scope" aria-label="对象范围"><option>当前会话</option><option>工作空间</option><option>已打开</option></select>
    </div>
    <div class="items">
      <section v-for="g in tree" :key="g.kind">
        <button class="row group" :aria-expanded="!folded.has(g.kind)" @click="toggle(g.kind)">
          <ChevronRight :size="14"/>{{ kinds[g.kind].title }}<small class="end">{{ g.items.length }}</small>
        </button>
        <template v-if="!folded.has(g.kind)">
          <div v-for="o in g.items" :key="o.id" class="row leaf" :class="{current:o.id===b.s.tab}">
            <button class="row object" :title="o.config.name" @click="b.open(o.id)">
              <ObjectIcon :kind="o.kind" :size="14"/><span class="clip">{{ o.config.name||'未命名' }}</span><i v-if="b.dirty(o)" title="未保存"/>
            </button>
            <ElDropdown trigger="click" @command="(key:string)=>action(o,key)">
              <button class="icon" :aria-label="o.config.name+'对象操作'"><Ellipsis :size="15"/></button>
              <template #dropdown><ElDropdownMenu>
                <ElDropdownItem command="mention" :icon="AtSign">引用到对话</ElDropdownItem>
                <ElDropdownItem v-if="b.directory.edit" command="rename" :icon="PencilLine">重命名</ElDropdownItem>
                <ElDropdownItem v-if="b.s.ids.includes(o.id)" command="detach" :icon="FolderMinus">移出当前会话</ElDropdownItem>
              </ElDropdownMenu></template>
            </ElDropdown>
          </div>
        </template>
      </section>
      <div v-if="!tree.length" class="muted">
        <FolderOpen :size="29" :stroke-width="1.4"/>
        <p>{{ query?'未找到匹配对象':b.w.scope==='已打开'?'暂无打开的对象':'当前会话还没有开发对象' }}</p>
        <button class="minor" @click="emit('pick')"><Plus :size="14"/>添加已有对象</button>
      </div>
    </div>
  </aside>
</template>
<style scoped>
.work-tree { container-type:inline-size; flex:none; display:flex; flex-direction:column; min-width:0; background:white; font-size:13px }
header.row { height:44px; border-bottom:1px solid var(--line); padding:0 8px 0 12px; gap:3px; flex:none }
.dir-label.row { gap:5px; font-size:12px; padding:0 6px; border-radius:8px; height:30px; background:#f3f4f6; white-space:nowrap }
header .icon { width:32px; height:32px }
header .icon:last-child { border-radius:50% }
.leaf .icon { width:24px }
.pin[aria-pressed=true] { background:var(--soft);color:var(--blue) }
.filters { display:grid; gap:8px; padding:12px 12px 0 }
@container (min-width:370px){ .filters { grid-template-columns:minmax(0,1fr) 116px } }
.search,select { padding:0 9px; height:33px; flex:none; border:1px solid #dfe5ee; border-radius:7px; background:white; color:#58657a }
.search input { min-width:0; flex:1; outline:none }
.search:focus-within { border-color:var(--blue) }
select { font-size:13px }
.items { padding:5px 8px; overflow:auto }
.group,.leaf { height:34px; border-radius:7px; width:100% }
.group { padding:0 8px; margin-top:7px; font-weight:560 }
.group[aria-expanded=true] svg { transform:rotate(90deg) }
.leaf { padding:0 3px 0 20px; color:#46526b; gap:0!important }
.leaf:hover,.group:hover { background:#eff3f9 }
.leaf.current { background:var(--soft); color:var(--blue) }
.object { height:100%; flex:1 }
.object .obj-icon { width:21px; height:21px; border-radius:6px }
.object>i:last-child { width:6px; height:6px; border-radius:50%; background:#efae38; flex:none }
.muted p { margin:10px 0 14px }
@container ide (max-width:900px) { .pin { display:none } }
</style>
