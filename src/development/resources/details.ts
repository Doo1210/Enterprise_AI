import type { ImportedSkill } from '@/business/skillPackage'
import type { AssetDetailSection, KnowledgeDocument } from '@/business/assetDetailContent'
import { kinds, type Resource } from '../smart/objects'

export const categories={
  skills:{field:'技能文件',edit:'编辑技能',directory:'/work/resources?type=技能'},
  tools:{field:'请求方式',edit:'编辑工具',directory:'/work/resources?type=工具'},
  flows:{field:'流程节点',edit:'编排流程',directory:'/work/development-2'},
  knowledge:{field:'文档数量',edit:'配置知识库',directory:'/work/resources?type=知识'},
  connectors:{field:'关联工具',edit:'配置连接器',directory:'/work/resources/connectors'},
}
export type Category=keyof typeof categories

export function skillConfig(skill:ImportedSkill){
  return {
    description:skill.description,code:skill.skillInstructions,
    files:Object.fromEntries(skill.skillFiles.map(file=>[file.name,file.content])),
    skillPackage:{slug:skill.skillSlug,metadata:skill.skillMetadata,binary:skill.skillFiles.filter(f=>f.encoding).map(f=>f.name)},
  }
}
export function documents(o:Resource):KnowledgeDocument[]{
  const c=o.config
  // 兼容旧版通过单个输入框填写的参考内容。
  return c.documents??(c.prompt.trim()?[{title:c.name,text:c.prompt,meta:'参考资料'}]:[])
}
export function version(o:Resource){
  if(JSON.stringify(o.config)!==o.saved)return '未保存'
  return o.versions[0]?.content===o.saved?o.versions[0].tag:'草稿'
}
export function field(o:Resource,consumers:Resource[]){
  switch(o.kind){
    case 'skills':return (1+Object.keys(o.config.files).length)+' 个文件'
    case 'flows':return o.config.steps.length+' 个节点'
    case 'knowledge':return documents(o).length+' 份文档'
    case 'tools':return o.config.method
    case 'connectors':return consumers.filter(v=>v.kind==='tools').length+' 个工具'
  }
}
function params(title:string,text:string):AssetDetailSection{
  try {
    const entries=Object.entries(JSON.parse(text))
    if(entries.length)return {title,columns:['参数名','类型或示例'],rows:entries.map(([key,value])=>[key,typeof value==='string'?value:JSON.stringify(value)])}
    return {title,description:'暂无参数'}
  }catch{return {title,description:'当前参数格式有误，请检查 JSON。'}}
}
export function sections(o:Resource,consumers:Resource[],find:(id:string)=>Resource|undefined):AssetDetailSection[]{
  const c=o.config
  const links=c.refs.map(id=>{
    const item=find(id)
    return [item?.config.name||id,item?kinds[item.kind].title:'不可用',c.disabled.includes(id)?'已停用':'已启用']
  })
  const refs:AssetDetailSection={title:'关联资源',columns:['名称','类型','状态'],rows:links,description:links.length?undefined:'暂未关联资源'}
  const connection:AssetDetailSection={title:'接口配置',entries:[{title:'请求方式',text:c.method},{title:'接口地址',text:c.url}]}
  switch(o.kind){
    case 'knowledge':return [
      {title:'知识文档',entries:documents(o)},
      {title:'检索与引用',description:'在文档目录搜索标题或正文。在智能体的「知识」配置中添加此知识库，即可将资料纳入该智能体的参考范围。'},
    ]
    case 'flows':return [{title:'流程步骤',steps:c.steps},refs]
    case 'tools':return [
      connection,params('输入参数',c.params),params('输出参数',c.returns),refs,
      {title:'请求示例',code:c.method+' '+c.url+'\n\n'+c.params},
    ]
    case 'connectors':{
      const tools=consumers.filter(x=>x.kind==='tools')
      return [connection,params('请求参数',c.params),{title:'工具列表',description:tools.length?undefined:'暂无工具引用此连接器',
        entries:tools.map(x=>({title:x.config.name,text:x.config.description,meta:x.config.method+' '+x.config.url}))}]
    }
    default:return []
  }
}
