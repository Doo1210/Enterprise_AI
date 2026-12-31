import type { NavEntry } from './sidebar'

export type AppType = '智能体' | '工作台'
export interface AppCard extends NavEntry {
  type: AppType
  desc: string
  origin: string
  color: string
  assistant?: string
  installed?: boolean
  requestId?: string
}

export const examples: Record<string,string> = {
  general:'把这些会议记录整理为带负责人和截止日期的行动清单。',
  docs:'总结这份报告的主要结论，列出需要补充的材料。',
  data:'比较本季度各月销售额，找出波动最大的产品。',
  procure:'对比两家供应商的报价、交期和付款条件。',
  engineering:'检查装配图中的尺寸标注和配合公差，列出待复核项。',
  audit:'检查招标文件中的资质要求和履约条款，标出潜在风险。',
}

// Keep business terms searchable without displaying category badges.
const topics: [string,RegExp][] = [
  ['采购管理',/采购|供应商|询价/],
  ['研发设计',/设计|图纸|制图|研发/],
  ['市场营销',/招投标|招标|投标|外贸|营销|销售/],
  ['项目管理',/项目管理|交付|项目周会|里程碑/],
  ['生产制造',/工艺|工序|物料|生产|质检|质量|设备/],
  ['工程建设',/造价|工程量/],
  ['软件研发',/Coding|代码|编程/i],
  ['数据分析',/数据分析|分析表格|统计/],
]
export function scenes(name:string,desc:string) {
  const matches=topics.filter(([,pattern])=>pattern.test(name+' '+desc)).map(([label])=>label)
  return matches.length ? matches : ['通用办公']
}
