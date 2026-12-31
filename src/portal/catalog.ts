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
  {id:'cost',name:'成本分析助手',icon:Calculator,color:'#bc7020',desc:'对比项目预算与实际支出，找出超支原因。',builtins:['excel','calc']},
  {id:'minutes',name:'会议纪要助手',icon:NotebookTabs,color:'#6956ce',desc:'从会议记录中提取决议、负责人和截止日期。',builtins:['summary','writing']},
]
export const isBuiltinAgent=(id:string)=>['general','docs','data','minutes'].includes(id)
export const workAgent = (id: string) => !id || id === 'general' ? 'default' : id.startsWith('directory:') ? id.slice('directory:'.length) : 'portal-' + id
export type Agent = typeof agents[number]
export const agentById = (id:string)=>agents.find(a=>a.id===id) ?? agents[0]

export const boards = [
  {id:'design',origin:'平台内置',name:'工程设计', icon:DraftingCompass, color:'#4464eb', desc:'对照 ET-052 图纸版本，定位评审依据，生成出图检查清单。',agent:'engineering',
    noun:'图纸',read:'查看图纸信息',write:'提交复核',done:'已提交复核', initial:'待复核', rows:[
      [etReviewRecord.id,etReviewRecord.title,'林知远',etReviewRecord.detail],['ET-053','齿轮箱零件图','陈晓','检查材料与热处理标注。'],['ET-054','液压支架设计图','张越','确认安装孔定位尺寸。']]},
  {id:'purchase',origin:'平台内置',name:'采购管理',icon:ShoppingBag,color:'#8964df',desc:'核查采购订单、供应商交期和审批进展。',agent:'procure',
    noun:'采购单',read:'查询订单详情',write:'提交审批',done:'审批中',initial:'待提交', rows:[
      ['PO-1024','精密轴承采购','林知远','采购 240 套精密轴承，核对含税金额和交期。'],['PO-1025','主轴毛坯采购','张越','确认材料牌号与到货批次。'],['PO-1026','控制模块采购','李婷','核对供应商资质和保修范围。']]},
  {id:'reports',origin:'平台内置',name:'报表中心',icon:Sheet,color:'#088d79',desc:'查看经营报表，核对收入、成本和预算执行情况。',agent:'data',
    noun:'报表',read:'查看报表数据',write:'提交复核',done:'已提交复核',initial:'待复核',rows:[
      ['RPT-001','月度经营分析','林知远','核对各事业部收入与月度目标的差异。'],['RPT-002','制造成本明细','张越','检查材料使用量与单位成本。'],['RPT-003','季度预算执行表','李婷','核对各部门支出与剩余预算。']]},
  {id:'inventory',origin:'平台内置',name:'资产盘点',icon:Boxes,color:'#367add',desc:'核对设备台账和实物记录，跟进盘点差异。',agent:'general',
    noun:'盘点单',read:'查看盘点明细',write:'确认盘点',done:'已盘点',initial:'待盘点',rows:[
      ['INV-001','一车间数控设备','张越','逐台核对设备编号与使用状态。'],['INV-002','检测室计量仪器','林知远','确认仪器保管人和存放位置。'],['INV-003','研发部移动终端','李婷','核对在用和借出设备数量。']]},
  {id:'scheduling',origin:'企业发布',name:'生产排程工作台',icon:CalendarCheck,color:'#386dd4',desc:'查看产线负荷，协调工单顺序和交期。',agent:'data',
    noun:'排程单',read:'查看生产计划',write:'确认排程',done:'已排程',initial:'待确认',rows:[
      ['SCH-301','一号线主轴加工','张越','安排 120 件主轴精加工，预留首件检验时间。'],['SCH-302','二号线齿轮装配','林知远','核对齿轮到料时间和装配工位。'],['SCH-303','三号线阀体试制','李婷','协调试制批次与量产工单的先后顺序。']]},
  {id:'traceability',origin:'企业发布',name:'质量追溯工作台',icon:ScanLine,color:'#098a78',desc:'按批次追溯检验记录，定位异常工序。',agent:'data',
    noun:'批次',read:'查看检验记录',write:'提交复检',done:'复检中',initial:'待复检',rows:[
      ['QC-201','轴套尺寸偏差','李婷','复核磨削工序后的内径测量记录。'],['QC-202','铸件表面缺陷','张越','追溯同炉次零件的外观检验结果。'],['QC-203','密封圈耐压异常','林知远','核对试验压力与保压时长。']]},
  {id:'maintenance',origin:'企业发布',name:'设备维保工作台',icon:Wrench,color:'#bc7020',desc:'跟踪设备巡检、保养计划和维修工单。',agent:'general',
    noun:'维保单',read:'查看维保记录',write:'确认完工',done:'已完工',initial:'待完工',rows:[
      ['MNT-101','加工中心主轴保养','林知远','检查润滑油位，记录试运行温升。'],['MNT-102','空压机滤芯更换','张越','更换进气滤芯，复核压差。'],['MNT-103','装配线传感器校准','李婷','校验定位精度并记录偏差。']]},
]
// 来源仅用于应用探索分组，开发调试中的工作台无需配置。
export type Board=Omit<typeof boards[number],'origin'>
// 申请前后保持相同的工作台顺序。
const boardOrder=['workbench/design','workbench/bidding','workbench/projects','workbench/purchase',
  'work/workbenches/workbench-design',...boards.map(b=>'workbench/'+b.id)]
export function boardRank(id:string){
  const index=boardOrder.indexOf(id)
  return index<0?boardOrder.length:index
}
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
