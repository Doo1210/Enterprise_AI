import { type Config, type Resource, type Version, type ReleaseRecord } from '../smart/objects'
const labels:Record<keyof Config,string>={
  enterpriseRefs:'企业资源引用',extension:'扩展源码信息',documents:'知识文档',skillPackage:'技能包信息',name:'名称',description:'描述',model:'模型',prompt:'角色与指令',refs:'关联对象',memory:'记忆',
  steps:'流程节点',code:'入口代码',url:'接口地址',method:'请求方法',params:'请求参数',temperature:'随机性',
  files:'附属文件',icon:'图标',disabled:'已停用引用',mcp:'MCP',context:'工作台上下文',returns:'返回值',
}
export function changes(o:Resource,lookup:(id:string)=>Resource|undefined,version?:Version,base:Version|null|undefined=version?o.versions[o.versions.indexOf(version)+1]:o.versions[0]){
  const before:Partial<Config>=base?JSON.parse(base.content):{}
  const after:Config=version?JSON.parse(version.content):o.config
  function format(key:keyof Config,value:Config[keyof Config]|undefined){
    if(value===undefined||value==='')return '—'
    if(typeof value==='boolean') return value?'开启':'关闭'
    if(key==='documents')return JSON.stringify(value,null,2)
    if(Array.isArray(value))return value.map(id=>typeof id==='string'&&['refs','disabled'].includes(key)?lookup(id)?.config.name||id:id).join('、')||'无'
    return typeof value==='object'?JSON.stringify(value,null,2):String(value)
  }
  return (Object.keys(labels) as (keyof Config)[]).filter(k=>JSON.stringify(before[k])!==JSON.stringify(after[k]))
    .map(key=>({name:labels[key],before:format(key,before[key]),after:format(key,after[key])}))
}
export function hasVersion(o:Resource){
  return !!(o.candidates?.length||o.versions.length)
}
export function snapshots(o:Resource){
  return [...(o.candidates||[]),...o.versions].sort((a,b)=>(b.at||0)-(a.at||0))
}
export function nextTag(o:Resource){
  const latest=snapshots(o)[0]?.tag
  if(!latest)return 'v1.0.0'
  const [major,minor,patch]=latest.slice(1).split('.').map(Number)
  const used=new Set(snapshots(o).map(v=>v.tag))
  let n=patch+1
  while(used.has(`v${major}.${minor}.${n}`))n++
  return `v${major}.${minor}.${n}`
}
export function tagIssue(o:Resource,tag:string){
  if(!/^v\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(tag))return '请输入版本号，例如 v1.0.0'
  return snapshots(o).some(v=>v.tag===tag)?'该版本号已存在':''
}
export function dependencies(o:Resource,find:(id:string)=>Resource|undefined){
  return o.config.refs.filter(id=>!o.config.disabled.includes(id)).map(id=>{
    const dep=find(id)
    const latest=dep&&snapshots(dep)[0]
    return {id,name:latest?JSON.parse(latest.content).name:dep?.config.name||id,tag:latest?.tag||''}
  })
}
// 兼容旧版只保存已发布快照的开发空间。
export function releaseHistory(o:Resource):ReleaseRecord[]{
  return o.releases??o.versions.map((v,i)=>({
    tag:v.tag,at:v.at||0,actor:v.author||'',note:v.note||'',channels:[],
    previous:o.versions[i+1]?.tag,action:o.versions[i+1]?'发布':'首次发布',
  }))
}
export function versionBundle(o:Resource,v:Version,objects:Resource[],strict=false){
  type Dependency={kind:Resource['kind'];config:Config;dependencies:Version['dependencies']}
  const resources:Record<string,Dependency>={}
  const byId=new Map(objects.map(item=>[item.id,item]))
  function collect(version:Version,config:Config){
    const deps=version.dependencies||[]
    if(strict&&config.refs.some(id=>!config.disabled.includes(id)&&!deps.some(d=>d.id===id&&d.tag))){
      throw Error('「'+config.name+'」存在未锁定版本的依赖，请重新创建版本。')
    }
    for(const d of deps){
      const key=d.id+'@'+d.tag
      if(resources[key])continue
      const dep=byId.get(d.id)
      const locked=dep&&snapshots(dep).find(x=>x.tag===d.tag)
      if(!dep||!locked){
        if(strict)throw Error('缺少依赖「'+d.name+'」'+d.tag+'，无法导出完整离线包。')
        continue
      }
      const child:Config=JSON.parse(locked.content)
      resources[key]={kind:dep.kind,config:child,dependencies:locked.dependencies}
      collect(locked,child)
    }
  }
  const config:Config=JSON.parse(v.content)
  collect(v,config)
  return {name:config.name,kind:o.kind,version:v.tag,description:v.note,config,resources,dependencies:v.dependencies}
}
export function download(o:Resource,v:Version,objects:Resource[]){
  const data=versionBundle(o,v,objects)
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
  a.download=data.config.name+'-'+v.tag+'.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
