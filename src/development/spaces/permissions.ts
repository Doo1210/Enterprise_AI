export const roles = ['空间所有者','空间管理员','开发成员','只读成员'] as const
export type Role = typeof roles[number]

export function roleAccess(role:Role,developerPublish:boolean){
  const owner=role==='空间所有者'
  const manage=owner||role==='空间管理员'
  const edit=role!=='只读成员'
  const publish=manage||role==='开发成员'&&developerPublish
  return {view:true,owner,manage,edit,publish}
}

export function rolePermissions(personal:boolean){
  const actions = [
    {name:'查看应用和资源',key:'view'},
    {name:'创建和编辑应用、资源',key:'edit'},
    {name:'调试与评测',key:'edit'},
    {name:'发布版本',key:'publish'},
    {name:personal?'修改空间简介':'维护空间设置与成员',key:'manage'},
    {name:'管理发布权限',key:'manage',team:true},
    {name:'查看用量与操作日志',key:'manage'},
    {name:'任免空间管理员',key:'owner',team:true},
    {name:'转让和删除团队空间',key:'owner',team:true},
  ] as const
  return actions.filter(action=>!personal||!('team' in action))
}
