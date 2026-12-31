export { dateLabel } from './reports'
import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { ElMessage } from 'element-plus'
import { usePlatformStore } from '@/business/stores/platform'
import { useOrganizationAdminStore } from '@/business/stores/organizationAdmin'

import { useEnterpriseItems } from './grants'
import { roleAccess, type Role } from './permissions'
export { roles, type Role } from './permissions'
export type Member = { id:string; role:Role; joined:number }
export type EventKind = '空间'|'成员'|'权限'|'开发'|'发布'
export type Activity = { at:number; actor:string; account?:string; kind:EventKind; action:string; target:string; detail:string }
export type Meter = { at:number; label:string; model:string; calls:number; tokens:number; tests:number }
export type Space = {
  id:string; name:string; description:string; created:number; personal:boolean; demo:boolean
  disabled?:boolean; grants?:string[]; grantedAt?:Record<string,number>
  members:Member[]; developerPublish:boolean; events:Activity[]; usage:Meter[]
}
const catalogKey='enterpriseai.studio.spaces.v1'
export const qualityKey=(id:string)=>'enterpriseai.studio.quality.v1.'+id
export const objectsKey=(id:string)=>'enterpriseai.studio.objects.v1.'+id
const day=86400000
export function readDemo<T>(key:string):T|undefined {
  try { return JSON.parse(sessionStorage.getItem(key) || 'null')??undefined } catch { return undefined }
}
export function writeDemo(key:string,value:unknown) {
  try { sessionStorage.setItem(key,JSON.stringify(value)) }
  catch { ElMessage.warning('浏览器会话存储不可用，修改仅保留在当前页面') }
}
export const useSpaces=defineStore('studio-spaces',()=>{
  const platform=usePlatformStore()
  const org=useOrganizationAdminStore()
  const enterpriseItems=useEnterpriseItems()
  const me=computed(()=>platform.currentUser.id)
  const people=computed(()=>new Map(platform.users.map(u=>[u.id,u])))
  const eligible=computed(()=>platform.users.filter(u=>org.developmentAccessFor(u)))
  const nameOf=(id:string)=>people.value.get(id)?.name||'已移除账号'
  function init(id:string,name:string,description:string,owner:string,personal=false,demo=false):Space {
    const created=Date.now()-(demo?90*day:0)
    const space:Space={id,name,description,personal,demo,created,developerPublish:false,
      members:[{id:owner,role:'空间所有者',joined:created}],usage:[],events:[]}
    record(space,'空间','创建空间',name,'',owner,created)
    if(demo) {
      const labels=['采购智能体','图纸审查智能体','生产进度工作台']
      const models=['DeepSeek-V3','Qwen3-Plus','DeepSeek-R1']
      const seed=id==='research'?6:id==='factory'?9:2
      for(let i=0;i<30;i++){
        const at=Date.now()-i*day
        const calls=(seed*11+i*17)%83+5
        space.usage.push({at,label:labels[i%3],model:models[(i+Math.floor(i/3))%3],calls,tokens:calls*(543+i*7),tests:1+calls%9})
      }
      record(space,'开发','保存智能体','图纸审查智能体','更新审查要求',owner,Date.now()-2*day)
      record(space,'发布','发布工作台','生产进度工作台','v1.0.0',owner,Date.now()-day)
    }
    return space
  }
  function record(space:Space, kind:EventKind, action:string,target:string, detail='',actor=me.value,at=Date.now()){
    space.events.unshift({at,actor:nameOf(actor),account:people.value.get(actor)?.loginName,kind,action,target,detail})
  }
  function samples(){
    const dev=platform.users.find(u=>u.loginName==='lumingzhe')
    const agent=platform.users.find(u=>u.loginName==='shenzhixia')
    const research=init('research','研发中心','团队协作开发、评测和发布企业应用。','lin',false,true)
    const factory=init('factory','智能制造团队','生产进度、物料管理与制造流程协作。',dev?.id||'lin',false,true)
    const joined=Date.now()-45*day
    if(dev) {
      research.members.push({id:dev.id,role:'空间管理员',joined})
      factory.members.push({id:'lin',role:'开发成员',joined})
    }
    if(agent) {
      research.members.push({id:agent.id,role:'开发成员',joined})
      factory.members.push({id:agent.id,role:'只读成员',joined})
    }
    for(const space of [research,factory]){
      for(const member of space.members.slice(1)) {
        record(space,'成员','添加成员',nameOf(member.id),member.role,space.members[0].id,member.joined)
      }
      space.events.sort((a,b)=>b.at-a.at)
    }
    return [research,factory]
  }
  const catalog=ref(readDemo<Space[]>(catalogKey)??samples())
  const developerCreation=ref(readDemo<boolean>(catalogKey+'.creation')??true)
  watch(developerCreation,value=>writeDemo(catalogKey+'.creation',value))
  function setCreation(value:boolean){
    if(!org.isAdmin || value===developerCreation.value)return
    org.recordSpace('创建策略','creation','调整团队空间创建策略',value?'仅企业管理员':'允许开发者创建',value?'允许开发者创建':'仅企业管理员')
    developerCreation.value=value
  }
  const selected=ref(readDemo<Record<string,string>>(catalogKey+'.selected')??{})
  const personalId=computed(()=>'personal-'+me.value)
  watch(eligible,developers=>{
    const existing=new Set(catalog.value.map(s=>s.id))
    for(const {id:owner} of developers){
      if(!existing.has('personal-'+owner))
        catalog.value.push(init('personal-'+owner,'个人开发空间','仅自己可见，用于个人开发和验证。',owner,true,true))
    }
  },{immediate:true,flush:'sync'})
  watch(catalog,value=>writeDemo(catalogKey,value),{deep:true,immediate:true})
  watch(selected,value=>writeDemo(catalogKey+'.selected',value),{deep:true})
  // 同一标签页跨平台返回时，不能继续使用浏览器缓存的旧权限和草稿。
  window.addEventListener('pageshow',event=>{
    if(event.persisted&&(
      JSON.stringify(readDemo(catalogKey))!==JSON.stringify(catalog.value)
      ||JSON.stringify(readDemo(catalogKey+'.selected')??{})!==JSON.stringify(selected.value)
      ||(readDemo(catalogKey+'.creation')??true)!==developerCreation.value
    ))location.reload()
  })
  const personal=computed(()=>catalog.value.find(s=>s.id===personalId.value)??init(personalId.value,'个人开发空间','',me.value,true))
  const mine=computed(()=>!org.canOpenDevelopment?[]:[personal.value,...catalog.value.filter(s=>!s.personal&&s.members.some(m=>m.id===me.value))].filter(s=>!s.disabled))
  const current=computed(()=>mine.value.find(s=>s.id===selected.value[me.value])??mine.value[0]??personal.value)
  const role=computed(()=>current.value.members.find(m=>m.id===me.value)!.role)
  const access=computed(()=>roleAccess(role.value,current.value.developerPublish))
  const active=computed(()=>org.canOpenDevelopment&&!current.value.disabled)
  const owner=computed(()=>active.value&&access.value.owner)
  const manage=computed(()=>active.value&&access.value.manage)
  const edit=computed(()=>active.value&&access.value.edit)
  const publish=computed(()=>active.value&&access.value.publish)
  const creator=(space:Space)=>nameOf(space.members.find(m=>m.role==='空间所有者')!.id)
  function select(id:string){
    const space=mine.value.find(s=>s.id===id)??mine.value.find(s=>s.name===id)
    if(space) selected.value[me.value]=space.id
    else ElMessage.warning('该空间不存在或当前账号无权访问')
  }
  function validate(name:string,id?:string){
    if(!name.trim()) return '请填写空间名称'
    if(name.trim().length>32) return '空间名称不能超过 32 个字符'
    if(catalog.value.some(s=>s.id!==id&&s.name.toLowerCase()===name.trim().toLowerCase())) return '该空间名称已存在'
    return ''
  }
  function canManageTeam(space:Space){
    return org.isAdmin&&catalog.value.includes(space)&&!space.personal&&!space.disabled
  }
  function audit(space:Space,kind:EventKind,action:string,target:string,detail:string,managed?:Space,before='',after=detail){
    record(space,kind,action,target,detail)
    if(managed||(!space.personal&&(kind==='成员'||kind==='权限'))){
      const name=space.personal?creator(space)+'的'+space.name:space.name
      org.recordSpace(name,space.id,action,before,after)
    }
  }
  function setDisabled(space:Space,disabled:boolean){
    if(!org.isAdmin||!catalog.value.includes(space)||!!space.disabled===disabled)return
    if(!disabled&&!space.personal&&!validOwner(space))return
    space.disabled=disabled
    audit(space,'空间',disabled?'停用空间':'恢复空间',space.name,disabled?'暂停开发访问':'允许成员访问',space,disabled?'正常':'已停用',disabled?'已停用':'正常')
  }
  function transfer(space:Space,id:string){
    if(!org.isAdmin||space.personal||!catalog.value.includes(space)||!eligible.value.some(u=>u.id===id))return false
    if(!space.members.some(m=>m.id===id)){
      space.members.push({id,role:'开发成员',joined:Date.now()})
      audit(space,'成员','添加成员',nameOf(id),'开发成员',space)
    }
    change(id,'空间所有者',space)
    return true
  }
  function validOwner(s:Space){
    return s.members.some(m=>m.role==='空间所有者'&&eligible.value.some(u=>u.id===m.id))
  }
  function references(space:Space,id:string){
    if(space.personal||!org.isAdmin)return []
    const objects=readDemo<import('../smart/objects').Resource[]>(objectsKey(space.id))||[]
    return objects.filter(o=>o.config.enterpriseRefs?.includes(id)||[...o.versions,...o.candidates||[]].some(v=>
      (JSON.parse(v.content) as import('../smart/objects').Config).enterpriseRefs?.includes(id))).map(o=>o.config.name)
  }
  function grant(space:Space,id:string,enabled:boolean){
    const item=enterpriseItems.value.get(id)
    if(!org.isAdmin||space.personal||!catalog.value.includes(space)||(enabled&&space.disabled)||!!space.grants?.includes(id)===enabled||(enabled&&!item?.available))return
    const label=item?.name??id
    space.grants=enabled?[...(space.grants??[]),id]:space.grants!.filter(key=>key!==id)
    space.grantedAt??={}
    if(enabled)space.grantedAt[id]=Date.now()
    else delete space.grantedAt[id]
    const application=item?.type==='智能体'||item?.type==='工作台'
    audit(space,'权限',application?(enabled?'授权企业应用':'取消应用授权'):(enabled?'授权企业资源':'取消资源授权'),label,'仅限开发和调试',space,
      label+(enabled?' · 未授权':' · 已授权'),label+(enabled?' · 已授权':' · 未授权'))
  }
  function create(name:string,desc:string,initial?:{owner:string;members:string[];admins?:string[];readOnly?:boolean;grants?:string[]}){
    const error=validate(name)
    if(error) return error
    if(initial){
      if(!org.isAdmin)return '需要企业管理员权限'
      if(!eligible.value.some(u=>u.id===initial.owner))return '请选择有开发权限的空间所有者'
      if(initial.admins?.some(id=>!eligible.value.some(u=>u.id===id)))return '管理员须拥有开发平台访问权限'
    }else{
      if(!org.canOpenDevelopment)return '当前账号没有开发权限'
      if(!developerCreation.value)return '请联系企业管理员创建团队空间'
    }
    const s=init(crypto.randomUUID(),name.trim(),desc.trim(),initial?.owner??me.value)
    if(initial){
      s.events=[]
      audit(s,'空间','创建空间',s.name,'所有者为'+nameOf(initial.owner),s)
    }
    catalog.value.unshift(s)
    if(initial){
      const team=catalog.value[0]
      add(initial.admins||[],'空间管理员',team)
      add(initial.members,initial.readOnly?'只读成员':'开发成员',team)
      for(const id of initial.grants||[])grant(team,id,true)
    }
    else select(s.id)
    return ''
  }
  function log(kind:EventKind,action:string,target:string,detail=''){
    if(!current.value.disabled)record(current.value,kind,action,target,detail)
  }
  function update(name:string,desc:string,managed?:Space){
    const s=managed??current.value
    if(managed?!canManageTeam(s):!manage.value) return '需要空间管理权限'
    const error=s.personal?'':validate(name,s.id)
    if(error) return error
    const old=s.name
    const previous=s.description
    if(!s.personal) s.name=name.trim()
    s.description=desc.trim()
    audit(s,'空间','修改空间设置',s.name,old!==s.name?'原名称为「'+old+'」':'更新空间简介',managed,old+' · '+previous,s.name+' · '+s.description)
    return ''
  }
  function add(ids:string[],next:Role,managed?:Space){
    const s=managed??current.value
    if((managed?!canManageTeam(s):!manage.value)||s.personal||next==='空间所有者') return
    if(!managed&&next==='空间管理员'&&!owner.value)return
    for(const id of ids) {
      if(!eligible.value.some(u=>u.id===id)||s.members.some(m=>m.id===id)) continue
      s.members.push({id,role:next,joined:Date.now()})
      audit(s,'成员','添加成员',nameOf(id),next,managed,'',nameOf(id)+' · '+next)
    }
  }
  function change(id:string,next:Role|'移除',managed?:Space){
    const s=managed??current.value
    if((s.disabled||managed&&!canManageTeam(s))&&!(managed&&org.isAdmin&&catalog.value.includes(s)&&!s.personal&&next==='空间所有者'))return
    const m=s.members.find(m=>m.id===id)
    if(!m||s.personal||m.role==='空间所有者'||m.role===next) return
    if(!managed&&id===me.value && next==='移除') {
      log('成员','退出空间',nameOf(id))
      delete selected.value[me.value]
      s.members=s.members.filter(x=>x!==m)
      return
    }
    if(!managed&&(!manage.value||id===me.value)) return
    if(!managed&&!owner.value&&(m.role==='空间管理员'||next==='空间管理员'))return
    if(next==='移除'){
      audit(s,'成员','移除成员',nameOf(id),m.role,managed,nameOf(id)+' · '+m.role,'')
      s.members=s.members.filter(x=>x!==m)
      return
    }
    if(next==='空间所有者'){
      if((!managed&&!owner.value)||!eligible.value.some(u=>u.id===id))return
      const previous=s.members.find(x=>x.role==='空间所有者')!
      previous.role='空间管理员'
      audit(s,'权限','转让空间',nameOf(id),nameOf(previous.id)+' → '+nameOf(id),managed,nameOf(previous.id),nameOf(id))
    }
    else audit(s,'权限','调整角色',nameOf(id),m.role+' → '+next,managed,nameOf(id)+' · '+m.role,nameOf(id)+' · '+next)
    m.role=next
  }
  function allowPublish(value:boolean,managed?:Space){
    const s=managed??current.value
    if((managed?!canManageTeam(s):!manage.value)||s.personal)return
    if(s.developerPublish===value)return
    s.developerPublish=value
    audit(s,'权限','修改发布权限','开发成员',value?'允许发布':'关闭发布',managed,value?'开发成员不可发布':'开发成员可发布',value?'开发成员可发布':'开发成员不可发布')
  }
  function destroy(id:string){
    if(!owner.value||current.value.personal||current.value.id!==id)return
    delete selected.value[me.value]
    catalog.value=catalog.value.filter(s=>s.id!==id)
    try {sessionStorage.removeItem(objectsKey(id)); sessionStorage.removeItem(qualityKey(id))} catch { /* 内存模式 */ }
  }
  function meter(label:string,model:string,tokens:number,test=false){
    if(edit.value) current.value.usage.unshift({at:Date.now(),label,model,tokens,tests:test?1:0,calls:test?0:1})
  }
  return {catalog,me,mine,current,role,owner,manage,edit,publish,people,eligible,nameOf,creator,
    transfer,validOwner,references,enterpriseItems,canManageTeam,developerCreation,setCreation,setDisabled,grant,select,create,update,add,change,allowPublish,destroy,log,meter}
})
