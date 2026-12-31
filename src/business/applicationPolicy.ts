import type { Notice } from '@/notifications'

export interface UsePolicy {
  mode:'直接使用'|'申请使用'
  everyone:boolean
  scope:string[]
  exempt:string[]
  reviewer:string
  approved:string[]
}
export interface UseRequest {
  id:string
  appId:string
  name:string
  kind:'智能体'|'工作台'
  memberId:string
  department:string
  purpose:string
  submittedAt:string
  status:'pending'|'approved'|'rejected'|'withdrawn'|'closed'
  opened?:boolean
  reviewer?:string
  reviewedAt?:string
  note?:string
}
export const requestLabels={pending:'审批中',approved:'已通过',rejected:'未通过',withdrawn:'已撤回',closed:'已结束'}
export interface AppAccessData {
  rules:Record<string,UsePolicy>
  hidden:string[]
  requests:UseRequest[]
  notices:(Notice & {memberId:string})[]
}
export function initialAccess():AppAccessData {
  const sample=(exempt:string[]=[]):UsePolicy=>({mode:'申请使用',everyone:true,scope:[],exempt,reviewer:'',approved:[]})
  return {rules:{
    'portal-audit':sample(['member:lin']),
    'workbench/purchase':sample(['member:lin']),
    'portal-cost':sample(),
    'portal-minutes':sample(),
    'workbench/reports':sample(),
    'workbench/inventory':sample(),
    'workbench/scheduling':sample(),
    'workbench/traceability':sample(),
    'workbench/maintenance':sample(),
  },hidden:[],requests:[],notices:[]}
}
