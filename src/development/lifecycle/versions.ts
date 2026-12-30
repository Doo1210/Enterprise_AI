import { type Config, type Resource, type Version } from '../smart/objects'
const labels:Record<keyof Config,string>={
  enterpriseRefs:'企业资源引用',extension:'扩展源码信息',documents:'知识文档',skillPackage:'技能包信息',name:'名称',description:'描述',model:'模型',prompt:'角色与指令',refs:'关联对象',memory:'记忆',
  steps:'流程节点',code:'入口代码',url:'接口地址',method:'请求方法',params:'请求参数',temperature:'随机性',
  files:'附属文件',icon:'图标',disabled:'已停用引用',mcp:'MCP',context:'工作台上下文',returns:'返回值',
}
export function changes(o:Resource,lookup:(id:string)=>Resource|undefined,version?:Version){
  const index=version?o.versions.indexOf(version)+1:0
  const base=o.versions[index]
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
export function download(o:Resource,v:Version){
  const config:Config=JSON.parse(v.content)
  const data={name:config.name,kind:o.kind,version:v.tag,description:v.note,config,dependencies:v.dependencies}
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
  a.download=data.config.name+'-'+v.tag+'.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
