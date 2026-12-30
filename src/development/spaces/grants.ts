import { computed } from 'vue'
import { usePlatformStore } from '@/business/stores/platform'
import { capabilityConnectionId,connectionIsReady } from '@/business/stores/organizationAdminData'
import type { Space } from './store'

export type EnterpriseItem={id:string;name:string;type:string;available:boolean}
export function useEnterpriseItems(){
  const platform=usePlatformStore()
  return computed(()=>{
    const connections=platform.organizationConnections
    const items=new Map<string,EnterpriseItem>()
    for(const item of platform.resources){
      if(item.scope!=='organization')continue
      const available=item.status==='可用'&&!item.unavailableReason&&item.modelChecked!==false&&connectionIsReady(capabilityConnectionId(item),connections)
      items.set(item.id,{id:item.id,name:item.name,type:item.type,available})
    }
    const linked=new Set(platform.resources.map(item=>capabilityConnectionId(item)))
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
export function grantedItems(space:Space,items:Map<string,EnterpriseItem>):EnterpriseItem[]{
  if(space.personal)return []
  return (space.grants??[]).map(id=>items.get(id)??{id,name:'已移除的企业资源',type:'—',available:false})
}
