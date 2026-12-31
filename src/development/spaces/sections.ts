import type { Space } from './store'
const sections=[
  {id:'settings',title:'基本信息'},
  {id:'members',title:'成员与权限',team:true},
  {id:'assets',title:'应用与资源',team:true},
  {id:'grants',title:'开发授权',team:true},
  {id:'usage',title:'用量统计'},
  {id:'logs',title:'操作日志',team:true},
]
export const spaceSections=(space:Space)=>sections.filter(item=>!space.personal||!item.team)
