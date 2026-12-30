import { watch } from 'vue'
import type { Pinia } from 'pinia'
import { usePlatformStore } from '@/business/stores/platform'
import { useShell } from '@/store'
import { agents, workAgent } from './catalog'

// Seed once per app, so leaving the conversation page cannot recreate a deleted record.
export function installConversationIndex(pinia: Pinia) {
  const platform = usePlatformStore(pinia)
  const shell = useShell(pinia)
  const owner = platform.currentUser.id
  for (const agent of agents) {
    const id = workAgent(agent.id)
    if (id === 'default' || platform.assistants.some(a => a.id === id)) continue
    platform.assistants.push({
      id, userId: owner, scope: 'personal', name: agent.name, description: agent.desc,
      instructions: agent.desc, resourceIds: ['model-deepseek'],
    })
  }
  const samples = [
    ['report', 'general', '', '本周项目进度汇总', '帮我整理本周各项目的最新进度和待确认事项。',
      '本周重点是样机联调、首件评审和客户交付。建议先确认联调问题的负责人，再更新交付计划。'],
    ['drawing', 'engineering', '', '图纸评审意见整理', '按专业整理 ET-052 图纸的二轮评审意见。',
      'ET-052 二轮评审有两项待办。复核接线标识，检查部件编号与材料清单是否一致。'],
    ['bids', 'audit', '', '招标文件关键条款分析', '帮我梳理投标资质要求和重要时间节点。',
      '建议优先核对投标截止时间、资质文件有效期及保证金要求。'],
    ['change-summary','docs', 'folder-review', '汇总设计变更说明', '整理设计变更说明，列出交付前的缺项。',
      '已按图纸编号整理了变更。\n\n1. **ET-052 电气图纸**还需确认接线标识。\n2. **ET-053 齿轮箱**缺少热处理说明。\n3. **ET-054 液压支架**待补复核人签字。\n\n建议先更新变更记录，再提交本轮评审。'],
    ['review-data','data', 'folder-review', '评审问题分布', '按类型统计本轮 18 条评审意见。', '尺寸标注 8 条、材料与工艺 6 条、归档信息 4 条。尺寸标注问题最多，约占 44%。'],
    ['review-minutes','docs', 'folder-meetings', '整理评审会纪要', '提取会议的三项决议。', '周三前补齐图纸变更，周四由工艺组复核，周五统一归档。'],
    ['support-data','data', 'folder-service', '售后工单完成率', '帮我核对各类工单的完成率。', '共受理 31 单，完成 25 单，完成率 80.6%。待办集中在设备使用和备件更换。'],
    ['checklist','docs', 'folder-review', '交付材料缺项清单', '复核交付资料的归档情况。', '图纸、材料清单已归档，待补现场照片与复核人签字。'],
    ['feedback','docs', 'folder-meetings', '提取客户反馈', '梳理会上客户反馈的两个问题。', '客户希望提供一份版本差异表，并提前确认到场培训时间。'],
    ['weekly-copy','docs', '', '周报措辞校对', '把周报的第一句写得更简洁。', '本周完成样机联调，进入首件评审。'],
  ]
  samples.forEach(([id, agent, folderId, title, prompt, reply], index) => {
    if (owner !== 'lin' || platform.conversations.some(chat => chat.id === id)) return
    const minutesAgo = index < 3 ? (index + 1) * 10 : (index - 2) * 60
    const time = new Date(Date.now() - minutesAgo * 60000).toISOString()
    platform.conversations.push({
      id, userId: owner, title, assistantId: workAgent(agent), directory: folderId ? { folderId } : {},
      createdAt: time, updatedAt: time, messages: [
        { id: id + '-q', role: 'user', text: prompt, createdAt: time },
        { id: id + '-a', role: 'assistant', text: reply, createdAt: time },
      ],
    })
  })

  // Global search only needs links. The conversation store owns all messages and titles.
  watch(() => platform.personalConversations
    .filter(chat => !chat.archived && chat.messages.length)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map(({ id, title }) => ({ id, title })),
    recent => { shell.sessions = recent }, { immediate: true })
}
