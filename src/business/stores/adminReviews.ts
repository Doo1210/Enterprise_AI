import { useApplicationAccess } from './applicationAccess'
import { useSpaces } from '@/development/spaces/store'
import { enterpriseId } from '@/development/lifecycle/enterprise'
import { enterprise } from '@/development/lifecycle/channels'
import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { usePublications, scopeText } from '@/development/lifecycle/publication'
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
  linked?:boolean
  enterprise?:boolean
  applicationId?:string
  accessApp?:string
  department?:string
  channel?:string
  takeDown?:boolean
  source?:string
  failure?:string
  tool?: boolean
}

export const useAdminReviews = defineStore('admin-reviews', () => {
  const pub=usePublications()
  const access = useAssetAccessStore()
  const applications=useApplicationAccess()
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
  const spaces=useSpaces()
  const people = computed(() => new Map(platform.users.map(u => [u.id, u.name])))
  const entries = computed<AdminReview[]>(() => {
    if (!admin.canVisitAdmin('admin-asset-requests')) return []
    const requests = access.reviewQueue.map<AdminReview>(item => ({
      id:item.id, type:'使用申请', title:item.asset.name, by:people.value.get(item.memberId) ?? '已移除成员',
      detail:item.purpose, submittedAt:item.submittedAt, status:item.status, note:item.note,
      reviewer:people.value.get(item.reviewerId ?? ''), reviewedAt:item.reviewedAt, tool:item.asset.type === '工具',
    }))
    const linked=pub.reviews.map<AdminReview>(r=>({
      id:r.id,linked:true,type:['agents','apps'].includes(r.kind)?'应用发布':'资源发布',
      enterprise:r.targets?.some(t=>t.type===enterprise),
      applicationId:r.status==='已通过'&&r.targets?.some(t=>t.type===enterprise)?enterpriseId(r.space,r.object):undefined,
      channel:r.targets?.map(t=>t.type).join('、'),
      takeDown:r.action==='下架',
      source:(r.kind==='agents'?'智能体 · ':r.kind==='apps'?'工作台 · ':'')+(spaces.catalog.find(s=>s.id===r.space)?.name||'已删除空间'),
      failure:r.error,
      title:r.settings.name+' '+r.tag,by:r.actor,submittedAt:new Date(r.at).toISOString(),
      detail:r.targets?.length?[r.settings.description,r.note].filter(Boolean).join(' · ')||'未填写说明':
        [r.action,scopeText(r.settings),r.settings.category,r.settings.description,r.note].filter(Boolean).join(' · '),
      status:r.status==='待审批'?'pending':r.status==='已驳回'?'rejected':'approved',
      reviewer:r.reviewer,reviewedAt:r.reviewedAt?new Date(r.reviewedAt).toISOString():undefined,
      note:r.reviewNote,dependencies:r.dependencies,
    }))
    const uses=applications.queue.map<AdminReview>(r=>({
      id:r.id,type:'使用申请',title:r.name,accessApp:r.kind,by:people.value.get(r.memberId)??'已移除成员',department:r.department,
      detail:r.purpose,submittedAt:r.submittedAt,status:r.status==='approved'?'approved':r.status==='pending'?'pending':'rejected',
      note:r.note,reviewedAt:r.reviewedAt,reviewer:r.reviewer,
    }))
    return [...uses,...linked,...submissions.value,...requests].sort((a,b) => Date.parse(b.submittedAt)-Date.parse(a.submittedAt))
  })
  const pending = computed(() => entries.value.filter(item => item.status === 'pending'))
  function decide(id: string, decision:'approved'|'rejected', note:string) {
    const row = pending.value.find(item=>item.id===id)
    if (!row) return '申请已处理或超出审核权限'
    if (decision === 'rejected' && !note.trim()) return '请填写驳回原因'
    if(row.linked){
      const error=pub.decide(id,decision==='approved',platform.currentUser.name,note.trim())
      if(error)return error
    }else if(row.accessApp){
      const error=applications.decide(id,decision,note)
      if(error)return error
    }else if (row.type === '使用申请') {
      const error = access.reviewRequest(row.id,decision,note)
      if (error) return error
    } else {
      Object.assign(row, { status:decision, note:note.trim(), reviewedAt:new Date().toISOString(), reviewer:platform.currentUser.name })
    }
    const failure=entries.value.find(r=>r.id===id)?.failure
    admin.recordReview(row.id,row.title,row.type,failure?'审批通过，发布失败 · '+failure:decision === 'approved' ? '已通过' : '已驳回')
    return ''
  }
  return { entries, pending, decide }
})
