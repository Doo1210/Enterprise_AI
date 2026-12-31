import { usePlatformStore } from '@/business/stores/platform'
import type { Resource, Version } from '../smart/objects'
import type { Submission } from './publication'
import { project } from './experience'

// 预置空间可能有相同的示例应用 ID。企业目录用来源空间和原应用共同定位。
export function enterpriseId(space:string,object:string){
  return 'studio-'+space.length+'-'+space+'-'+object
}

export function publishEnterprise(o:Resource,v:Version,r:Submission,spaceName:string){
  const platform=usePlatformStore()
  const id=enterpriseId(r.space,r.object)
  const agent=platform.assistants.find(a=>a.id===id)
  const board=platform.workbenches.find(a=>a.id===id)
  const previous=agent||board
  if(r.action==='下架'){
    if(agent)agent.suspended=true
    if(board)board.status='disabled'
    return
  }
  const view=project(o,v)
  const version=v.tag.replace(/^v/,'')
  const fields={
    name:view.name,description:view.description,activeVersion:version,
    availableVersions:[...new Set([...(previous?.availableVersions||[]),version])],
    studio:{spaceId:r.space,spaceName,objectId:o.id,view,dependencies:r.dependencies},
    releases:[{version,at:new Date().toISOString(),actor:r.actor,notes:r.note},...(previous?.releases||[])],
  }
  // 更新只替换已批准的版本内容，保留原有人员、展示、启停和空间授权。
  if(previous){Object.assign(previous,fields);return}
  const base={id,...fields,allowedUserIds:[],grants:[],hiddenFromExplore:true}
  if(o.kind==='agents'){
    platform.assistants.unshift({...base,userId:'org',editorIds:[],scope:'organization',instructions:'',resourceIds:[],icon:r.settings.icon})
  }else{
    platform.workbenches.unshift({...base,status:'active',records:[],icon:'grid',color:'#0a827c'})
  }
}
