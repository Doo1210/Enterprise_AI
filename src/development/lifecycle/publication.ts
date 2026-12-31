import { publishEnterprise } from './enterprise'
import { syncExperience } from './experience'
import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { usePlatformStore } from '@/business/stores/platform'
import { memberItems } from '../spaces/grants'
import { agentIcon } from '../smart/agentProfile'
import { roleAccess } from '../spaces/permissions'
import { objectsKey, qualityKey, readDemo, useSpaces, writeDemo } from '../spaces/store'
import { kinds, uid, type Config, type ReleaseRecord, type ReleaseSettings, type Resource, type Version } from '../smart/objects'
import { releaseHistory, snapshots } from './versions'
import { available, channelFor, enterprise, migrateSdk, targetIssue, type Target } from './channels'
import { simulate, type Quality } from './quality'

export const publishKinds=['agents','apps','skills','tools','knowledge','flows'] as const
export const isApp=(o:Resource)=>o.kind==='agents'||o.kind==='apps'
export const publishable=(o:Resource)=>publishKinds.some(k=>k===o.kind)
export const currentRelease=(o:Resource)=>releaseHistory(o).find(r=>!r.error)
export const wasLive=(o:Resource,v:Version)=>releaseHistory(o).some(r=>!r.error&&r.tag===v.tag)
export function defaults(o:Resource,v:Version):ReleaseSettings {
  const c:Config=JSON.parse(v.content)
  return {name:c.name,description:c.description,icon:o.kind==='agents'?agentIcon(c.icon):'',scope:isApp(o)?'全企业':'企业共享',category:'通用',recipients:[]}
}
export function scopeText(settings:ReleaseSettings){
  return settings.recipients.length?settings.scope+' · '+settings.recipients.join('、'):settings.scope
}
export type Action=ReleaseRecord['action']
export type Submission={
  id:string; space:string; object:string; kind:Resource['kind']; tag:string; previous?:string
  at:number; user:string; actor:string; action:Action; settings:ReleaseSettings; note:string
  dependencies:string[]; status:'草稿'|'待审批'|'已驳回'|'已撤回'|'已通过'|'已发布'|'发布失败'
  targets?:Target[]
  reviewer?:string; reviewNote?:string; reviewedAt?:number; error?:string
}
export type Selection=Pick<Submission,'action'|'tag'|'object'|'settings'|'note'|'targets'>
export function inspect(objects:Resource[],o:Resource,v:Version,grantIssue:(ids?:string[])=>string){
  const {trace}=simulate(objects,{...o,versions:[v]},'',true,true,[],grantIssue)
  return trace
}
function apply(o:Resource,request:Submission,objects:Resource[],quality:Quality|undefined,grantIssue:(ids?:string[])=>string){
  const {tag,previous,actor,action,note,settings,reviewer,reviewNote}=request
  const v=snapshots(o).find(x=>x.tag===tag)
  const targets=request.targets
  const stale=targets?.length?targets.some(t=>!quality||channelFor(quality.channels,o,t.type)?.tag!==t.previous):previous!==o.versions[0]?.tag
  const error=!v?'找不到所选版本':stale?'线上版本已变化，请重新提交':
    action==='下架'?'':inspect(objects,o,v,grantIssue).find(t=>t.error)?.error
  const channels=targets?.map(t=>t.type)||quality?.channels.filter(c=>c.object===o.id&&c.enabled&&!c.draft).map(c=>c.type)||[]
  const record:ReleaseRecord={tag,previous,actor,action,note,settings,at:Date.now(),requestId:request.id,reviewer,reviewNote,error,channels,targets}
  o.releases=[record,...releaseHistory(o)]
  if(error||!v){
    request.status='发布失败'
    request.error=error
    return
  }
  if(action==='下架'){
    for(const c of quality?.channels||[])if(c.object===o.id&&!c.draft){c.enabled=false;c.tag=undefined}
    o.candidates=snapshots(o)
    o.versions=[]
  }else{
    if(quality)for(const target of targets||[]){
      const existing=channelFor(quality.channels,o,target.type)
      const next={...target,object:o.id,tag,enabled:true,draft:false}
      if(existing)Object.assign(existing,next)
      else quality.channels.push(next)
    }
    o.candidates=o.candidates?.filter(x=>x.tag!==tag)
    o.versions=[v,...o.versions.filter(x=>x.tag!==tag)]
  }
  if(quality&&(action==='下架'||targets?.some(t=>t.type==='体验链接'))){
    const link=channelFor(quality.channels,o,'体验链接')
    if(link)syncExperience(o,link)
  }
  request.status=reviewer?'已通过':'已发布'
}

const key='enterpriseai.studio.publications.v1'
export const usePublications=defineStore('studio-publications',()=>{
  const directory=useSpaces()
  const platform=usePlatformStore()
  const approval=ref(readDemo<boolean>(key+'.approval')??false)
  const all=ref(readDemo<Submission[]>(key)??[])
  for(const r of all.value)migrateSdk(r.targets)
  watch(approval,value=>writeDemo(key+'.approval',value),{flush:'sync'})
  watch(all,value=>writeDemo(key,value),{deep:true})
  window.addEventListener('pageshow',event=>{
    if(event.persisted&&((readDemo<boolean>(key+'.approval')??false)!==approval.value||
       JSON.stringify(readDemo(key)??[])!==JSON.stringify(all.value)))location.reload()
  })
  const requests=computed(()=>all.value.filter(r=>r.space===directory.current.id))
  const reviews=computed(()=>all.value.filter(r=>r.status==='待审批'||r.reviewedAt))
  function pending(id:string){
    return requests.value.find(r=>r.object===id&&r.status==='待审批')
  }
  function blocked(id:string,targets?:Target[]){
    const r=pending(id)
    if(!r)return false
    return approval.value||!r.targets?.length||!targets?.length||
      targets.some(t=>t.type===enterprise||r.targets?.some(prev=>prev.type===t.type))
  }
  function withdraw(r:Submission){
    if(!directory.publish||pending(r.object)!==r||(!directory.manage&&r.user!==directory.me))return
    r.status='已撤回'
    directory.log('发布','撤回申请',r.settings.name,r.tag)
  }
  function submit(selection:Selection,objects:Resource[],quality:Quality,draft:boolean,existing?:Submission){
    const o=objects.find(x=>x.id===selection.object)
    const v=o&&snapshots(o).find(x=>x.tag===selection.tag)
    if(!o||!v||!publishable(o)||!directory.publish||(!draft&&blocked(o.id,selection.targets)))return
    const companyChannel=quality.channels.find(c=>c.object===o.id&&c.type===enterprise&&c.enabled&&!c.draft)
    const targets:Target[]|undefined=selection.action==='下架'&&companyChannel?[{type:enterprise,previous:companyChannel.tag}]:selection.targets
    if(isApp(o)&&selection.action!=='下架'&&(!targets?.length||targets.some(t=>!available(o).includes(t.type)||(!draft&&targetIssue(t)))))return
    const r:Submission={...selection,targets,settings:{...selection.settings,recipients:[...selection.settings.recipients]},id:uid(),kind:o.kind,
      at:Date.now(),space:directory.current.id,actor:directory.nameOf(directory.me),user:directory.me,
      previous:o.versions[0]?.tag,status:draft?'草稿':'待审批',
      dependencies:[...(v.dependencies||[]).map(d=>d.name+' '+d.tag),
        ...((JSON.parse(v.content) as Config).enterpriseRefs||[]).map(id=>{
          const item=directory.enterpriseItems.get(id)
          return item?item.type+' · '+item.name:'不可用的企业资源'
        })]}
    if(existing?.status==='草稿'&&requests.value.includes(existing))all.value=all.value.filter(x=>x!==existing)
    // 企业渠道始终交由后台确认。启用全局审批时，所有勾选的渠道共同提交审批。
    if(!draft&&!approval.value){
      const admin=targets?.find(t=>t.type===enterprise)
      const direct=targets?.filter(t=>t.type!==enterprise)
      if(admin&&direct?.length){
        r.targets=direct
        all.value.unshift({...r,id:uid(),targets:[admin]})
        directory.log('发布','提交企业管理后台',r.settings.name,r.tag)
      }
      if(!admin||direct?.length)apply(o,r,objects,quality,grantCheck(r.space))
    }
    all.value.unshift(r)
    directory.log('发布',draft?'保存发布申请':r.status==='待审批'?'提交审批':r.error?'发布失败':r.action+kinds[o.kind].title,r.settings.name,r.error||r.tag)
    return r
  }
  function grantCheck(id:string,user=directory.me){
    const space=directory.catalog.find(s=>s.id===id)
    const grants=space?memberItems(space,directory.enterpriseItems,platform,user):[]
    return (ids?:string[])=>ids?.some(id=>!grants.some(g=>g.id===id&&g.available))?'企业资源授权不可用':''
  }
  // 后台只展示提交时的申请信息。通过时按空间和版本号重新校验，保留保存的草稿。
  function decide(id:string,approved:boolean,reviewer:string,note:string){
    const r=reviews.value.find(x=>x.id===id&&x.status==='待审批')
    if(!r)return '申请已处理或已撤回'
    const space=directory.catalog.find(s=>s.id===r.space)
    r.reviewer=reviewer
    r.reviewedAt=Date.now()
    r.reviewNote=note
    if(!approved)r.status='已驳回'
    else {
      const member=space?.members.find(m=>m.id===r.user)
      const objects=readDemo<Resource[]>(objectsKey(r.space))||[]
      const o=objects.find(x=>x.id===r.object)
      if(!space||space.disabled||!member||!directory.eligible.some(u=>u.id===r.user)||!roleAccess(member.role,space.developerPublish).publish||!o){
        r.status='发布失败'
        r.error='对象或开发空间不可用，或申请人已失去发布权限'
      }else{
        const quality=readDemo<Quality>(qualityKey(r.space))
        migrateSdk(quality?.channels)
        apply(o,r,objects,quality,grantCheck(r.space,r.user))
        if(!r.error&&isApp(o)&&r.targets?.some(t=>t.type===enterprise)){
          const version=snapshots(o).find(v=>v.tag===r.tag)!
          publishEnterprise(o,version,r,space.name)
        }
        if(quality)writeDemo(qualityKey(r.space),quality)
        writeDemo(objectsKey(r.space),objects)
      }
    }
    space?.events.unshift({at:r.reviewedAt,actor:reviewer,kind:'发布',action:r.status==='已通过'?r.action+kinds[r.kind].title:r.status,target:r.settings.name,detail:r.error||note||r.tag})
    return ''
  }
  return {approval,requests,reviews,pending,blocked,withdraw,submit,decide}
})
