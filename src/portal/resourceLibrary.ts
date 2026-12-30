import { computed, reactive, watchEffect } from 'vue'
import { ElMessage } from 'element-plus'
import { usePlatformStore } from '@/business/stores/platform'
import { useAssetAccessStore } from '@/business/stores/assetAccess'
import { mcpImportIssue, simulateMcpConnectionTest, type McpImportDraft } from '@/business/mcpConnection'
import type { ImportedSkill } from '@/business/skillPackage'
import { resource, type Resource, type ResourceType } from './catalog'

const types: Record<string, ResourceType> = {'技能':'技能','知识':'知识库','工具':'工具','连接器':'连接器'}
const keyOf = (r:Resource) => r.id.replace(/^directory:/,'')
type Preference = Pick<Resource,'enabled'|'scope'|'config'>

export function useResourceLibrary() {
  const platform=usePlatformStore()
  const access=useAssetAccessStore()
  const member=computed(()=>platform.currentUser.id)
  const assistant=computed(()=>platform.myAssistants.find(a=>a.id===platform.resolveAssistantId('default')))
  const bindings=computed(()=>new Set(platform.assistantResourceIds(assistant.value?.resourceIds ?? [])))
  // Only keep private settings and paused memberships here. Grants and bindings stay in the platform store.
  const preferences=reactive(new Map<string,Map<string,Preference>>())
  // Preserve edit access to personal resources created from this directory.
  const createdHere=reactive(new Set<string>())
  const key='enterpriseai.portal.resourcePreferences.v1'
  try{
    const saved=JSON.parse(sessionStorage.getItem(key) ?? 'null')
    for(const [memberId,entries] of saved?.preferences ?? [])preferences.set(memberId,new Map(entries))
    for(const id of saved?.createdHere ?? [])createdHere.add(id)
  }catch{ /* 本页仍可管理资源。 */ }
  watchEffect(()=>{
    const values={preferences:[...preferences].map(([id,entries])=>[id,[...entries]]),createdHere:[...createdHere]}
    try{sessionStorage.setItem(key,JSON.stringify(values))}catch{ /* 本页仍可管理资源。 */ }
  })
  const directory=computed(()=>{
    const result:Resource[]=[]
    const published=new Set(platform.connectorApplications.map(item=>item.id))
    for(const item of platform.assistantBindableResources) {
      const type=item.personalDefinition?.kind ?? (item.connectorType==='MCP'?'MCP 服务':types[item.type])
      if(!type || item.status!=='可用')continue
      const personal=item.scope!=='organization' && item.ownerId===member.value
      const shared=item.scope!=='organization' && !personal
      if(type==='连接器' && !item.personalDefinition && !published.has(item.id))continue
      const extension=platform.assistantBindingExtension(item.id)
      if(extension && !access.canOpenExtension(extension))continue
      const editable=personal && (createdHere.has(item.id) || !!item.personalDefinition) && item.scope==='personal'
      const config=!editable ? '' : type==='技能' ? item.skillInstructions :
        platform.myMcpConnections.find(c=>c.id===item.id)?.endpoint
      result.push({...resource('directory:'+item.id,type,item.name,item.description,false,true),
        directory:true,personal,shared,editable,
        definition:item.personalDefinition ?? (editable && type==='知识库'?{kind:'知识库',documents:item.knowledgeDocuments ?? []}:undefined),
        config:config ?? '',toolIdentifier:item.toolIdentifier,toolCategory:item.toolCategory})
    }
    if(access.hasAccess({kind:'extension',id:'workflow'},member.value) && platform.currentUser.extensionEntrySettings?.workflow!==false) {
      for(const flow of platform.extensionDirectoryItems('workflow','',false,member.value)){
        result.push({...resource('directory:workflow:'+flow.id,'工作流',flow.name,flow.description),
          directory:true,workflowSections:[...flow.overview,...flow.sections]})
      }
    }
    return result
  })
  const resources=computed<Resource[]>(()=>directory.value.map(item=>{
    const id=keyOf(item)
    const saved=preferences.get(member.value)?.get(id)
    const bound=bindings.value.has(id)
    const retained=!!saved && (!saved.enabled || saved.scope==='仅工作台')
    return {...item,owned:bound || retained,enabled:bound || (retained && saved.enabled),
      scope:bound && saved?.scope==='仅工作台'?item.scope:saved?.scope ?? item.scope,
      config:item.editable ? item.config : saved?.config ?? ''}
  }))
  const owned=computed(()=>resources.value.filter(r=>r.owned))
  const personalOptions=computed(()=>resources.value.filter(r=>r.personal&&!r.owned))

  function configure(item:Resource,remove=false) {
    const current=assistant.value
    const id=keyOf(item)
    if(!current || !resources.value.some(r=>r.id===item.id))return false
    const active=!remove && item.enabled && item.scope!=='仅工作台'
    if(active!==bindings.value.has(id)){
      // The workflow extension starts hidden. Only activate it when the user adds an authorized flow.
      if(active && item.type==='工作流' && !access.canOpenExtension('workflow')){
        access.setExtensionEntryEnabled('workflow',true)
      }
      const resourceIds=[...bindings.value].filter(key=>key!==id)
      if(active)resourceIds.push(id)
      if(!platform.savePersonalAssistant({...current,resourceIds,allowedUserIds:current.allowedUserIds ?? []},current.id)){
        ElMessage.error('无法更新智能助理配置，请检查资源权限')
        return false
      }
    }
    if(!preferences.has(member.value))preferences.set(member.value,new Map())
    const settings=preferences.get(member.value)!
    if(remove)settings.delete(id)
    else settings.set(id,{enabled:item.enabled,scope:item.scope,config:item.editable?'':item.config})
    return true
  }

  function savePersonal(draft:Resource, details:{skill?:ImportedSkill;mcp?:McpImportDraft}) {
    const previous=draft.directory ? resources.value.find(item=>item.id===draft.id && item.editable) : undefined
    if(draft.directory && (!previous || previous.type!==draft.type))return false
    const original=previous && keyOf(previous)
    const name=draft.name.trim()
    if(!name || resources.value.some(r=>r.personal && r.id!==draft.id && r.name===name)){
      ElMessage.warning(name?'已存在同名个人资源':'请填写资源名称')
      return false
    }
    let id:string|undefined
    if(draft.type==='技能'){
      if(details.skill && !original){
        try{
          id=platform.importPersonalSkill({...details.skill,name,description:draft.desc,skillInstructions:draft.config})?.id
        }catch(error){ElMessage.warning((error as Error).message);return false}
      }else id=platform.savePersonalResource({name,type:'技能',description:draft.desc,
        skillInstructions:draft.config,allowedUserIds:[],status:'可用'},original)?.id
    }else if(draft.type==='MCP 服务' && details.mcp){
      if(!access.canOpenExtension('mcp-directory')){
        ElMessage.warning('请先启用 MCP 目录')
        return false
      }
      const service=details.mcp
      const saved=platform.myMcpConnections.find(c=>c.id===original)
      const issue=mcpImportIssue(service,saved)
      if(issue){ElMessage.warning(issue);return false}
      const test=simulateMcpConnectionTest(service,saved)
      if(test.status!=='正常'){ElMessage.warning(test.message);return false}
      id=original ? (platform.updatePersonalMcp(original,service)?original:undefined) : platform.importPersonalMcp(service)?.id
    }else if(draft.definition?.kind===draft.type){
      if(draft.type==='知识库'&&!access.canOpenExtension('knowledge')){
        ElMessage.warning('请先启用知识引擎');return false
      }
      id=platform.savePersonalDefinition(name,draft.desc,draft.definition,original)?.id
    }
    if(id)createdHere.add(id)
    const created=resources.value.find(r=>keyOf(r)===id)
    if(!created){ElMessage.error('个人资源未能保存，请检查配置及目录权限');return false}
    return configure({...created,enabled:draft.enabled,scope:draft.scope})
  }
  return {resources,owned,personalOptions,configure,savePersonal}
}
