import { exampleResponse } from './exampleResponse'
import { check, kinds, uid, type Config, type Resource } from '../smart/objects'

export type Example = { input:string; expected:string }
export type Dataset = { id:string; object?:string; name:string; version:number; samples:Example[]; at:number }
export const rules = ['包含参考答案','完全匹配','不包含指定文本','仅采集输出'] as const
export type Judge = { id:string; name:string; rule:typeof rules[number]; builtin?:boolean }
export type Trace = { id:string; name:string; detail:string; error:string }
export type Run = { channel?:string; id:string; object:string; name:string; actor:string; at:number; joint:boolean; input:string; output:string; trace:Trace[]; version:string }
export type Result = Example & { output:string; pass?:boolean; manual?:boolean; baseline?:string; previous?:boolean }
export type Task = {
  id:string; object:string; name:string; at:number; actor:string; dataset:string; setId:string; judge:Judge
  revision?:string; version:string; compare?:string; threshold:number; rows:Result[]
}
import type { Channel } from './channels'
export type { Channel } from './channels'
export type Quality = { datasets:Dataset[]; judges:Judge[]; tasks:Task[]; runs:Run[]; channels:Channel[] }
export function objectLink(o:Resource) {
  return {path:['agents','apps'].includes(o.kind)?'/applications':'/'+o.kind,query:{object:o.id}}
}
export function simulate(objects:Resource[], o:Resource, input:string, joint:boolean, online=false, extra:Resource[]=[],grantIssue?:(ids?:string[])=>string) {
  const trace:Trace[]=[]
  const seen=new Set<string>()
  const configs=new Map<string,Config>()
  function visit(item:Resource,tag?:string){
    if(seen.has(item.id)) return
    seen.add(item.id)
    const version=tag ? item.versions.find(v=>v.tag===tag)??item.candidates?.find(v=>v.tag===tag) : item.versions[0]
    if(online&&!version) {
      trace.push({id:item.id,name:item.config.name,detail:'',error:'尚无可用的发布版本'})
      return
    }
    const c:Config=online&&version?JSON.parse(version.content):item.config
    const versionError=online&&item.kind==='agents'&&!c.model?'请配置模型':
      online&&item.kind==='apps'&&!c.code.trim()?'工作台入口不能为空':''
    configs.set(item.id,c)
    trace.push({id:item.id,name:c.name,detail:[kinds[item.kind].title,online&&version?version.tag:'草稿',c.description].join(' · '),error:versionError||check({...item,config:c})||grantIssue?.(c.enterpriseRefs)||''})
    if(!joint) return
    for(const id of c.refs){
      if(c.disabled.includes(id)) continue
      const dep=objects.find(x=>x.id===id)
      if(dep) visit(dep,version?.dependencies?.find(d=>d.id===id)?.tag)
      else trace.push({id,name:id,detail:'',error:'找不到引用对象'})
    }
  }
  visit(o)
  if(joint) extra.forEach(x=>visit(x))
  const c=configs.get(o.id)
  // trace 包含依赖检查，只有进入相应的应答分支才算实际使用。
  let invoked:string|undefined
  function answer(c:Config){
    if(!input) return '配置检查通过，共检查 '+trace.length+' 个对象。'
    if(/无权|未授权/.test(input)) return '无权访问，请联系管理员申请权限。'
    if(/取消/.test(input)) return '已取消，本次未提交。'
    const example=exampleResponse(input,id=>configs.has(id))
    if(example){invoked=example.id;return example.text}
    if(o.kind==='flows') return c.steps.join(' → ')
    if(/模型/.test(input)) return c.model
    if(/指令|人格/.test(input)) return c.prompt
    if(/引用|能力/.test(input)) return trace.slice(1).map(t=>t.name).join('、')||'未启用关联能力'
    return c.description
  }
  const errors=trace.filter(t=>t.error).map(t=>t.name+' · '+t.error)
  const output=c&&!errors.length?answer(c):errors.join('\n')
  return {trace,output,invoked}
}
// 对草稿与启用的依赖做轻量变更检测，避免每份报告都保存完整源码。
export function revision(objects:Resource[],o:Resource){
  let code=0
  const {trace}=simulate(objects,o,'',true)
  for(const step of trace){
    const content=JSON.stringify([step.id,objects.find(item=>item.id===step.id)?.config])
    for(let i=0;i<content.length;i++) code=(Math.imul(31,code)+content.charCodeAt(i))|0
  }
  return String(code)
}
export const scored=(r:Result)=>r.manual??r.pass
export function rate(rows:Result[],previous=false){
  const values=rows.map(r=>previous?r.previous:scored(r)).filter(v=>v!==undefined)
  return values.length?Math.round(values.filter(Boolean).length/values.length*1000)/10:undefined
}
export function status(t:Task){
  const score=rate(t.rows)
  return score===undefined?'已完成':score>=t.threshold?'已达标':'未达标'
}
export function evaluate(objects:Resource[],o:Resource,set:Dataset,judge:Judge,name:string,actor:string,scope:string,threshold:number,grantIssue?:(ids?:string[])=>string):Task{
  const online=scope==='线上版本'
  const compare=scope==='对比评测'
  function run(sample:Example,live:boolean){
    const {trace,output}=simulate(objects,o,sample.input,true,live,[],grantIssue)
    const pass=judge.rule==='仅采集输出'?undefined:!trace.some(t=>t.error)&&(
      judge.rule==='完全匹配'?output===sample.expected:
      judge.rule==='不包含指定文本'?!output.includes(sample.expected):output.includes(sample.expected))
    return {output,pass}
  }
  const rows=set.samples.map(s=>{
    const baseline=compare?run(s,true):undefined
    return {...s,...run(s,online),baseline:baseline?.output,previous:baseline?.pass}
  })
  return {id:uid(),name,object:o.id,revision:online?undefined:revision(objects,o),version:online?o.versions[0].tag:'草稿',compare:compare?o.versions[0].tag:undefined,
    dataset:set.name+' v'+set.version,setId:set.id,at:Date.now(),actor,judge:{...judge},threshold,rows}
}

export function initialQuality(demo:boolean,objects:Resource[],actor:string):Quality {
  const q:Quality={datasets:[],judges:rules.map(rule=>({id:rule,name:rule,rule,builtin:true})),tasks:[],runs:[],channels:[]}
  if(!demo) return q
  const examples:[string,string,string[][]][]=[
    ['drawing','图纸审查',[['检查关键尺寸','复核'],['检查公差','尺寸校验'],['说明审查范围','技术要求'],['未授权访问图纸','无权访问']]],
    ['buyer','采购订单查询',[['查看订单 PO-1024','12,800'],['查询订单','订单号'],['取消本次查询','已取消'],['查询供应商评级','评级为 A']]],
    ['factory','生产进度',[['检查缺料情况','36 件'],['说明跟踪范围','工单进度'],['无权查看进度','无权访问']]],
    ['approval','采购审批',[['发起采购审批','校验输入'],['取消提交','未提交'],['查看审批人','部门经理']]],
    ['stock','物料库存',[['查询库存','36 件'],['无权访问','无权访问']]],
  ]
  for(const [id,name,pairs] of examples){
    const o=objects.find(x=>x.id===id)
    if(!o) continue
    const at=Date.now()-480000-q.tasks.length*7200000
    const set={id:uid(),object:id,name:name+'用例',version:1,at:at-86400000,samples:pairs.map(([input,expected])=>({input,expected}))}
    q.datasets.push(set)
    q.tasks.push({...evaluate(objects,o,set,q.judges[0],name+'回归评测',actor,'对比评测',80),at})
    const input=pairs[0][0]
    q.runs.push({id:uid(),object:id,name:o.config.name,actor,at:at-180000,joint:true,input,version:'草稿',...simulate(objects,o,input,true)})
  }
  return q
}
