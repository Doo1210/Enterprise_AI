<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElButton, ElDropdown, ElDropdownMenu, ElDropdownItem, ElInput, ElMessage } from 'element-plus'
import { ChevronDown, Inbox, Plus, Search } from 'lucide-vue-next'
import PageHeader from '@/business/components/PageHeader.vue'
import ListPagination from '@/business/components/ListPagination.vue'
import { useListPaging } from '@/business/useListPaging'
import { themeVars } from '@/business/themeColors'
import { useShell } from '@/store'
import { useBuilder } from '../smart/store'
import { kinds, type Resource, type Version } from '../smart/objects'
import ObjectIcon from '../smart/ObjectIcon.vue'
import { dateLabel } from '../spaces/store'
import { objectLink } from './quality'
import { hasVersion, releaseHistory, snapshots } from './versions'
import { isApp, publishable, publishKinds, usePublications, wasLive, type Submission } from './publication'
import ReleaseHistory from './ReleaseHistory.vue'
import { useReleaseHistory } from './useReleaseHistory'
import Channels from './Channels.vue'
import ReleaseWizard from './ReleaseWizard.vue'
import '@/business/styles.css'
import './center.css'
import { activeTags, methods } from './channels'
import VersionManager from './VersionManager.vue'

const b=useBuilder(),pub=usePublications(),shell=useShell(),route=useRoute(),router=useRouter()
const tabs={versions:'发布列表',channels:'发布渠道'}
const tab=computed(()=>route.query.tab==='channels'?'channels':'versions')
const showHistory=useReleaseHistory()
const items=computed(()=>b.w.objects.filter(o=>publishable(o)&&(!isApp(o)||hasVersion(o))))
// 旧书签指向尚无版本的应用时，直接打开对应开发页。
watch(()=>route.query.object,id=>{
  if(route.path!=='/release'||typeof id!=='string'||route.query.publish)return
  const o=b.find(id)
  if(o&&isApp(o)&&!hasVersion(o))router.replace(objectLink(o))
},{immediate:true})
const selected=computed(()=>items.value.find(o=>o.id===route.query.object))
const legacyRecords=computed(()=>route.query.tab==='records'||route.query.tab==='requests')
const historyItem=computed(()=>{
  const id=route.query.history||(legacyRecords.value&&route.query.object)
  return id?items.value.find(o=>o.id===id):undefined
})
function closeHistory(){
  router.replace({query:{...route.query,history:undefined,pending:undefined,tab:legacyRecords.value?undefined:route.query.tab}})
}
const query=ref(''),filter=ref(''),method=ref(''),type=ref('')
const wizard=ref<InstanceType<typeof ReleaseWizard>>()
// 只消费一次跳转参数，关闭后刷新或返回时不再弹出发布窗口。
watch([()=>route.query.publish,wizard],([tag,dialog])=>{
  if(typeof tag!=='string'||!dialog||route.path!=='/release')return
  const o=selected.value
  const version=o&&snapshots(o).find(v=>v.tag===tag)
  router.replace({path:'/release',query:{object:o?.id}})
  if(!o||!isApp(o)||!version)return ElMessage.warning('未找到指定的应用版本，请重新选择。')
  if(!b.directory.publish)return ElMessage.warning('当前账号没有发布权限。')
  dialog.open(o,version)
},{flush:'post'})
const owner=computed(()=>b.directory.creator(b.directory.current))
const states={
  versions:['待创建','未发布','待更新','已发布','审批中','已下架','已停用'],
  channels:['已启用','已停用','待审批'],
}
const filtered=computed(()=>items.value.filter(o=>(!type.value||type.value===o.kind)&&(!selected.value||o===selected.value)))
const apps=computed(()=>filtered.value.filter(isApp))
const options=computed(()=>tab.value==='channels'?apps.value:filtered.value.filter(hasVersion))
const statusOptions=computed(()=>tab.value==='versions'&&filtered.value.every(hasVersion)
  ?states.versions.filter(s=>s!=='待创建'):states[tab.value])
watch(statusOptions,values=>{if(filter.value&&!values.includes(filter.value))filter.value=''})
const matches=(state:string,...values:unknown[])=>(!filter.value||state===filter.value)&&values.join(' ').toLowerCase().includes(query.value.trim().toLowerCase())
const versions=computed(()=>filtered.value.flatMap(o=>{
  const v=snapshots(o)[0]
  const pending=pub.pending(o.id)
  const tags=activeTags(b.quality.channels,o)
  const last=releaseHistory(o).find(r=>!r.error&&r.action!=='下架')
  const state=pending?'审批中':!v?'待创建':!last?'未发布':!o.versions.length?'已下架':
    !tags.length?'已停用':!wasLive(o,v)?'待更新':'已发布'
  return matches(state,o.config.name,v?.tag,v?.note,v?.author,...tags,last?.actor,pending?.actor)?[{o,v,state,tags,pending,last}]:[]
}))
const count=computed(()=>versions.value.length)
const paging=useListPaging({directory:()=>[b.directory.current.id,'release',selected.value?.id,tab.value].join('/'),rows:true,
  total:()=>count.value,filters:()=>[type.value,query.value,method.value,filter.value]})
function select(next:string){
  router.push({path:'/release',query:{object:selected.value?.id,tab:next==='versions'?undefined:next}})
}
function reset(){query.value=filter.value=method.value=type.value=''}
watch([tab,selected,()=>b.directory.current.id],reset)
function resume(item:Resource,version:Version,request?:Submission){
  closeHistory()
  wizard.value?.open(item,version,request?.action==='下架'?'下架':undefined,request)
}
const canRollback=(o:Resource)=>snapshots(o).some(v=>v.tag!==o.versions[0]?.tag&&wasLive(o,v))
const versionLink=(o:Resource)=>({path:isApp(o)?'/release':objectLink(o).path,query:{object:o.id,section:'versions'}})
</script>
<template>
  <VersionManager v-if="selected&&isApp(selected)&&route.query.section==='versions'"
    :key="selected.id" :item="selected" :parent="{label:'发布管理',to:'/release'}"/>
  <div v-else class="business-root lc-center" :style="themeVars(shell.logos.theme)">
    <section class="page-surface page-with-control-inset list-page">
      <PageHeader title="发布管理">
        <template #actions>
          <ElButton v-if="b.directory.publish" type="primary" :icon="Plus" :disabled="!options.length" @click="wizard?.open(selected,undefined,undefined,undefined,options)">发起发布</ElButton>
        </template>
        <nav class="page-tabs" aria-label="发布管理">
          <button v-for="(label,key) in tabs" :key="key" class="page-tab" :aria-current="tab===key?'page':undefined" @click="select(key)">{{label}}</button>
        </nav>
        <div class="page-toolbar page-tab-toolbar">
          <div class="page-toolbar-filters">
            <select v-model="type" class="filter-field" aria-label="对象类型"><option value="">全部类型</option>
              <option v-for="k in tab==='channels'?['agents','apps'] as const:publishKinds" :key="k" :value="k">{{kinds[k].title}}</option>
            </select>
            <select v-if="tab!=='versions'" v-model="method" class="filter-field" aria-label="发布方式"><option value="">全部方式</option><option v-for="m in methods" :key="m">{{m}}</option></select>
            <select v-model="filter" class="filter-field" aria-label="状态"><option value="">全部状态</option><option v-for="s in statusOptions" :key="s">{{s}}</option></select>
            <ElInput v-model="query" :placeholder="tab==='channels'?'搜索应用名称或渠道':'搜索名称、版本或操作人'" :prefix-icon="Search" clearable/>
            <ElButton v-if="selected" @click="router.replace({path:'/release',query:{tab:route.query.tab}})">{{selected.config.name}} ×</ElButton>
          </div>
          <span v-if="tab!=='channels'" class="lc-count">共 {{count}} 条</span>
        </div>
      </PageHeader>
      <Channels v-if="tab==='channels'" :key="b.directory.current.id" :items="apps" :query="query" :filter="filter" :method="method"/>
      <template v-else>
        <div :ref="paging.bind" class="page-body list-scroll">
          <div v-if="!count" class="lc-empty"><Inbox :size="32"/>{{query||filter||method||type?'没有符合条件的结果':'暂无可发布的版本，请先在应用开发或资源中心创建版本'}}</div>
          <table v-else aria-label="发布列表">
            <thead><tr><th>应用 / 资源名称</th><th>最新版本</th><th>生效版本</th><th>发布状态</th><th>最近发布时间</th><th>操作</th></tr></thead>
            <tbody>
              <tr v-for="{o,v,tags,state,pending,last} in paging.slice(versions)" :key="o.id">
                <td><RouterLink class="lc-object" :to="versionLink(o)"><ObjectIcon :kind="o.kind"/><span class="identity"><b class="lc-name">{{o.config.name}}</b><small>{{kinds[o.kind].title}}</small></span></RouterLink></td>
                <td><RouterLink class="lc-link" :to="versionLink(o)">{{v?.tag||'未创建'}}</RouterLink></td>
                <td><RouterLink v-if="isApp(o)&&tags.length>1" class="lc-link" :to="{path:'/release',query:{tab:'channels',object:o.id}}">{{tags.length}} 个版本</RouterLink><template v-else>{{tags[0]||'—'}}</template></td>
                <td>
                  <span class="lc-state" :class="{'lc-good':state==='已发布','lc-warn':pending||state==='待更新'}">{{state}}</span>
                  <small v-if="pending"><button class="lc-link" @click="showHistory(o.id,true)">查看申请</button></small>
                </td>
                <td>{{last?.at?dateLabel(last.at,true):'—'}}<small v-if="last" class="lc-note">{{last.actor||owner}}</small></td>
                <td><div class="lc-actions">
                  <button v-if="v&&b.directory.publish&&(!pending||isApp(o)&&!pub.approval)" class="lc-link" @click="wizard?.open(o,v)">发布</button>
                  <button v-if="v" class="lc-link" @click="showHistory(o.id)">发布记录</button>
                  <RouterLink v-else class="lc-link" :to="versionLink(o)">管理版本</RouterLink>
                  <ElDropdown v-if="v" trigger="click" placement="bottom-end"><button class="lc-row lc-link">更多<ChevronDown :size="13"/></button>
                    <template #dropdown><ElDropdownMenu>
                      <ElDropdownItem @click="router.push(versionLink(o))">版本历史</ElDropdownItem>
                      <ElDropdownItem v-if="isApp(o)" @click="router.push({path:'/release',query:{object:o.id,tab:'channels'}})">发布渠道</ElDropdownItem>
                      <template v-if="b.directory.publish&&o.versions.length&&!pending">
                        <ElDropdownItem :disabled="!canRollback(o)" @click="wizard?.open(o,undefined,'回滚发布')">回滚发布</ElDropdownItem>
                        <ElDropdownItem @click="wizard?.open(o,o.versions[0],'下架')">下架</ElDropdownItem>
                      </template>
                    </ElDropdownMenu></template>
                  </ElDropdown>
                </div></td>
              </tr>
            </tbody>
          </table>
        </div>
        <ListPagination :paging="paging"/>
      </template>
    </section>
  </div>
  <ReleaseWizard :key="b.directory.current.id" ref="wizard" @done="showHistory($event.object)"/>
  <ReleaseHistory v-if="historyItem" :key="historyItem.id" :item="historyItem" :pending="route.query.pending==='1'"
    :version-link="versionLink(historyItem)" @close="closeHistory" @resume="resume"/>
</template>
<style scoped>
.identity { text-align:left; min-width:0 }
.lc-object { max-width:100% }
.identity small { color:var(--muted) }
.page-toolbar-filters { flex-wrap:wrap }
</style>
