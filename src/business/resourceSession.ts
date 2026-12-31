import { watchEffect, watchPostEffect } from 'vue'
import { ElMessage } from 'element-plus'
import type { usePlatformStore } from './stores/platform'

// 管理后台与应用平台是独立入口。只在同一演示标签页传递资源及授权依赖，不保存会话或工作空间文件。
const key='enterpriseai.demo.resources.v1'
const fields=[
  'applicationAccess','organizationGroups','organizationDepartments','organizationDirectGrants','organizationExtensionGrants',
  'organizationExtensions','disabledPresetExtensionIds','directoryResourceStates','clearedExtensionData',
  'organizationPlugins','personalMcpConnections',
] as const
type Platform=ReturnType<typeof usePlatformStore>
type SpaceChanges=Platform['organizationChanges']
type Snapshot=Pick<Platform,typeof fields[number] | 'resources' | 'organizationConnections'> & {
  spaceChanges?:SpaceChanges
  hiddenApps?:string[]
  enterpriseAgents?:Platform['assistants']
  enterpriseBoards?:Platform['workbenches']
  bindings:Record<string,string[]>
}

export function installResourceSession(store:Platform){
  function read(){
    try{return sessionStorage.getItem(key)}catch{return null}
  }
  let saved=read()
  const pending=new Map<string,string[]>()
  if(saved){
    try{
      const snapshot:Snapshot=JSON.parse(saved)
      const resources=[...store.resources.filter(item=>item.type==='模型'),...snapshot.resources]
      const connections=[...store.organizationConnections.filter(item=>item.type==='模型'),...snapshot.organizationConnections]
      for(const field of fields)if(field in snapshot){
        if(field==='applicationAccess'){
          // 旧演示会话补齐新增应用的默认规则，保留已保存的授权和审批记录。
          const rules={...store.applicationAccess.rules,...snapshot.applicationAccess.rules}
          Object.assign(store.applicationAccess,snapshot.applicationAccess,{rules})
        }
        else Object.assign(store,{[field]:snapshot[field]})
      }
      if(snapshot.spaceChanges) store.organizationChanges.unshift(...snapshot.spaceChanges)
      if(snapshot.enterpriseAgents)store.assistants=[...snapshot.enterpriseAgents,...store.assistants.filter(a=>a.scope!=='organization')]
      if(snapshot.enterpriseBoards)store.workbenches=snapshot.enterpriseBoards
      const hidden = new Set(snapshot.hiddenApps)
      for (const app of [...store.workbenches,...store.assistants.filter(a=>a.scope==='organization')]) app.hiddenFromExplore = hidden.has(app.id)
      store.resources=resources
      store.organizationConnections=connections
      for(const [id,ids] of Object.entries(snapshot.bindings))pending.set(id,ids)
    }catch{saved=null}
  }
  // 恢复成员后平台可能新建默认助理，等它就绪再同步该成员的引用。
  watchEffect(()=>{
    if(!pending.size)return
    for(const assistant of store.assistants){
      const ids=pending.get(assistant.id)
      if(ids && assistant.id===store.resolveAssistantId('default',assistant.userId)){
        assistant.resourceIds=ids
        pending.delete(assistant.id)
      }
    }
  })
  let warned=false
  watchPostEffect(()=>{
    const bindings=Object.fromEntries(store.assistants
      .filter(a=>a.id===store.resolveAssistantId('default',a.userId)).map(a=>[a.id,a.resourceIds]))
    const next=JSON.stringify({
      ...Object.fromEntries(fields.map(field=>[field,store[field]])),
      spaceChanges:store.organizationChanges.filter(item=>item.targetType==='space'),
      resources:store.resources.filter(item=>item.type!=='模型'),
      organizationConnections:store.organizationConnections.filter(item=>item.type!=='模型'),
      enterpriseAgents:store.assistants.filter(a=>a.scope==='organization'),
      enterpriseBoards:store.workbenches,
      hiddenApps:[...store.workbenches,...store.assistants.filter(a=>a.scope==='organization')].filter(a=>a.hiddenFromExplore).map(a=>a.id),
      bindings,
    })
    if(next===saved)return
    try{sessionStorage.setItem(key,next);saved=next}
    catch{
      if(!warned)ElMessage.warning('浏览器存储不可用，资源变更仅在当前页面生效')
      warned=true
    }
  })
  window.addEventListener('pageshow',event=>{
    if(event.persisted && read()!==saved)location.reload()
  })
}
