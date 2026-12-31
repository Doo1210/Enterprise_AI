<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { ElDialog, ElMessage, ElOption, ElSelect } from 'element-plus'
import { Bot, PanelsTopLeft, ClipboardList, ChevronDown, CircleArrowRight, Download, MessageCircleMore, SearchX, Sparkles } from 'lucide-vue-next'
import { usePlatformStore } from '@/business/stores/platform'
import { workAgent,agents,boards,boardRank,isBuiltinAgent } from './catalog'
import {useApplicationAccess,portalId} from '@/business/stores/applicationAccess'
import ApplicationRequests from './ApplicationRequests.vue'
import { boardKey, useWorkbenchVersions } from './workbenchVersions'
import { usePortal } from './store'
import { examples, scenes, type AppCard, type AppType } from './explore'
import ResourceDirectory from './ResourceDirectory.vue'

import { usePortalDemo } from './demo'
const demo=usePortalDemo()
const portal=usePortal()
const route=useRoute()
const previewQuery=ref<Record<string,string|undefined>>({})
const query=computed(()=>demo.scene?previewQuery.value:route.query)
const router=useRouter()
const versions=useWorkbenchVersions()
const tabs=[
  {type:'',label:'全部'},
  {type:'智能体',label:'智能体'},
  {type:'工作台',label:'工作台'},
]
const appType=computed<AppType|''>(()=>{
  const type=query.value.type
  return type==='工作台' || type==='智能体' ? type : ''
})
const status=computed(()=>{
  if(appType.value!=='工作台')return ''
  const value=query.value.status
  return value==='installed' || value==='available' ? value : ''
})
const search=computed({
  get:()=>typeof query.value.q==='string'?query.value.q:demo.scene==='miss'?'深空轨道规划':'',
  set:(q:string)=>update({q:q||undefined}),
})
const pendingId=ref('')
const simulated=ref(new Set<string>())

const pending=computed(()=>{
  const id=pendingId.value || route.query.install
  if(typeof id!=='string' || versions.isInstalled(id))return
  return portal.allBoards.find(board=>board.id===id)
})
const platform = usePlatformStore()
const access=useApplicationAccess()
const requests=ref<InstanceType<typeof ApplicationRequests>>()
watch(()=>route.query.denied,denied=>{if(denied)ElMessage.warning('当前账号暂无此应用的使用权限')},{immediate:true})
const hidden = computed(()=>new Set([...access.hidden].map(id=>platform.workbenches.some(b=>b.id===id)?boardKey('work/workbenches/'+id):id)))
const groups=computed(()=>{
  const catalog:AppCard[]=[
    ...portal.allAgents.map(a=>({...a,type:'智能体' as const})),
    ...portal.allBoards.map(b=>({...b,type:'工作台' as const,installed:versions.isInstalled(b.id)||simulated.value.has(b.id)})),
  ]
  for(const app of access.catalog){
    if(!access.eligible(app.id))continue
    const type=app.type==='工作台'?'工作台':'智能体'
    const id=portalId(app.id,type)
    const board=type==='工作台'?boards.find(b=>'workbench/'+b.id===id):undefined
    const seed=type==='智能体'?agents.find(a=>a.id===id):board
    const origin=type==='工作台' ? board?.origin ?? '企业发布' : (isBuiltinAgent(id)?'平台内置':'企业发布')
    const index=seed&&type==='智能体'?agents.findIndex(a=>a.id===id):catalog.length
    catalog.splice(index,0,{type,id,name:app.name,desc:app.description,origin,
      color:seed?.color||'#4964b9',icon:seed?.icon||(type==='工作台'?PanelsTopLeft:Bot),requestId:app.id})
  }
  if(demo.scene==='many'){
    const agents=catalog.filter(a=>a.origin!=='平台内置'&&a.type==='智能体')
    for(const area of ['华东','华南','西南','华北','海外','总部']){
      for(const agent of agents.slice(0,4))catalog.push({...agent,name:area+' · '+agent.name})
    }
  }
  const words=search.value.trim().toLowerCase().split(/\s+/).filter(Boolean)
  // Keep the original visibility and sharing rules. Only the display groups change.
  const sections = [
    { name:'企业专属', items:[] as AppCard[] },
    { name:'平台内置', items:[] as AppCard[] },
  ]
  const first=catalog.find(item=>item.origin!=='平台内置')
  for(const item of catalog){
    if(hidden.value.has(item.type==='工作台' ? item.id : workAgent(item.id))) continue
    if(item.origin!=='平台内置'&&(demo.scene==='builtin'||(demo.scene==='single'&&item!==first)))continue
    if(appType.value && item.type!==appType.value)continue
    if(item.type==='工作台' && status.value && (item.requestId||item.installed!==(status.value==='installed')))continue
    const group=item.origin==='平台内置'?sections[1]:sections[0]
    if(words.length){
      const text=[item.name,item.desc,item.type,item.origin,group.name,
        examples[item.id],item.assistant,...scenes(item.name,item.desc)].join(' ').toLowerCase()
      if(!words.every(word=>text.includes(word)))continue
    }
    group.items.push(item)
  }
  return sections.filter(group=>group.items.length).map(({name,items})=>{
    if(appType.value==='智能体')return {name,items}
    const boards=items.filter(item=>item.type==='工作台').sort((a,b)=>boardRank(a.id)-boardRank(b.id))
    if(appType.value==='工作台')return {name,items:boards}
    // Alternate types so both are discoverable in the first three rows.
    const agents=items.filter(item=>item.type==='智能体')
    const mixed:AppCard[]=[]
    for(let i=0;i<Math.max(agents.length,boards.length);i++){
      if(agents[i])mixed.push(agents[i])
      if(boards[i])mixed.push(boards[i])
    }
    return {name,items:mixed}
  })
})
// Both groups use the same responsive workspace grid, including when the sidebar resizes.
const grids=ref<HTMLElement[]>([])
const columns=ref(3)
watch(()=>grids.value[0],(grid,_,cleanup)=>{
  if(!grid)return
  const measure=()=>{
    const tracks=getComputedStyle(grid).gridTemplateColumns
    if(tracks && tracks!=='none')columns.value=tracks.split(/\s+/).length
  }
  measure()
  const observer=new ResizeObserver(measure)
  observer.observe(grid)
  cleanup(()=>observer.disconnect())
},{flush:'post'})

const expanded=ref(new Set<string>())
watch(()=>demo.scene,()=>{
  previewQuery.value={}
  expanded.value.clear()
  simulated.value.clear()
})
const visibleGroups=computed(()=>groups.value.map(({name,items})=>{
  const key=(appType.value||'全部')+'-'+name
  const limit=columns.value*3
  const hasMore=items.length>limit
  const open=hasMore && expanded.value.has(key)
  return {name,key,hasMore,open,items:open?items:items.slice(0,limit)}
}))
async function toggleGroup(key:string,event:MouseEvent){
  const button=event.currentTarget as HTMLButtonElement
  if(expanded.value.delete(key)){
    await nextTick()
    button.closest('.app-group')?.scrollIntoView({block:'nearest'})
    return
  }
  expanded.value.add(key)
  await nextTick()
  // Keep the reading position at the first new row when the button moves down.
  const grid=document.getElementById('apps-'+key)
  const firstNew=grid?.children[columns.value*3]
  if(event.detail===0)firstNew?.querySelector<HTMLElement>('.launch')?.focus({preventScroll:true})
  firstNew?.scrollIntoView({block:'nearest'})
}
function cancelInstall() {
  pendingId.value=''
  if(route.path==='/apps' && route.query.install)update({install:undefined})
}
function confirmInstall() {
  const board=pending.value
  if(demo.scene && board){
    simulated.value.add(board.id)
    pendingId.value=''
    ElMessage.success('已模拟安装，仅本次演示可见')
    return
  }
  if(!board || !portal.installWorkbench(board.id))return
  pendingId.value=''
  const path=portal.boardPath(board.id)
  if(route.query.install)router.replace(path)
  else router.push(path)
}
function update(values:Record<string,string|undefined>){
  if(demo.scene){
    if(demo.scene==='miss' && 'q' in values){
      demo.choose()
      router.replace({path:'/apps',query:{...previewQuery.value,...values}})
    }else previewQuery.value={...previewQuery.value,...values}
    return
  }
  router.replace({path:'/apps',query:{...route.query,...values}})
}
function filter(type:string){
  if(type===appType.value)return
  update({type:type||undefined,status:undefined,install:undefined})
}
function clear(){
  update({type:undefined,status:undefined,q:undefined})
}
function target(item:AppCard){
  return item.type==='智能体' ? portal.newConversation(item.id) : portal.boardPath(item.id)
}

</script>

<template>
  <ResourceDirectory v-model:search="search" class="explore" title="应用探索" placeholder="搜索应用"
    :tabs="tabs" tabs-label="应用类型" :active="appType" :category="route.fullPath+demo.scene" @select="filter">
    <template #shortcut>
      <button class="directory-shortcut" @click="requests?.history()"><ClipboardList :size="16"/>我的申请</button>
    </template>
    <template #filter>
      <ElSelect v-if="appType==='工作台'" class="status-filter filter-field" aria-label="安装状态" placeholder="全部状态"
        :model-value="status" :teleported="false" :clearable="!!status" @update:model-value="value=>update({status:value||undefined})">
        <ElOption label="全部状态" value=""/>
        <ElOption label="已安装" value="installed"/>
        <ElOption label="未安装" value="available"/>
      </ElSelect>
    </template>
    <div aria-live="polite">
      <section v-for="group in visibleGroups" :key="group.key" class="app-group" :aria-label="group.name">
        <h2>{{ group.name }}</h2>
        <div :id="'apps-'+group.key" ref="grids" class="workspace-card-grid">
          <article v-for="item in group.items" :key="item.type+'-'+item.id+item.name" :aria-label="item.name" :aria-description="item.type" :title="item.desc"
            class="workspace-card resource-card-elevated" :style="{'--app-color':item.color}" :data-resource-kind="item.type==='智能体'?'助理':'工作台'">
            <div class="card-heading">
              <span class="card-icon"><component :is="item.icon" :size="24"/></span>
              <button v-if="item.requestId" class="launch" @click="requests?.open(item.requestId)">
                <span class="card-title-line">
                  <strong class="card-name" :title="item.name">{{ item.name }}</strong>
                  <span v-if="!appType" class="app-type">{{ item.type }}</span>
                </span>
                <span class="card-description">{{ item.desc }}</span>
                <span class="apply" :class="{waiting:access.latest(item.requestId)?.status==='pending'}">{{
                  access.latest(item.requestId)?.status==='pending'?'审批中':access.latest(item.requestId)?.status==='rejected'?'重新申请':'申请使用'
                }}</span>
              </button>
              <button v-else-if="item.type==='工作台' && !item.installed" class="launch" aria-label="安装" :aria-description="item.name" @click="pendingId=item.id">
                <span class="card-title-line">
                  <strong class="card-name" :title="item.name">{{ item.name }}</strong>
                  <span v-if="!appType" class="app-type">{{ item.type }}</span>
                </span>
                <span class="card-description">{{ item.desc }}</span>
                <span class="action install" title="安装工作台" aria-hidden="true"><Download :size="28"/></span>
              </button>
              <button v-else-if="simulated.has(item.id)" class="launch" @click="ElMessage.info('已模拟安装，恢复默认后可正式安装并进入工作台')">
                <span class="card-title-line">
                  <strong class="card-name" :title="item.name">{{ item.name }}</strong>
                  <span v-if="!appType" class="app-type">{{ item.type }}</span>
                </span>
                <span class="card-description">已模拟安装</span>
                <span class="action" aria-hidden="true"><CircleArrowRight :size="28"/></span>
              </button>
              <RouterLink v-else :to="target(item)" class="launch" :aria-label="item.name"
                :aria-description="item.type==='智能体'?'开始对话':'使用工作台'">
                <span class="card-title-line">
                  <strong class="card-name" :title="item.name">{{ item.name }}</strong>
                  <span v-if="!appType" class="app-type">{{ item.type }}</span>
                </span>
                <span class="card-description">{{ item.desc }}</span>
                <span v-if="item.type==='智能体'" class="action" title="开始对话" aria-hidden="true"><MessageCircleMore :size="28"/></span>
                <span v-else class="action" title="使用工作台" aria-hidden="true"><CircleArrowRight :size="28"/></span>
              </RouterLink>
            </div>
          </article>
        </div>
        <button v-if="group.hasMore" type="button" class="group-toggle"
          :aria-label="(group.open?'收起':'展开更多')+group.name+'应用'"
          :aria-expanded="group.open" :aria-controls="'apps-'+group.key" @click="toggleGroup(group.key,$event)">
          {{ group.open?'收起':'展开更多' }}
          <ChevronDown :size="16" aria-hidden="true"/>
        </button>
      </section>
      <div v-if="!groups.length" class="p-empty">
        <SearchX :size="32"/>
        <h2>没有匹配的应用</h2>
        <p>试试其他关键词，或向智能助理描述你的任务。</p>
        <div class="line"><button class="p-btn" @click="clear">清空筛选</button>
          <RouterLink class="p-btn soft" :to="portal.newConversation()"><Sparkles :size="15"/>询问智能助理</RouterLink>
        </div>
      </div>
    </div>
  </ResourceDirectory>
  <ApplicationRequests ref="requests" @install="pendingId=$event"/>
  <ElDialog :model-value="!!pending" title="安装工作台"
    width="min(400px,94vw)" align-center append-to-body @update:model-value="open=>{if(!open && pending)cancelInstall()}">
    <p v-if="pending">安装后将直接打开「{{ pending.name }}」。</p>
    <template #footer>
      <div v-if="pending" class="portal-popup">
        <div class="p-foot">
          <button class="p-btn" @click="cancelInstall">取消</button>
          <button class="p-btn blue" @click="confirmInstall">确认安装</button>
        </div>
      </div>
    </template>
  </ElDialog>
</template>
<style scoped src="../business/components/workspaceCards.css"></style>
<style scoped>
.explore :deep(.resource-table) {
  flex:1 1 auto;padding-block:12px 32px;
  padding-inline-end:max(5px,calc(var(--page-control-inline) - var(--scrollbar-size)));
}
.explore :deep(.status-filter) { flex:none;width:116px }
.app-group { --card-end:12px }
.app-group + .app-group { margin-top:36px }
.app-group:has(.group-toggle) + .app-group { margin-top:18px }
.group-toggle {
  display:flex;align-items:center;justify-content:center;gap:4px;
  margin:10px auto 0;padding:0 12px;min-height:34px;border-radius:9px;
  color:var(--muted);font-size:14px;overflow-anchor:none;
}
.group-toggle:is(:hover,:focus-visible) { color:var(--accent);background:color-mix(in srgb,var(--accent) 10%,var(--surface)) }
.group-toggle[aria-expanded="true"] svg { transform:rotate(180deg) }
.app-group h2 { margin:0 0 14px;font-size:17px;font-weight:650;line-height:26px;color:var(--text) }
.explore .workspace-card-grid { padding:0;row-gap:16px }
.explore .workspace-card {
  --card-ink:var(--app-color);
  --card-tint:color-mix(in srgb,var(--app-color) 9%,var(--surface));
  padding:14px var(--card-end) 14px 16px;
}
.explore .workspace-card:not(:hover,:focus-within) {
  border-color:color-mix(in srgb,var(--line-strong) 30%,var(--line));
}
.explore .workspace-card:hover {
  border-color:color-mix(in srgb,var(--accent) 42%,var(--line));
}
.workspace-card .card-icon {
  width:48px;height:48px;border-radius:13px;
  border:1px solid color-mix(in srgb,var(--app-color) 12%,transparent)
}
/* The launch target spans the card. */
.workspace-card .card-heading { position:static;flex:1;gap:13px }
.workspace-card .card-title-line { align-items:center;min-width:0;gap:8px }
.app-type {
  flex:none;padding:0 6px;border-radius:5px;white-space:nowrap;
  font-size:12px;font-weight:500;line-height:20px;color:#405fbc;background:#eef3ff
}
[data-resource-kind="工作台"] .app-type { color:#157568;background:#e8f7f3 }
.workspace-card .card-name,.workspace-card .card-description { display:block;white-space:nowrap;text-overflow:ellipsis }
.launch {
  display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px 12px;
  flex:1;min-width:0;text-align:left;color:inherit
}
.launch::after { content:'';position:absolute;inset:-1px;border-radius:14px }
.launch:focus-visible { outline:none }
.launch:focus-visible::after { outline:2px solid var(--accent);outline-offset:2px }
.workspace-card .card-description { color:var(--muted);line-height:20px;block-size:1lh;pointer-events:none }
.action { position:relative;z-index:1;display:grid;place-items:center;flex:none;width:28px;height:28px;border-radius:9px;color:var(--text-secondary) }
.launch .action { grid-area:1 / 2 / 3 / 3;align-self:center;width:40px;height:40px }
.apply{grid-area:1/2/3/3;align-self:center;white-space:nowrap;font-size:13px;font-weight:500;color:var(--accent);background:var(--soft);padding:7px 10px;border-radius:8px}
.apply.waiting{color:var(--muted);background:var(--surface-muted)}
@container (max-width:380px){.apply{padding-inline:5px;font-size:12px}}
.action.install { color:var(--link) }
.launch:is(:hover,:focus-visible) .card-name { color:var(--accent) }
.launch:is(:hover,:focus-visible) .action { color:var(--accent);background:var(--soft) }
.p-empty { display:grid;justify-items:center;gap:12px }
.p-empty h2 { font-size:16px;color:var(--text) }
@container (max-width:950px){
  .explore :deep(.resource-toolbar .types) { flex:0 0 auto }
}
@container (max-width:740px){
  .explore :deep(.status-filter) { width:104px }
}
@container (max-width:580px){
  .app-group { --card-end:6px }
  .app-group + .app-group { margin-top:28px }
  .group-toggle { min-height:40px;margin-top:6px }
  .app-group h2 { margin-bottom:12px;font-size:16px }
  .explore .workspace-card-grid { row-gap:12px }
  .explore .workspace-card { padding-inline-start:12px }
  .workspace-card .card-heading { gap:10px }
}
@container (max-width:540px){
  .explore :deep(.resource-toolbar .status-filter) { width:clamp(92px,30cqi,104px) }
  .explore :deep(.resource-toolbar .types .page-segment) { padding-inline:clamp(4px,3cqi - 5px,10px) }
  .explore :deep(.resource-toolbar:not(:has(.status-filter)) .directory-search),
  .explore :deep(.is-searching .directory-search) { display:inline-flex;flex:1 }
  .explore :deep(.resource-toolbar:not(:has(.status-filter)) .search-toggle) { display:none }
  .explore :deep(.is-searching .status-filter) { display:none }
  .workspace-card .card-title-line { gap:5px }
  .app-type { padding:0 4px }
}
</style>
