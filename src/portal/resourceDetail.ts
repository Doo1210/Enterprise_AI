import type { ConnectorTool } from '@/business/connectorTools'
import type { Resource } from './catalog'

// Examples for the local catalog only. Directory entries use the original files and grants.
export const skillExamples: Record<string, string> = {
  excel: `## 分析步骤

1. 确认目标工作表、统计周期和指标单位。
2. 检查缺失值、重复行和格式异常，记录处理方式。
3. 按指定维度汇总数据，对照上期识别异常变化。

## 输出

先给出主要发现，再列出汇总表、异常数据所在行及建议复核项。`,
  writing: `## 检查步骤

1. 识别文档类型和适用的企业模板。
2. 逐级核对标题、术语、计量单位和正文格式。
3. 保留业务数据与原意，对缺少依据的修改标注待确认。

## 输出

按原文顺序列出位置、原文、建议写法和修改依据。`,
  summary: `## 摘要要求

- 保留原文的关键结论、数据和时间范围。
- 将已确认的决议和待讨论的问题分开列出。
- 汇总待办事项，注明负责人和截止日期。原文未提及的内容标记为待确认。`,
  contract: `## 提取步骤

1. 定位付款、交付、验收和违约条款。
2. 逐条记录条款编号、责任方、触发条件与期限。
3. 将条款冲突和缺失信息列为待复核项，并附原文位置。`,
}

export const demoOperations: Record<string, ConnectorTool[]> = {
  browser: [['read_page','读取当前网页的可见内容'],['fill_form','根据提供的信息填写表单，提交前由用户确认']],
  wecom: [['search_contacts','按姓名或部门查询通讯录'],['draft_message','起草消息'],['send_message','用户确认后发送消息']],
  calendar: [['list_events','查询指定时间段的日程'],['find_free_time','查找可用的会议时段']],
  erp: [['物料查询','按物料编码查询规格和单位'],['采购查询','按订单号查看采购进度与到货信息']],
  oa: [['个人待办','查询待办事项和处理期限'],['审批进度','查看审批节点和当前处理人']],
  wiki: [['知识检索','按关键词搜索企业百科和共享条目']],
  drive: [['文件检索','按名称查询有访问权限的共享文件']],
  tracker: [['项目进度','查询里程碑、任务负责人和截止日期']],
  mail: [['检索邮件','按主题或发件人查找邮件及附件'],['起草回复','根据所选邮件生成回复草稿']],
  crm: [['客户查询','查看客户档案、商机阶段和跟进记录']],
}

export function usageFor(r: Resource) {
  switch(r.id) {
    case 'calc': return {scope:'输入以毫米为单位的长度，输出对应的米数。例如 2500 mm 换算为 2.5 m。',limit:'仅换算长度，不会修改原图纸中的标注。'}
    case 'orders': return {scope:'输入采购订单号，查询订单状态和预计到货时间。',limit:'只读查询，结果受当前账号的采购数据权限限制。'}
  }
}
