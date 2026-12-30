<script setup lang="ts">
import DetailBreadcrumbs from '@/business/components/DetailBreadcrumbs.vue'
import {computed,ref,watch} from 'vue'
import {useRoute,useRouter} from 'vue-router'
import {ElButton,ElDialog,ElMessage,ElMessageBox,ElSwitch} from 'element-plus'
import {Plus} from 'lucide-vue-next'
import ResourcePicker from './ResourcePicker.vue'
import PersonalResourceEditor from './PersonalResourceEditor.vue'
import {needsAuth,scopes,type ResourceType,type Resource} from './catalog'
import {usePortal} from './store'
import { usePlatformStore } from '@/business/stores/platform'
import Tile from './Tile.vue'
import PortalResourceCard from './PortalResourceCard.vue'
import ResourceDirectory from './ResourceDirectory.vue'
import { connectDirectories } from './migration'
import ResourceDetail from './ResourceDetail.vue'
import ResourceCatalog from './ResourceCatalog.vue'
import { centerTab, centerTabs, resourceCard, resourceDialogType } from './resourceCenter'
import { usePortalDemo } from './demo'
const demo=usePortalDemo()
const platform=usePlatformStore()
const b=usePortal()
connectDirectories(b)
const route=useRoute()
const router=useRouter()
const mine=computed(()=>route.query.view==='mine')
const tab=computed(()=>centerTab(route.query.type ?? route.query.fromType))
const directoryTitle=computed(()=>mine.value?'我的资源':'资源中心')
const filters=[{type:'全部',label:'全部'},...centerTabs]
const filter=computed(()=>filters.find(t=>t.label===route.query.type || t.type===route.query.type)?.type ?? '全部')
function selectFilter(type:string) {
  const label=type==='全部'?undefined:centerTab(type).label
  router.replace({path:route.path,query:{...route.query,type:label}})
}
const search=ref('')
const popup=ref<Resource>()
const listLocation=computed(()=>({path:route.path,query:{...route.query,detail:undefined}}))
const editing=ref<Resource>()
const picking=ref(false)
const session=ref(0)
const createType=computed(()=>mine.value?centerTabs.find(t=>t.label===route.query.create)?.type:undefined)
const auth=ref<Resource>()
const member=computed(()=>platform.currentUser.id)
const preview=ref<Resource[]>([])
function closeDialogs(){
  picking.value=false
  popup.value=undefined
  editing.value=undefined
  auth.value=undefined
}
watch([()=>demo.scene,()=>route.query.view,member],([scene])=>{
  closeDialogs()
  session.value++
  search.value=''
  preview.value=!scene||scene==='empty'?[]:b.resources.filter(r=>scene!=='expired'||needsAuth(r))
    .map(r=>({...r,owned:scene!=='fresh',enabled:scene==='expired',authorized:scene==='disabled'}))
},{immediate:true})
const resources=computed(()=>demo.scene?preview.value:b.resources)
const visible=computed(()=>resources.value.filter(r=>mine.value?r.owned:!r.personal && !r.shared))
const detail=computed(()=>visible.value.find(r=>r.id===route.query.detail && !resourceDialogType(r)))
const selected=computed(()=>detail.value ?? visible.value.find(r=>r.id===popup.value?.id))
const items=computed(()=>visible.value.filter(r=>(filter.value==='全部'||r.type===filter.value) && (r.name+r.type+r.desc).toLowerCase().includes(search.value.trim().toLowerCase())))
const cards=computed(()=>items.value.map(resourceCard))
const pending=(r:Resource)=>needsAuth(r)&&!r.authorized
const personalOptions=computed(()=>demo.scene?[]:b.personalOptions)
const configuring=computed(()=>mine.value?visible.value.find(r=>r.editable && r.id===route.query.configure):undefined)
const editorType=computed(()=>configuring.value?.type ?? createType.value)
const pickerType=computed(()=>createType.value ?? centerTab(filter.value==='全部'?tab.value.type:filter.value).type)
function apply(r:Resource,remove=false){
  if(!demo.scene)return b.configure(r,remove)
  const target=preview.value.find(item=>item.id===r.id)
  if(!target)return false
  Object.assign(target,r,{owned:!remove,enabled:!remove&&r.enabled})
  return true
}
function activate(r:Resource) {
  popup.value=undefined
  if(!r.owned){
    if(apply({...r,enabled:true}))ElMessage.success('已添加到我的资源，并在智能助理中启用')
  }else if(pending(r))auth.value=r
  else edit(r)
}
function toggle(r:Resource){
  apply({...r,enabled:!r.enabled})
}
watch(()=>route.query.detail,closeDialogs)
watch(()=>route.query.configure,()=>{session.value++})
watch([member,()=>demo.scene],()=>{
  if(route.query.configure||route.query.create)router.replace({path:'/resources',query:{view:'mine'}})
})
watch(()=>route.fullPath,()=>{popup.value=undefined})
watch([()=>route.query.detail,detail],([id,current])=>{
  if(id && !current){
    ElMessage.warning('资源不存在或已不可用')
    router.replace(listLocation.value)
  }
},{immediate:true})
watch(visible,list=>{
  if(editing.value && !list.some(r=>r.id===editing.value?.id))closeDialogs()
})
function edit(r?:Resource){
  if(!r){picking.value=true;return}
  popup.value=undefined
  if(r.editable){
    router.push({path:'/resources',query:{view:'mine',type:centerTab(r.type).label,configure:r.id}})
  }else editing.value={...r}
}
function create(type:ResourceType){
  picking.value=false
  const location={path:'/resources',query:{view:'mine',type:centerTab(type).label,create:centerTab(type).label}}
  if(createType.value)router.replace(location)
  else router.push(location)
}
function addExisting(r:Resource){
  if(!personalOptions.value.some(item=>item.id===r.id))return
  const enabled={...r,enabled:true,scope:'智能助理和工作台' as const}
  if(apply(enabled))saved(enabled)
}
async function saved(r:Resource){
  const updating=!!configuring.value
  if(demo.scene){
    if(updating)apply(r)
    else preview.value.unshift(r)
  }
  picking.value=false
  search.value=''
  await router.replace({path:'/resources',query:{view:'mine',type:centerTab(r.type).label}})
  session.value++
  ElMessage.success(updating?'已保存资源配置':r.enabled?'已添加到我的资源，并在智能助理中启用':'已添加到我的资源，当前已停用')
}
function save(){
  if(editing.value && apply(editing.value)){
    editing.value=undefined
    ElMessage.success('已保存资源配置')
  }
}
async function remove(r:Resource){
  const account=member.value
  const scene=demo.scene
  try { await ElMessageBox.confirm('移除后，智能助理和工作台将不再自动使用此资源。'+(r.personal?'个人原件会保留，可重新添加。':r.shared?'共享原件会保留。':'仍可从资源中心重新添加。'),'移除「'+r.name+'」',{confirmButtonText:'移除',cancelButtonText:'取消',type:'warning'}) }
  catch{return}
  if(account!==member.value || scene!==demo.scene)return
  if(detail.value?.id===r.id)await router.replace(listLocation.value)
  closeDialogs()
  if(apply(r,true))ElMessage.success('已从我的资源移除')
}
function authorize(){
  if(!auth.value || !demo.scene)return
  auth.value.authorized=true
  ElMessage.success('已完成模拟授权')
  auth.value=undefined
}
watch(()=>route.query.id,id=>{
  const r=b.owned.find(item=>item.id===id)
  if(r)router.replace({path:'/resources',query:{type:centerTab(r.type).label,view:'mine'}}).then(()=>{if(b.owned.some(item=>item.id===r.id))edit(r)})
},{immediate:true})
</script>
<template>
  <ResourceCatalog :resources="resources" v-if="!mine" v-show="!detail" @edit="edit" @open="popup=$event" @activate="activate"/>
  <ResourceDirectory v-else v-show="!detail&&!editorType" v-model:search="search" title="我的资源" placeholder="搜索我的资源"
    :parent="{label:'资源中心',to:{path:'/resources',query:{type:tab.label}}}"
    :tabs="filters" :active="filter" @select="selectFilter">
    <template #actions>
      <small class="muted totals">共 {{ items.length }} 项 · {{ items.filter(r=>r.enabled&&!pending(r)).length }} 项可用</small>
      <ElButton type="primary" :icon="Plus" @click="edit()">添加个人资源</ElButton>
    </template>
    <div v-if="cards.length" class="resource-grid">
      <PortalResourceCard v-for="card in cards" :key="card.r.id" :card="card" mode="mine"
        @open="popup=card.r" @activate="activate(card.r)"
        @toggle="toggle(card.r)" @edit="edit(card.r)" @remove="remove(card.r)"/>
    </div>
    <div v-else class="p-empty">{{ !search&&filter==='全部'?'还没有添加资源':'暂无匹配的资源' }}　
      <RouterLink class="theme-link" :to="{path:'/resources',query:{type:centerTab(filter).label}}">浏览资源</RouterLink>
    </div>
  </ResourceDirectory>
  <ResourcePicker v-if="picking" :initial="pickerType" :existing="personalOptions"
    @close="picking=false" @create="create" @add="addExisting"/>
  <KeepAlive :key="session" :max="6">
    <PersonalResourceEditor v-if="editorType" :key="configuring?.id ?? editorType" :type="editorType"
      :item="configuring" :demo="!!demo.scene" @pick="picking=true" @saved="saved"/>
  </KeepAlive>
  <ResourceDetail v-if="selected&&!editorType" :key="selected.id" :item="selected"
    :parent="{label:directoryTitle,to:listLocation}" @close="popup=undefined" @activate="activate" @remove="remove"/>
    <ElDialog :model-value="!!editing" @close="editing=undefined" title="资源配置" align-center width="min(450px,94vw)" destroy-on-close>
      <template #header="{titleId,close}">
        <DetailBreadcrumbs :parent="{label:detail?.name || directoryTitle,action:close}"
          :title="detail?'资源配置':editing?.name || '资源配置'"
          :title-id="titleId" heading="h2"/>
      </template>
      <form class="portal-popup" v-if="editing" @submit.prevent="save">
        <div class="p-form">
          <b class="line"><Tile :item="resourceCard(editing)"/>{{ centerTab(editing.type).label }}配置</b><p class="quiet">{{ editing.desc }}</p>
          <label>个人使用偏好<input v-model="editing.config" maxlength="120" placeholder="例如，默认使用中文输出"/></label>
          <label>生效范围<select v-model="editing.scope"><option v-for="scope in scopes" :key="scope">{{ scope }}</option></select></label>
          <div class="line">启用资源<ElSwitch v-model="editing.enabled" aria-label="启用资源"/></div>
          <small v-if="editing.enabled && editing.scope!=='仅工作台'">启用后，智能助理可按需使用这项资源。</small>
          <div class="p-foot">
            <button type="button" class="p-btn remove" style="margin-right:auto" @click="remove(editing)">移除</button>
            <button type="button" class="p-btn" @click="editing=undefined">取消</button><button class="p-btn blue">保存配置</button></div>
        </div>
      </form>
    </ElDialog>
    <ElDialog :model-value="!!auth" @close="auth=undefined" title="模拟账号授权" align-center width="min(416px,94vw)">
      <template #header="{titleId,close}">
        <DetailBreadcrumbs :parent="{label:detail?.name || directoryTitle,action:close}" title="模拟账号授权"
          :title-id="titleId" heading="h2"/>
      </template>
      <div class="portal-popup" v-if="auth"><div class="p-form">
        <b class="line"><Tile :item="resourceCard(auth)"/>{{ auth.name }}</b>
        <p>{{'将使用'+platform.currentUser.name+'的演示账号。'+auth.desc}}</p>
        <small>原型不会连接外部服务或获取真实权限。</small>
        <div class="p-foot"><button class="p-btn" @click="auth=undefined">取消</button><button class="p-btn blue" @click="authorize">确认授权</button></div>
      </div></div>
    </ElDialog>
</template>
<style scoped>
.totals { margin-right:8px }
@container (max-width:540px) {
  .totals { margin-right:0 }
}
</style>
