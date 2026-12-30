import { etReviewRecord } from '@/business/etReviewRecord'
import { Sparkles, FileText, ChartNoAxesCombined, DraftingCompass, ShoppingBag,
  ShieldCheck, Sheet, BookOpen, Globe, Boxes, Cable, Wrench, Workflow, ScanLine, CalendarCheck,
  FileSearch, PenLine, Database, Calculator, MessageCircle, NotebookTabs } from 'lucide-vue-next'
import type { AssetDetailSection } from '@/business/assetDetailContent'
import type { ToolCategory } from '@/business/toolPresentation'
import { link } from '@/navigation'

export const agents = [
  {id:'general', name:'智能助理', icon:Sparkles, color:'#4268ee', desc:'整理信息、起草内容，协助处理日常工作。', builtins:['writing']},
  {id:'docs', name:'文档助手', icon:FileText, color:'#3285df', desc:'提炼长文重点，检查文档格式并生成摘要。', builtins:['summary','writing']},
  {id:'data', name:'数据分析助手', icon:ChartNoAxesCombined, color:'#009e86', desc:'分析表格、识别趋势，输出数据洞察。', builtins:['excel','calc']},
  {id:'engineering', name:'图纸审查智能体',icon:DraftingCompass,color:'#7162e4',desc:'检查工程图纸尺寸、公差与工艺规范。',builtins:['spec']},
  {id:'procure', name:'采购智能体',icon:ShoppingBag,color:'#d78021',desc:'核查采购订单、供应商信息和制度要求。',builtins:['policy']},
  {id:'audit',name:'合规审查助手',icon:ShieldCheck,color:'#bf578d',desc:'仅使用企业内部资料审查合同与投标条款。',builtins:['contract','policy']},
]
export const workAgent = (id: string) => !id || id === 'general' ? 'default' : id.startsWith('directory:') ? id.slice('directory:'.length) : 'portal-' + id
export type Agent = typeof agents[number]
export const agentById = (id:string)=>agents.find(a=>a.id===id) ?? agents[0]

export const boards = [
  {id:'design',name:'工程设计', icon:DraftingCompass, color:'#4464eb', desc:'对照 ET-052 图纸版本，定位评审依据，生成出图检查清单。',agent:'engineering',
    noun:'图纸',read:'查看图纸信息',write:'提交复核',done:'已提交复核', initial:'待复核', rows:[
      [etReviewRecord.id,etReviewRecord.title,'林知远',etReviewRecord.detail],['ET-053','齿轮箱零件图','陈晓','检查材料与热处理标注。'],['ET-054','液压支架设计图','张越','确认安装孔定位尺寸。']]},
  {id:'purchase',name:'采购管理',icon:ShoppingBag,color:'#8964df',desc:'核查采购订单、供应商交期和审批进展。',agent:'procure',
    noun:'采购单',read:'查询订单详情',write:'提交审批',done:'审批中',initial:'待提交', rows:[
      ['PO-1024','精密轴承采购','林知远','采购 240 套精密轴承，核对含税金额和交期。'],['PO-1025','主轴毛坯采购','张越','确认材料牌号与到货批次。'],['PO-1026','控制模块采购','李婷','核对供应商资质和保修范围。']]},
]
export type Board=typeof boards[number]
export const boardLinks=boards.map(b=>link('workbench/'+b.id,b.name,b.icon,b.color))
export const resourceTypes=['技能','工具','知识库','工作流','MCP 服务','连接器'] as const
export type ResourceType=typeof resourceTypes[number]
export const scopes=['智能助理和工作台','仅智能助理','仅工作台'] as const
export interface Resource {
  definition?: import('@/business/personalDefinition').PersonalDefinition
  id:string; name:string; type:ResourceType; desc:string; personal?:boolean; shared?:boolean; editable?:boolean; directory?:boolean; config:string
  workflowSections?:AssetDetailSection[]
  toolIdentifier?:string; toolCategory?:ToolCategory; origin?:string
  owned:boolean; enabled:boolean; authorized:boolean; scope:typeof scopes[number]
}
const icons:Record<string,typeof Sparkles> = {excel:Sheet,writing:PenLine,summary:FileSearch,contract:ScanLine,
  browser:Globe,wecom:MessageCircle,erp:Database,calendar:CalendarCheck,calc:Calculator,policy:NotebookTabs}
const style = {
  技能:[Boxes,'#745ae2'], 'MCP 服务':[Globe,'#197fcf'], 工具:[Wrench,'#bd7622'],连接器:[Cable,'#0b9486'],
  知识库:[BookOpen,'#5575db'], 工作流:[Workflow,'#4562bd'],
} as const
export function appearance(r:Resource) { return {icon:icons[r.id]||style[r.type][0], color:style[r.type][1]} }
export const needsAuth=(r:Resource)=>r.type==='MCP 服务'||r.type==='连接器'
export function resource(id:string,type:ResourceType,name:string,desc:string,owned=false,authorized=false):Resource {
  return {id,type,name,desc,config:'',owned,enabled:owned,authorized,scope:'智能助理和工作台'}
}
