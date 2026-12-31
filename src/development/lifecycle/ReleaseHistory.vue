<script setup lang="ts">
import { computed, ref } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { ElDialog, ElMessageBox } from 'element-plus'
import { ChevronDown, History, Search } from 'lucide-vue-next'
import type { ReleaseRecord, Resource, Version } from '../smart/objects'
import { useBuilder } from '../smart/store'
import { dateLabel } from '../spaces/store'
import { methods } from './channels'
import { isApp, scopeText, usePublications, type Submission } from './publication'
import { releaseHistory, snapshots } from './versions'

const props=defineProps<{item:Resource;pending:boolean;versionLink:RouteLocationRaw}>()
const emit=defineEmits<{close:[];resume:[item:Resource,version:Version,request?:Submission]}>()
const b=useBuilder(),pub=usePublications()
const visible=ref(true),expanded=ref(''),action=ref(''),method=ref(''),state=ref(props.pending?'待审批':''),query=ref('')
const states=['已暂存','待审批','已发布','已驳回','已撤回','发布失败','已下架']
type Entry=Submission|ReleaseRecord
function operation(e:Entry){
  if(e.action==='下架'||e.action==='修改范围'||e.action==='回滚发布'||e.action==='首次发布')return e.action
  if(e.action==='发布'||e.targets?.some(t=>t.previous&&t.previous!==e.tag))return '更新发布'
  if(e.targets?.length&&e.targets.every(t=>!t.previous))return '新增发布渠道'
  return e.action
}
function change(e:Entry){
  if(e.action==='下架')return e.tag+' → 下架'
  // 标题概括应用版本变化，详情保留每个渠道在本次发布前的实际版本。
  if(e.action==='发布'&&e.previous&&e.previous!==e.tag)return e.previous+' → '+e.tag
  const previous=e.targets?.length?[...new Set(e.targets.map(t=>t.previous))]:[e.previous]
  if(previous.length>1)return '多个渠道 → '+e.tag
  return previous[0]&&previous[0]!==e.tag?previous[0]+' → '+e.tag:e.tag
}
const entries=computed(()=>{
  const o=props.item
  const versions=new Map(snapshots(o).map(v=>[v.tag,v]))
  const requests=new Map(pub.requests.filter(r=>r.object===o.id).map(r=>[r.id,r]))
  const owner=b.directory.creator(b.directory.current)
  function row(e:Entry,key:string,status:string,request?:Submission){
    const at='status' in e?e.reviewedAt||e.at:e.at
    const channels=e.targets?.map(t=>t.type)??('channels' in e?e.channels:[])
    const scope=channels.join('、')||(!isApp(o)&&e.settings?scopeText(e.settings):'')
    return {key,e,request,version:versions.get(e.tag),status,at,scope,label:operation(e),change:change(e),actor:e.actor||owner}
  }
  // 发布执行后以实际结果替换申请，分渠道审批的记录仍按各自申请编号展示。
  const rows=releaseHistory(o).map((r,i)=>{
    const request=r.requestId?requests.get(r.requestId):undefined
    if(r.requestId)requests.delete(r.requestId)
    return row(r,r.requestId||'record-'+i,r.error?'发布失败':r.action==='下架'?'已下架':'已发布',request)
  })
  for(const r of requests.values())rows.push(row(r,r.id,r.status==='已通过'?'已发布':r.status==='草稿'?'已暂存':r.status,r))
  return rows.sort((a,b)=>b.at-a.at)
})
const actions=computed(()=>[...new Set(entries.value.map(r=>r.label))])
const results=computed(()=>entries.value.filter(r=>
  (!action.value||action.value===r.label)&&(!state.value||state.value===r.status)&&
  (!method.value||r.scope.includes(method.value))&&
  [r.change,r.e.note,r.actor,r.scope,r.e.reviewer].join(' ').toLowerCase().includes(query.value.trim().toLowerCase())))
function canEdit(r:Submission){
  return b.directory.publish&&(r.user===b.directory.me||b.directory.manage)
}
async function withdraw(r:Submission){
  const confirmed=await ElMessageBox.confirm('撤回「'+r.settings.name+'」'+r.tag+' 的发布申请？','撤回申请',
    {confirmButtonText:'确认撤回',cancelButtonText:'取消'}).catch(()=>false)
  if(!confirmed)return
  pub.withdraw(r)
  if(r.status==='已撤回')state.value=''
}
</script>

<template>
  <ElDialog v-model="visible" :title="'发布记录 · '+item.config.name" class="lc-dialog history-dialog"
    width="720px" append-to-body align-center destroy-on-close @closed="emit('close')">
    <div class="filters">
      <select v-model="action" aria-label="操作类型"><option value="">全部操作</option><option v-for="a in actions" :key="a">{{a}}</option></select>
      <select v-model="state" aria-label="状态"><option value="">全部状态</option><option v-for="s in states" :key="s">{{s}}</option></select>
      <select v-if="isApp(item)" v-model="method" aria-label="发布方式"><option value="">全部方式</option><option v-for="m in methods" :key="m">{{m}}</option></select>
      <label class="search"><Search :size="15"/><input v-model="query" type="search" aria-label="搜索发布记录" placeholder="搜索版本、说明或操作人"/></label>
    </div>
    <ol v-if="results.length" class="timeline" aria-label="发布记录时间线">
      <li v-for="r in results" :key="r.key" :class="{'lc-good':r.status==='已发布','lc-warn':r.status==='待审批','lc-bad':['发布失败','已驳回'].includes(r.status)}">
        <div class="lc-row heading">
          <h3>{{r.label}}</h3><span class="transition">{{r.change}}</span>
          <span class="lc-end">{{r.status}}</span>
        </div>
        <div v-if="r.scope" class="scope">{{r.scope}}</div>
        <div v-if="r.e.note" class="note">发布说明　{{r.e.note}}</div>
        <div v-if="r.e.error" class="lc-error">{{r.e.error}}</div>
        <div v-if="r.status==='已驳回'&&r.e.reviewNote" class="lc-error">驳回原因　{{r.e.reviewNote}}</div>
        <div class="lc-row meta">
          <span class="lc-note">{{r.actor}} · {{r.at?dateLabel(r.at,true):'—'}}</span>
          <div class="lc-row lc-end actions">
            <button class="lc-link toggle" :aria-expanded="expanded===r.key" @click="expanded=expanded===r.key?'':r.key">
              {{expanded===r.key?'收起详情':'查看详情'}}<ChevronDown :size="14"/>
            </button>
            <template v-if="r.request&&canEdit(r.request)">
              <button v-if="r.status==='待审批'" class="lc-link" @click="withdraw(r.request)">撤回</button>
              <button v-else-if="r.version&&(r.status==='已暂存'||(['已撤回','已驳回','发布失败'].includes(r.status)&&!pub.blocked(item.id,r.request.targets)))"
                class="lc-link" @click="emit('resume',item,r.version,r.request)">{{r.status==='已暂存'?'继续编辑':r.status==='发布失败'?'重试':'重新提交'}}</button>
            </template>
            <button v-else-if="!r.request&&r.e.error&&r.version&&b.directory.publish" class="lc-link" @click="emit('resume',item,r.version)">重试</button>
          </div>
        </div>
        <div v-if="expanded===r.key" class="lc-box details">
          <template v-if="r.e.targets?.length">
            <div v-for="t in r.e.targets" :key="t.type" class="lc-row">
              <b>{{t.type}}</b><span class="lc-end">{{t.previous||'未上线'}} → {{r.e.action==='下架'?'下架':r.e.tag}}</span>
            </div>
          </template>
          <span v-else>版本变更　{{r.e.previous||'未上线'}} → {{r.e.action==='下架'?'下架':r.e.tag}}</span>
          <span v-if="r.request?.reviewedAt">提交时间　{{dateLabel(r.request.at,true)}}</span>
          <span v-if="r.e.reviewer">审批人　{{r.e.reviewer}} · {{r.e.reviewNote||'无审批意见'}}</span>
          <span v-if="r.version?.dependencies?.length">依赖版本　{{r.version.dependencies.map(d=>d.name+' '+d.tag).join('、')}}</span>
          <RouterLink class="lc-link" :to="versionLink" @click="visible=false">查看版本历史</RouterLink>
        </div>
      </li>
    </ol>
    <div v-else class="empty"><History :size="30"/>{{entries.length?'没有符合条件的发布记录':'暂无发布记录'}}</div>
  </ElDialog>
</template>

<style scoped>
.filters { display:flex; flex-wrap:wrap; gap:8px; position:sticky; top:-2px; z-index:1; background:white; padding:2px 0 12px }
.filters select,.search { border:1px solid #dce2eb; border-radius:7px; height:32px; color:#485261; background:white; font-size:13px; padding:0 8px; min-width:0 }
.filters select { cursor:pointer; flex:1 0 102px }
.search { flex:2 1 195px; display:flex; align-items:center; gap:6px; color:#798596 }
.search input { min-width:0; flex:1; font:inherit; color:#343e4c; border:none; outline:none }
.search:focus-within,.filters select:focus-visible { outline:1px solid var(--el-color-primary) }
.timeline { margin:0; padding:0 2px 0 6px; list-style:none; font-size:13px }
.timeline li { position:relative; padding:14px 0 16px 22px; line-height:1.6; --marker:var(--dot,#8996a8) }
.timeline li:not(:last-child)::before { content:''; position:absolute; left:0; top:26px; height:100%; width:1px; background:#e4e8ef }
.timeline li::after { content:''; position:absolute; left:-4px; top:21px; width:9px; height:9px; border-radius:50%; background:var(--marker); box-shadow:0 0 0 4px white }
.heading h3 { color:#202735 }
.heading .lc-end { color:color-mix(in srgb,var(--marker) 76%,#172035) }
.transition { font-weight:500; color:#44516a; font-variant-numeric:tabular-nums }
.scope,.note,.meta,.lc-error { margin-top:5px }
.scope { color:#53637b }
.note { white-space:pre-wrap }
.actions { gap:14px }
.toggle { display:inline-flex; align-items:center; gap:3px }
.toggle[aria-expanded=true] svg { transform:rotate(180deg) }
.details { margin-top:12px; gap:6px }
.empty { display:grid; justify-items:center; gap:10px; padding:56px 0; color:#7d899b }
</style>
