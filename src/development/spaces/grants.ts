import { computed } from 'vue'
import { usePlatformStore } from '@/business/stores/platform'
import { capabilityConnectionId,connectionIsReady } from '@/business/stores/organizationAdminData'
import type { Space } from './store'

export type EnterpriseItem={id:string;name:string;type:string;available:boolean;version?:string;reason?:string}
export function useEnterpriseItems(){
  const platform=usePlatformStore()
  return computed(()=>{
    const connections=platform.organizationConnections
    const items=new Map<string,EnterpriseItem>()
    for(const item of platform.resources){
      if(item.scope!=='organization')continue
      const available=item.status==='可用'&&!item.unavailableReason&&item.modelChecked!==false&&connectionIsReady(capabilityConnectionId(item),connections)
      if(item.type==='MCP'&&connections.some(c=>c.id===capabilityConnectionId(item)&&c.id!==item.id))continue
      items.set(item.id,{id:item.id,name:item.name,type:item.type,available})
    }
    for(const app of [...platform.assistants.filter(a=>a.scope==='organization'),...platform.workbenches]){
      const board='records' in app
      items.set(app.id,{id:app.id,name:app.name,type:board?'工作台':'智能体',version:app.activeVersion,
        available:(board?app.status==='active':!app.suspended)&&!platform.organizationResourceIssues(app.id).length})
    }
    const linked=new Set(platform.resources.filter(i=>i.type!=='MCP').map(item=>capabilityConnectionId(item)))
    for(const item of connections){
      if(item.type==='模型'||items.has(item.id)||linked.has(item.id))continue
      items.set(item.id,{id:item.id,name:item.name,type:item.type==='MCP'?'MCP':'连接器',available:item.status==='正常'})
    }
    for(const kind of ['workflow','ontology'] as const){
      for(const item of platform.extensionDirectoryItems(kind,'')){
        const id=kind+':'+item.id
        const state=platform.directoryResourceStates?.[id]
        if(state!=='已删除')items.set(id,{id,name:item.name,type:kind==='workflow'?'工作流':'本体',available:state!=='停用'})
      }
    }
    return items
  })
}
export function memberItems(space:Space,items:Map<string,EnterpriseItem>,platform:ReturnType<typeof usePlatformStore>,user:string){
  return grantedItems(space,items).map(item=>{
    if(!item.available)return item
    const reason=item.type==='模型'?platform.modelQuota(item.id,user).reason:
      item.type==='MCP'?platform.connectorAccess(item.id,user).reason:''
    return reason?{...item,available:false,reason}:item
  })
}
export function grantedItems(space:Space,items:Map<string,EnterpriseItem>):EnterpriseItem[]{
  if(space.personal)return []
  return (space.grants??[]).map(id=>items.get(id)??{id,name:'已移除的企业资源',type:'—',available:false})
}
