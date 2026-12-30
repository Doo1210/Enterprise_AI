import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { useAssetAccessStore } from './assetAccess'
import { useOrganizationAdminStore } from './organizationAdmin'
import { usePlatformStore } from './platform'

export const reviewTypes = ['应用发布','资源发布','资源变更','使用申请'] as const
export interface AdminReview {
  id: string
  type: typeof reviewTypes[number]
  title: string
  by: string
  detail: string
  dependencies?: string[]
  submittedAt: string
  status: 'pending' | 'approved' | 'rejected'
  note?: string
  reviewedAt?: string
  reviewer?: string
  tool?: boolean
}

export const useAdminReviews = defineStore('admin-reviews', () => {
  const access = useAssetAccessStore()
  const platform = usePlatformStore()
  const admin = useOrganizationAdminStore()
  const ago = (minutes: number) => new Date(Date.now() - minutes * 60000).toISOString()
  // 发布审批使用独立演示快照。审批通过不直接切换生产版本或分配员工权限。
  const submissions = ref<AdminReview[]>([
    { id:'app-purchase', type:'应用发布', title:'采购管理工作台', by:'采购开发空间', submittedAt:ago(12), status:'pending',
      detail:'增加供应商评分及订单提交功能，申请新增采购订单写入权限。',
      dependencies:['采购智能体 V1.1 · 已审核','合同分析技能 V2.0 · 已审核','采购提交工作流 · 随本次审核','ERP 连接器 · 新增订单写入'] },
    { id:'skill-analysis', type:'资源发布', title:'设备故障分析技能', by:'研发中心', submittedAt:ago(44), status:'pending',
      detail:'支持根据设备告警和维修记录生成排查建议，仅读取设备数据。', dependencies:['设备维护知识库 · 已审核','设备查询工具 V1.2 · 已审核'] },
    { id:'knowledge-policy', type:'资源变更', title:'采购制度知识库', by:'企业直属', submittedAt:ago(90), status:'pending',
      detail:'更新供应商准入规范及采购审批制度，保持现有使用范围。' },
  ])
  const people = computed(() => new Map(platform.users.map(u => [u.id, u.name])))
  const entries = computed<AdminReview[]>(() => {
    if (!admin.canVisitAdmin('admin-asset-requests')) return []
    const requests = access.reviewQueue.map<AdminReview>(item => ({
      id:item.id, type:'使用申请', title:item.asset.name, by:people.value.get(item.memberId) ?? '已移除成员',
      detail:item.purpose, submittedAt:item.submittedAt, status:item.status, note:item.note,
      reviewer:people.value.get(item.reviewerId ?? ''), reviewedAt:item.reviewedAt, tool:item.asset.type === '工具',
    }))
    return [...submissions.value,...requests].sort((a,b) => Date.parse(b.submittedAt)-Date.parse(a.submittedAt))
  })
  const pending = computed(() => entries.value.filter(item => item.status === 'pending'))
  function decide(id: string, decision:'approved'|'rejected', note:string) {
    const row = pending.value.find(item=>item.id===id)
    if (!row) return '申请已处理或超出审核权限'
    if (decision === 'rejected' && !note.trim()) return '请填写驳回原因'
    if (row.type === '使用申请') {
      const error = access.reviewRequest(row.id,decision,note)
      if (error) return error
    } else {
      Object.assign(row, { status:decision, note:note.trim(), reviewedAt:new Date().toISOString(), reviewer:platform.currentUser.name })
    }
    admin.recordReview(row.id,row.title,row.type,decision === 'approved' ? '已通过' : '已驳回')
    return ''
  }
  return { entries, pending, decide }
})
