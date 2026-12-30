import {
  BriefcaseBusiness, CalendarDays, ClipboardCheck,
  ClipboardList, Database, DraftingCompass, FileCheck2, FilePenLine, Files, FileText, FolderKanban,
  Handshake, Mail, MessageSquareText, PackageCheck, ScanText, Search,
  Settings2, Sheet, ShieldCheck, ShoppingBag, UsersRound, type LucideIcon,
} from 'lucide-vue-next'
import { toolPresentation } from '@/business/toolPresentation'
import { appearance, type Resource, type ResourceType } from './catalog'

export const centerTabs = [
  { type:'技能', label:'技能', action:'添加', status:'已添加' },
  { type:'工具', label:'工具', action:'添加', status:'已添加' },
  { type:'知识库', label:'知识', action:'添加', status:'已添加' },
  { type:'工作流', label:'工作流', action:'添加', status:'已添加' },
  { type:'MCP 服务', label:'MCP', action:'添加', status:'已添加' },
  { type:'连接器', label:'连接器', action:'添加', status:'已添加' },
] as const satisfies readonly { type:ResourceType; label:string; action:string; status:string }[]

export function centerTab(type:unknown) {
  return centerTabs.find(tab=>tab.label===type || tab.type===type) ?? centerTabs[0]
}
export function resourceDialogType(r:Resource) {
  if(r.type==='MCP 服务')return 'MCP'
  if(r.type==='工具')return r.type
}

// The migrated directory supplies tool categories. Group other demo items by business use.
const topics:[RegExp,string,LucideIcon,string][] = [
  [/知识入库|知识更新/,'知识管理',Files,'#2671dd'],
  [/Excel|数据|表格|台账|报表/i,'数据分析',Sheet,'#079568'],
  [/合同|招标|投标/,'采购与合同',FileCheck2,'#bd6c23'],
  [/采购|供应商|订单|报价/,'采购与合同',ShoppingBag,'#ba5791'],
  [/工艺|工序|工程|图纸|设计|仿真/,'工程设计',DraftingCompass,'#506ae5'],
  [/设备|生产|物料|库存/,'生产制造',Settings2,'#327fa7'],
  [/质量|质检|偏差|验收|异常|风险/,'质量管理',ShieldCheck,'#0c9286'],
  [/交付|签收/,'项目协作',PackageCheck,'#167fc8'],
  [/项目|迭代|变更|发布/,'项目协作',FolderKanban,'#7860d5'],
  [/纪要|会议|决议|评审/,'项目协作',ClipboardList,'#c67e17'],
  [/协作|交接|团队|微信/,'项目协作',UsersRound,'#367aca'],
  [/客户|回访|售后|服务工单|现场|服务复核|服务知识/,'客户服务',MessageSquareText,'#29859b'],
  [/周报|汇报|撰写|邮件/,'文档写作',FilePenLine,'#6055da'],
  [/摘要|总结|归纳/,'文档写作',ScanText,'#0787a0'],
  [/文档|资料|档案|材料|制度|标准/,'文档写作',Files,'#2671dd'],
  [/日程|计划|待办|本周/,'通用办公',CalendarDays,'#db6651'],
  [/复核|检查/,'通用办公',ClipboardCheck,'#428a58'],
]
const connectorTopics:[RegExp,string,LucideIcon,string][] = [
  [/知识|百科|搜索/,'知识管理',Search,'#0b9b95'],
  [/文档|网盘|云盘|文件|资料/,'文档管理',FileText,'#387ae4'],
  [/项目|研发|任务|代码|设计/,'项目协作',FolderKanban,'#8055d6'],
  [/邮件|邮箱/,'办公协同',Mail,'#de7920'],
  [/办公|日历|会议|通信|微信|消息|钉钉|飞书/,'办公协同',BriefcaseBusiness,'#3273df'],
  [/客户|销售|营销/,'业务运营',Handshake,'#ad549a'],
  [/质量|质检/,'业务运营',ShieldCheck,'#238ba7'],
  [/数据|ERP|采购|订单|财务/i,'业务运营',Database,'#009274'],
]
const toolColors: Record<string,string> = {
  文件与文档:'#3873db', 表格与数据:'#099060', 工程与设计:'#805adb', 网页与浏览器:'#15899e',
  规划与任务:'#c27422', 用户交互:'#585dde', 媒体处理:'#c35799', 记忆管理:'#098e8e', 助理协作:'#376fcc',
}

export function resourceCard(r:Resource) {
  const origin=r.personal?'个人添加':r.shared?'成员共享':r.origin || '企业提供'
  if(r.type==='工具') {
    const { category,icon }=toolPresentation({...r,id:r.id.replace(/^directory:/,''),
      toolCategory:r.id==='calc'?'工程与设计':r.id==='orders'?'表格与数据':r.toolCategory})
    return {r,origin,category,icon:r.directory?icon:appearance(r).icon,color:toolColors[category]||'#52708d'}
  }
  const rules=r.type==='连接器'?connectorTopics:topics
  const topic=rules.find(([pattern])=>pattern.test(r.name))
  const fallback=appearance(r)
  let category=topic?.[1] || (r.type==='连接器'?'效率工具':'通用办公')
  if(category==='文档写作' && r.type!=='技能')category='文档管理'
  const icon=r.type==='连接器'||r.directory ? topic?.[2]||fallback.icon : fallback.icon
  return {r,origin,category:r.personal?'个人添加':category,icon,color:topic?.[3]||fallback.color}
}
