import {computed,watch} from 'vue'
import {defineStore} from 'pinia'
import {agents,boards,workAgent} from '@/portal/catalog'
import {boardKey} from '@/portal/workbenchVersions'
import {makeId,usePlatformStore} from './platform'
import {useOrganizationAdminStore,type AdminCapability} from './organizationAdmin'
import type {UsePolicy,UseRequest} from '../applicationPolicy'
import type {Notice} from '@/notifications'

// The portal's fixed start assistant is personal. Other bundled apps share the same controls as published apps.
const bundled=[
  ...agents.filter(a=>a.id!=='general').map(a=>({id:workAgent(a.id),name:a.name,description:a.desc,type:'组织助理' as const})),
  ...boards.map(b=>({id:'workbench/'+b.id,name:b.name,description:b.desc,type:'工作台' as const})),
]
export const isBundled=(id:string)=>bundled.some(a=>a.id===id)
export function portalId(id:string,kind:'工作台'|'智能体'){
  if(kind==='工作台')return isBundled(id)?id:boardKey('work/workbenches/'+id)
  return isBundled(id)?id.slice(7):'directory:'+id
}
export const useApplicationAccess=defineStore('application-access',()=>{
  const p=usePlatformStore(), org=useOrganizationAdminStore()
  const data=p.applicationAccess
  const users=computed(()=>p.users.filter(u=>u.status!=='disabled'))
  const reviewers=computed(()=>users.value.filter(u=>u.role==='admin'))
  const catalog=computed<AdminCapability[]>(()=>[
    ...org.capabilities.filter(a=>a.type==='工作台'||a.type==='组织助理'),
    ...bundled.map(a=>({...a,enabled:true,ready:true,issues:[],configuratorIds:[],publisherIds:[],dependencyIds:[],availableVersions:[],
      memberIds:users.value.filter(u=>canUseBundled(a.id,u.id)).map(u=>u.id)})),
  ])
  const apps=computed(()=>new Map(catalog.value.map(a=>[a.id,a])))
  const hidden=computed(()=>new Set([...data.hidden,...[...p.workbenches,...p.assistants].filter(a=>a.hiddenFromExplore).map(a=>a.id)]))
  const mine=computed(()=>data.requests.filter(r=>r.memberId===p.currentUser.id))
  const labels=computed(()=>[
    {label:'部门（含下级）',options:p.organizationDepartments.map(d=>({key:'department:'+d.id,name:d.name}))},
    {label:'用户分组',options:p.organizationGroups.filter(g=>g.enabled).map(g=>({key:'group:'+g.id,name:g.name}))},
    {label:'成员',options:users.value.map(u=>({key:'member:'+u.id,name:u.name}))},
  ])
  function canUseBundled(id:string,member=p.currentUser.id){
    return (p.applicationDecision(id,member)??'use')==='use'
  }
  function setVisible(id:string,visible:boolean){
    if(!org.isAdmin)return
    if(!isBundled(id))org.setExploreVisibility(id,visible)
    else data.hidden=visible?data.hidden.filter(k=>k!==id):[...data.hidden,id]
  }
  function canManage(id:string){
    return org.isAdmin && apps.value.has(id) && (isBundled(id)||p.canDistributeResource(id))
  }
  function draft(app:AdminCapability):UsePolicy{
    const rule=data.rules[app.id]
    if(rule)return JSON.parse(JSON.stringify(rule))
    return {mode:'直接使用',everyone:isBundled(app.id),scope:app.memberIds.map(id=>'member:'+id),exempt:[],approved:[],reviewer:''}
  }
  function scopeName(a:AdminCapability){
    const rule=data.rules[a.id]
    if(!rule)return isBundled(a.id)?'全体成员':'授权名单'
    if(rule.everyone)return '全体成员'
    const names=labels.value.flatMap(g=>g.options).filter(x=>rule.scope.includes(x.key)).map(x=>x.name)
    return names.length>1?names[0]+' 等 '+names.length+' 项':names[0]||'未开放'
  }
  function notify(memberId:string,title:string,desc:string,requestId?:string){
    data.notices.unshift({memberId,id:makeId('notice'),kind:requestId?'approval':'permission',title,desc,
      path:requestId?'/apps?requests='+requestId:'/apps',time:Date.now(),read:false})
  }
  function save(id:string,next:UsePolicy){
    if(!canManage(id))return '当前账号无权调整此应用'
    const app=apps.value.get(id)!
    if(!next.everyone&&!next.scope.length)return '请指定开放范围'
    if(next.mode==='申请使用'&&!reviewers.value.some(u=>!next.reviewer||u.id===next.reviewer))return '请选择有效的审批人'
    const before=app.memberIds
    const value:UsePolicy=JSON.parse(JSON.stringify(next))
    value.approved=value.approved.filter(mid=>data.rules[id]?.approved.includes(mid)&&p.applicationDecision(id,mid,value)!=='outside')
    data.rules[id]=value
    for(const mid of before){
      if(p.applicationDecision(id,mid)!=='use')notify(mid,'「'+app.name+'」使用权限已收回','使用范围或免审批名单已调整，请在应用探索查看。')
    }
    return ''
  }
  function eligible(id:string,mid=p.currentUser.id){
    const app=apps.value.get(id)
    return !!app?.enabled&&app.ready&&!hidden.value.has(id)&&p.applicationDecision(id,mid)==='request'
  }
  function latest(id:string){return mine.value.find(r=>r.appId===id)}
  function submit(id:string,purpose:string){
    const app=apps.value.get(id),user=p.currentUser
    if(!app||!eligible(id)||latest(id)?.status==='pending')return '应用暂未开放申请或已有待审批记录'
    if(!purpose.trim()||purpose.trim().length>300)return '请填写 1 至 300 字的申请用途'
    data.requests.unshift({id:makeId('app-use'),appId:id,memberId:user.id,name:app.name,kind:app.type==='工作台'?'工作台':'智能体',
      submittedAt:new Date().toISOString(),purpose:purpose.trim(),department:user.department||'未分配部门',status:'pending'})
    return ''
  }
  function finish(r:UseRequest,status:UseRequest['status'],note:string,reviewer?:string){
    Object.assign(r,{status,note,reviewer,reviewedAt:new Date().toISOString()})
  }
  function withdraw(id:string){
    const r=mine.value.find(r=>r.id===id&&r.status==='pending')
    if(r)finish(r,'withdrawn','申请人已撤回',p.currentUser.name)
  }
  function assigned(r:UseRequest){
    const reviewer=data.rules[r.appId]?.reviewer
    return org.canVisitAdmin('admin-asset-requests')&&(!reviewer||reviewer===p.currentUser.id||!reviewers.value.some(u=>u.id===reviewer))
  }
  const queue=computed(()=>data.requests.filter(r=>assigned(r)&&r.status!=='withdrawn'&&r.status!=='closed'))
  function decide(id:string,result:'approved'|'rejected',note:string){
    const r=queue.value.find(r=>r.id===id&&r.status==='pending')
    if(!r||!eligible(r.appId,r.memberId))return '申请已处理或不再符合审批条件'
    if(result==='rejected'&&!note.trim())return '请填写未通过原因'
    finish(r,result,note.trim(),p.currentUser.name)
    if(result==='approved')data.rules[r.appId].approved.push(r.memberId)
    notify(r.memberId,'「'+r.name+'」使用申请'+(result==='approved'?'已通过':'未通过'),
      note.trim()||'已获得使用权限，点击查看申请记录。',r.id)
    return ''
  }
  // Rule changes and account/group changes may resolve a pending request without a review.
  watch(()=>data.requests.filter(r=>r.status==='pending'&&!eligible(r.appId,r.memberId)),rows=>{
    for(const r of rows){
      const app=apps.value.get(r.appId)
      const reason=app?.enabled&&app.ready&&app.memberIds.includes(r.memberId)?'现已获得使用权限，无需继续审批。':'开放范围或应用状态已变化，申请已结束。'
      finish(r,'closed',reason,'系统')
      notify(r.memberId,'「'+r.name+'」使用申请已结束',reason,r.id)
    }
  },{immediate:true})
  function notices(platform:string):Notice[]{
    if(platform==='portal')return data.notices.filter(n=>n.memberId===p.currentUser.id)
    if(platform!=='admin')return []
    return queue.value.filter(r=>r.status==='pending').map(r=>({
      id:r.id,kind:'approval',title:'待审批 · '+r.name,desc:(p.users.find(u=>u.id===r.memberId)?.name||'成员')+'申请使用'+r.kind+'，请审批。',
      time:Date.parse(r.submittedAt),read:false,path:'/admin/asset-requests?request='+r.id,
    }))
  }
  return {catalog,apps,hidden,users,reviewers,labels,canUseBundled,setVisible,canManage,draft,scopeName,save,eligible,
    mine,latest,submit,withdraw,queue,decide,notices}
})
