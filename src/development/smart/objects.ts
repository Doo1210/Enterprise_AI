import { extensionTemplate,type Build,type ExtensionFiles } from '../extensions/source'
import type { KnowledgeDocument } from '@/business/assetDetailContent'
import { initialSource } from './source'
import { Bot, PanelsTopLeft, Workflow, Blocks, Wrench, Cable, MessagesSquare, BookOpen } from 'lucide-vue-next'

export const kinds = {
  agents: { title:'智能体', icon:Bot, color:'#3569ef', action:'创建智能体', hint:'角色、模型与能力' },
  apps: { title:'工作台', icon:PanelsTopLeft, color:'#8055dc', action:'构建工作台', hint:'业务界面与交互' },
  flows: { title:'工作流', icon:Workflow, color:'#009e92', action:'编排工作流', hint:'节点与执行顺序' },
  skills: { title:'技能', icon:Blocks, color:'#e68a26', action:'开发技能', hint:'可复用的任务说明' },
  tools: { title:'工具', icon:Wrench, color:'#318bd9', action:'开发工具', hint:'接口与参数' },
  connectors: { title:'连接器', icon:Cable, color:'#8055dc', action:'创建连接器', hint:'连接外部系统' },
  plugins: { title:'会话扩展', icon:MessagesSquare, color:'#c65788', action:'开发会话扩展', hint:'为会话添加交互功能或侧栏' },
  knowledge: { title:'知识库', icon:BookOpen, color:'#398469', action:'创建知识库', hint:'问答与参考资料' },
}
export type Kind = keyof typeof kinds
export const developmentKinds = ['agents','apps','flows','skills','tools'] as const
export const referenceOnly = (kind:Kind)=>kind==='knowledge'||kind==='connectors'
export const types = Object.keys(kinds) as Kind[]
export const models = ['DeepSeek-V3', 'Qwen3-Plus', 'DeepSeek-R1']
export const modes = { Agent:'自主开发', Plan:'制定方案', Ask:'只读问答', Debug:'诊断问题' }
export type Mode = keyof typeof modes
export type Config = {
  name:string; description:string; model:string; prompt:string; refs:string[]; memory:boolean
  enterpriseRefs?:string[]
  extension?:ExtensionFiles
  documents?:KnowledgeDocument[]
  skillPackage?:{ slug:string; metadata:Record<string,unknown>; binary:string[] }
  steps:string[]; code:string; url:string; method:string; params:string; temperature:number
  files:Record<string,string>; icon:string; disabled:string[]; mcp:string[]; context:string; returns:string
}
export type Version = {
  tag:string; content:string; time:string; at?:number; author?:string; note?:string
  dependencies?:{id:string; name:string; tag:string}[]
}
export type ReleaseSettings = {
  name:string; description:string; icon:string; category:string
  scope:'全企业'|'指定部门'|'指定成员'|'企业共享'; recipients:string[]
}
export type ReleaseRecord = {
  targets?:import('../lifecycle/channels').Target[]
  settings?:ReleaseSettings; requestId?:string; reviewer?:string; reviewNote?:string
  tag:string; at:number; actor:string; note:string; channels:string[]
  action:'首次发布'|'发布'|'重新发布'|'回滚发布'|'修改范围'|'下架'; previous?:string; error?:string
}
export type Resource = {
  id:string; kind:Kind; config:Config; saved:string; versions:Version[]
  // versions[0] 为最近一次发布的版本，各渠道独立锁定版本。
  candidates?:Version[]
  releases?:ReleaseRecord[]
  lastOpened?:number
  builds?:Build[]
  sample?:string
}
export type PlanItem = {kind:Kind; name:string; reuse:string}
export type Plan = {request:string; rows:PlanItem[]; created:string[]}
export type Patch = {id:string; path?:string; field:'name'|'prompt'|'description'|'code'; before:string; after:string; status:'待确认'|'已应用'|'已忽略'|'已撤销'}
export type Turn = {user:string; destination?:string; answer:string; objects?:string[]; plan?:Plan; patch?:Patch; context?:string[]; mode?:Mode; model?:string}
export const uid = () => crypto.randomUUID() as string
export function resource(kind:Kind, name:string, id?:string, refs:string[]=[], purpose='', sample?:string):Resource {
  const description = purpose || '配置' + name + '的业务规则和使用范围。'
  const config:Config = {
    name, description, model:models[0], refs, memory:true, temperature:0.5,
    prompt:'你是' + name + '。' + description + '\n\n先确认用户的任务和必要信息，再调用已授权的工具。对无法确认的结果，说明原因并请用户补充信息。',
    steps:['接收请求','校验输入',name.replace(/工作流$/,''),'返回结果'],
    icon:'bot', disabled:[], mcp:[], context:'当前页面、选中记录、筛选条件', returns:'{\n  "id": "string",\n  "status": "string"\n}',
    ...(kind==='skills' ? {files:{},code: '# '+name+'\n\n## 适用场景\n'+description+'\n\n## 执行步骤\n1. 核对输入资料\n2. 执行业务检查\n3. 输出结论和依据'
    } : initialSource(kind,name)),
    url:kind==='connectors'?'https://example.com/api':'/api/query', method:'GET', params:'{\n  "id": "string"\n}',
  }
  if(kind==='plugins')Object.assign(config,extensionTemplate(name,description,sample||'session-'+uid()))
  if(kind==='knowledge'){
    config.prompt=''
    config.documents=id==='policy'?[
      {title:'采购审批权限',meta:'审批制度 · v1.2',text:'采购申请需注明成本中心、物料清单和预算来源。申请人提交后，由部门负责人核对预算。',paragraphs:[
        {heading:'金额分级',body:'示例流程中，金额不超过 5 万元的申请由部门负责人审批，超过 5 万元的申请还需采购总监复核。'},
        {heading:'变更与撤回',body:'审批完成前可撤回修改。变更供应商或调整金额后，需重新提交审批。'}]},
      {title:'供应商准入清单',meta:'供应商管理 · v2.0',text:'提交供应商登记表、资质证明和质量评审记录。采购专员核对有效期后，发起准入评审。'},
      {title:'到货验收与付款',meta:'结算规范 · v1.0',text:'核对订单、入库记录和发票金额。数量或单价不一致时，暂停付款并通知采购专员。'},
    ]:id==='spec'?[
      {title:'机械图纸审查要点',meta:'设计规范 · v2.1',text:'按标题栏、视图、尺寸标注和技术要求的顺序复核图纸。',paragraphs:[
        {heading:'尺寸与单位',body:'确认尺寸基准、计量单位和关键尺寸链完整，避免重复标注。'},
        {heading:'公差复核',body:'对照工艺卡检查上下偏差。超出公差时标记对应图号与尺寸位置，交由工艺人员复核。'}]},
      {title:'工艺卡送审清单',meta:'送审流程 · v1.0',text:'附上零件图、材料牌号、工序说明和检验记录，核对图纸版次后提交。'},
    ]:[]
  }
  if(id==='erp')config.url='https://erp.example.com/api'
  if(id==='supply')config.url='https://supply.example.com/api'
  if(id==='orders')config.url='/api/orders'
  if(id==='stock')config.url='/api/inventory'
  if(id==='unit'){ config.url='/api/convert';config.method='POST' }
  if(id==='approval')config.steps=['接收请求','校验输入','查询采购订单','核对金额与审批权限','提交审批']
  if(id==='review')config.steps=['接收工艺卡','检查图纸尺寸','标记待复核项','生成送审意见']
  if(kind==='skills' && id) config.files['references/检查清单.md']='# '+name+'检查清单\n\n- '+description+'\n- 核对原始资料并标记缺失项。\n- 记录复核结果和依据。'
  const saved = JSON.stringify(config)
  return {id:id??uid(),kind,config,saved,versions:id?[{tag:'v1.0.0',content:saved,time:'初始版本'}]:[],sample}
}

export function seedObjects() {
  const objects = [
    resource('agents','图纸审查智能体','drawing',['check','spec'],'核对工程图纸的尺寸、公差和技术要求，标记需要复核的内容。'),
    resource('agents','采购智能体','buyer',['orders','policy'],'查询采购订单，评估供应商并解释采购制度。'),
    resource('apps','BOM 对比','bom',['drawing'],'比较两版物料清单并汇总差异。','bom-compare'),
    resource('apps','生产进度工作台','factory',['drawing','stock'],'跟踪工单进度并及时发现物料短缺。'),
    resource('flows','采购审批','approval',['orders'],'核对采购金额并提交给相应审批人。'),
    resource('flows','工艺卡送审','review',['check'],'复核工艺数据并生成送审意见。'),
    resource('skills','图纸尺寸校验','check',[],'检查关键尺寸、公差与单位。'),
    resource('skills','合同条款提取','contract',[],'提取合同付款条件和履约节点。'),
    resource('tools','订单查询','orders',['erp'],'按单号查询订单状态与金额。'),
    resource('tools','库存查询','stock',['erp'],'根据物料编码查询可用库存。'),
    resource('connectors','ERP 连接器','erp',[],'访问企业订单与物料数据。'),
    resource('connectors','供应链连接器','supply',[],'读取供应商与到货信息。'),
    resource('knowledge','采购制度','policy',[],'采购审批权限、付款节点和供应商准入规则。'),
    resource('knowledge','工艺标准','spec',[],'工程图纸与加工工艺质量标准。'),
    resource('plugins','CAD 图纸批注','cad',[],'为图纸添加定位批注。','cad-annotation'),
    resource('plugins','会话待办','tasks-panel',[],'将会话中的跟进事项收集到侧栏，便于逐项核对。','session-tasks'),
    resource('tools','工程单位换算','unit',[],'将长度从毫米换算为米。','unit-converter'),
  ]
  // 演示空间保留几份与当前草稿不同的线上快照。
  const previous:Record<string,Partial<Config>>={
    drawing:{refs:['spec'],description:'根据工艺标准核对技术要求。'},
    buyer:{refs:['policy']},
    factory:{refs:['drawing'],context:'当前页面'},
    approval:{steps:['接收请求','提交审批','返回结果']},
    stock:{description:'查询物料的账面库存。'},
  }
  for(const [index,o] of objects.entries()){
    const v=o.versions[0]
    v.at=Date.now()-(index+1)*86400000
    v.time=new Date(v.at).toLocaleString('zh-CN')
    const live={...o.config,...previous[o.id]}
    v.content=JSON.stringify(live)
    v.dependencies=live.refs.map(id=>({id,name:objects.find(item=>item.id===id)!.config.name,tag:'v1.0.0'}))
    v.note='首次发布'
  }
  return objects
}
export function skillFiles(c:Config){
  return {skillMetadata:c.skillPackage?.metadata,
    skillFiles:Object.entries(c.files).map(([name,content])=>({
      name,content,encoding:c.skillPackage?.binary.includes(name)?'base64' as const:undefined,
    }))}
}
export function check(o:Resource) {
  const c = o.config
  if (!c.name.trim()) return '请填写对象名称'
  if(o.kind==='plugins'&&c.extension){
    try {
      const manifest=JSON.parse(c.files['manifest.json'])
      if(manifest.id!==c.extension.bundle||manifest.type!=='session')return '请核对会话扩展的标识和类型'
      if(!c.extension.entry||!c.code.trim()||(manifest.entry||'src/index.ts')!==c.extension.entry)return '请检查会话扩展的入口文件'
    }catch{return '请检查 manifest.json 格式'}
  }
  if (o.kind==='agents' && !c.prompt.trim()) return '请填写角色与指令'
  if (o.kind==='skills' && !c.code.trim()) return '请填写技能指令'
  if (o.kind==='agents' && c.prompt.length>20000) return '人格不能超过 20,000 个字符'
  if (o.kind==='flows' && c.steps.some(x=>!x.trim())) return '请补充空白节点的名称'
  if (['tools','connectors'].includes(o.kind)) {
    if (!c.url.trim()) return '请填写接口地址'
    if(o.kind==='connectors'){
      try {
        if(!['http:','https:'].includes(new URL(c.url).protocol))return '连接器地址仅支持 HTTP 或 HTTPS'
      } catch {return '请填写完整的连接器地址'}
    }
    try { JSON.parse(c.params); if(o.kind==='tools') JSON.parse(c.returns) } catch { return '参数需要使用有效的 JSON' }
  }
  return ''
}
export function makePlan(text:string, objects:Resource[], mentions:string[], intent?:Kind):Plan {
  const detected = types.find(k=>text.includes(kinds[k].title))
  const kind = intent || (text.includes('会话扩展')?'plugins':/工作台|平台|系统/.test(text)?'apps':/智能体|agent|助手/i.test(text)?'agents':detected || 'agents')
  const topic = text.replace(/^(请|帮我|我想|想要|一个|一套|搭建|构建|开发|设计|创建|做|新建|编排|生成|实现|用于|可以|能|的|\s)+/g,'')
    .split(/[,，。\n、：:！!]|支持|包含|需要|具备|提供/)[0].replace(/(智能体|工作台|工作流|技能|会话扩展|工具|知识库|连接器|助手|系统|平台|Agent)$/i,'').slice(0,16)
  const subject = topic || (/采购/.test(text)?'采购管理':'业务')
  const rows:PlanItem[] = []
  function newRow(type:Kind,name:string) {
    const existing = objects.find(o=>o.kind===type && o.config.name===name)
    rows.push({kind:type,name,reuse:existing?.id || ''})
  }
  const reuse = (id:string) => {
    const o = objects.find(item=>item.id===id)
    if (o && !rows.some(row=>row.reuse===id)) rows.push({kind:o.kind,name:o.config.name,reuse:id})
  }
  if(referenceOnly(kind)) {
    const existing=objects.find(o=>o.kind===kind && text.includes(o.config.name)) || objects.find(o=>o.kind===kind)
    if(existing) reuse(existing.id)
  } else newRow(kind,subject+kinds[kind].title)
  if (kind==='apps' && /采购/.test(text)) {
    newRow('agents','采购管理智能体')
    newRow('skills','供应商评估')
    newRow('flows','采购订单审批')
    ;['orders','erp','policy'].forEach(reuse)
  } else if (kind==='apps' || kind==='agents') {
    if (kind==='apps') newRow('agents',subject+'智能体')
    if (/审批|流程|工作流|报修/.test(text)) newRow('flows',subject+'流程')
    if (/技能|评估|分析|检查/.test(text)) newRow('skills',subject+'分析')
    if (/订单|采购/.test(text)) reuse('orders')
    if (/库存|物料/.test(text)) reuse('stock')
    if (/图纸|工艺/.test(text)) reuse('spec')
    if (/工具/.test(text) && !rows.some(r=>r.kind==='tools')) newRow('tools',subject+'查询')
  }
  mentions.forEach(reuse)
  return {request:text,rows,created:[]}
}
