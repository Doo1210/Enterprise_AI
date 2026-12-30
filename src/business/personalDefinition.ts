import type { KnowledgeDocument } from './assetDetailContent'

export type ToolDefinition = {
  kind:'工具'
  input:string
  required:boolean
  inputType:'string'|'number'|'any'
  operation:'echo'|'length'|'double'
  output:string
}
export type FlowDefinition = {
  kind:'工作流'
  input:string
  tool:string
  toolId?:string
  operator:'≥'|'>'|'≤'|'<'|'='
  threshold:number | ''
  yes:string
  no:string
}
export type ConnectorDefinition = {kind:'连接器'; app:string; account:string; connected:boolean}
export type PersonalDefinition = ToolDefinition | FlowDefinition | ConnectorDefinition |
  {kind:'知识库'; documents:KnowledgeDocument[]}

export const operations={echo:'原样返回',length:'统计字符数',double:'数值翻倍'}
export const inputTypes={string:'文本 · string',number:'数字 · number',any:'不限 · any'}
export function runTool(tool:ToolDefinition, value:string){
  if(tool.required && !value.trim())throw new Error('请填写测试输入')
  if((tool.inputType==='number'||tool.operation==='double') && (!value.trim()||!Number.isFinite(Number(value))))
    throw new Error('请输入有效数字')
  if(tool.operation==='double')return Number(value)*2
  if(tool.operation==='length')return Array.from(value).length
  return tool.inputType==='number'?Number(value):value
}
export function definitionIssue(def:PersonalDefinition){
  const valid=(key:string)=>/^[a-zA-Z_]\w*$/.test(key)
  if(def.kind==='工具' && (!valid(def.input)||!valid(def.output)))return '字段名仅限英文、数字和下划线，不能以数字开头'
  if(def.kind==='工作流'){
    if(!valid(def.input))return '请填写正确的输入字段名'
    if(!Number.isFinite(def.threshold))return '请填写判断阈值'
    if(!def.yes.trim()||!def.no.trim())return '请填写两条分支的结果'
  }
  if(def.kind==='知识库'){
    if(!def.documents.length)return '请至少添加一份资料'
    const names=new Set<string>()
    for(const doc of def.documents){
      if(!doc.title.trim()||!doc.text.trim())return '请填写资料标题和正文'
      if(names.has(doc.title.trim()))return '资料标题不能重复'
      names.add(doc.title.trim())
      if(doc.paragraphs?.some(p=>!p.heading.trim()||!p.body.trim()))return '请补全章节标题和正文'
    }
  }
  if(def.kind==='连接器' && (!def.connected||!def.account))return '请先完成模拟授权或绑定本人凭据'
}
