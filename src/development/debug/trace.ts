import { files, type PreviewSession } from '@/business/stores/bomPreview'
import { uid, type Resource } from '../smart/objects'

export type Step={
  kind:'模型调用'|'工具调用'|'技能调用'|'工作流节点'|'知识检索'|'配置检查'|'权限检查'|'工作台操作'
  name:string; input:string; output:string; failed?:boolean
}
export type Execution={
  id:string; at:string; version:string; duration:number; input:string; output:string
  steps:Step[]; variables:Record<string,string>; prompt?:string; memory?:string; agent?:string
}
export function execution(version:string,input:string):Execution {
  return {id:uid(),version,input,output:'',at:new Date().toISOString(),duration:0,steps:[],variables:{}}
}
export function boardContext(s:PreviewSession){
  return {'基准清单':files[s.base].name,'对比清单':files[s.target].name,'差异类型':s.filter,'搜索条件':s.query||'无'}
}
export function comparisonStep(s:PreviewSession):Step{
  return {kind:'工具调用',name:'compare_bom',input:files[s.base].name+' → '+files[s.target].name,
    output:s.error||'发现 '+(s.result?.length??0)+' 项差异。',failed:!!s.error}
}

// 只匹配已启用知识库中的文档片段，不把引用关系当作召回结果。
function passages(resource:Resource,query:string){
  const terms=query.slice(0,512).toLowerCase().matchAll(/(?=([\p{Script=Han}]{2}))|[a-z0-9]{2,}/gu)
  const words=[...new Set([...terms].map(match=>match[1]||match[0]))]
  return (resource.config.documents??[]).flatMap(doc=>[
    {title:doc.title,body:doc.text},
    ...(doc.paragraphs??[]).map(p=>({title:doc.title+' / '+p.heading,body:p.body})),
  ]).map(item=>{
    const title=item.title.toLowerCase()
    const body=item.body.toLowerCase()
    return {...item,score:words.reduce((sum,w)=>sum+(title.includes(w)?2:body.includes(w)?1:0),0)}
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,2)
}

// 在本地模拟器没有命中内置问答时，支持按名称试跑已关联的工作流、检索知识。
export function resolveResources(resources:Resource[],request:string,steps:Step[]){
  const flow=resources.find(o=>o.kind==='flows'&&request.includes(o.config.name)&&
    (request===o.config.name||/工作流|执行|运行|发起|调用/.test(request)))
  if(flow){
    let input=request
    for(const [i,label] of flow.config.steps.entries()){
      const output=label+' · 模拟完成'
      steps.push({kind:'工作流节点',name:flow.config.name+' / '+(i+1)+'. '+label,input,output})
      input=output
    }
    return flow.config.steps.join(' → ')
  }
  const results:string[]=[]
  for(const o of resources){
    if(o.kind!=='knowledge')continue
    const hits=passages(o,request)
    if(!hits.length&&!request.includes(o.config.name))continue
    const output=hits.map(h=>h.title+'\n'+h.body).join('\n\n')||'未找到匹配的知识片段。'
    steps.push({kind:'知识检索',name:o.config.name,input:request,output})
    results.push(output)
  }
  return results.join('\n\n')
}
