import { sample } from './notifications'
import {
  Boxes, ChartNoAxesCombined, ClipboardList, FolderArchive, LayoutDashboard, Puzzle,
  Logs, MonitorCog, Settings, ShieldCheck, UsersRound, Users, LayoutGrid, Layers3,
} from 'lucide-vue-next'
import { link, type Group, type Item, type AdminPage } from './navigation'
import { mountPlatform } from './main'
import { useOrganizationAdminStore } from './business/stores/organizationAdmin'
import { useAdminReviews } from './business/stores/adminReviews'
import { themeVars } from './business/themeColors'

// 每项保留原有路由和权限。合并后的入口打开该角色可访问的第一个页面。
function navigation(): Group[] {
  const org = useOrganizationAdminStore()
  const page = (id: string, title: string, permission = 'admin-' + id): AdminPage[] =>
    org.canVisitAdmin(permission) ? [{ id: 'admin/' + id, title }] : []
  function module(title: string, icon: Item['icon'], pages: AdminPage[]): Item[] {
    return pages.length ? [{ ...link(pages[0].id, title, icon), pages }] : []
  }
  const directories = org.accessibleDirectories.filter(d => d.id !== 'knowledge')
  const directoryPages = directories.map(d => ({ id:d.path.slice(1), title:d.name }))
  const workflow = directoryPages.find(p => p.id.endsWith('/workflow'))
  const apps = [...page('assistants','智能体'), ...page('workbenches','工作台')]
  const extensions = org.managedExtensionCategories.some(c=>c.value!=='workbench')
  const reviews = org.canVisitAdmin('admin-asset-requests') ? useAdminReviews() : undefined
  const groups: Group[] = [
    { title: '', items: [
      ...(org.canVisitAdmin('admin-overview') ? [link('overview', '管理概览', LayoutDashboard)] : []),
      ...(reviews ? [{ ...link('admin/asset-requests','审批中心',ClipboardList),
        badge: reviews.pending.length ? String(reviews.pending.length) : undefined }] : []),
    ] },
    { title: '应用与资源', items: [
      ...module('应用管理',LayoutGrid,[
        ...(apps.length === 2 ? [{id:'admin/applications',title:'全部'}] : []), ...apps,
      ]),
      ...module('资源管理',Layers3,[
        ...page('models','模型'), ...page('skills','技能'), ...page('tools','工具'), ...page('knowledge','知识'),
        ...(workflow ? [workflow] : org.isAdmin ? [{id:'admin/workflows',title:'工作流'}] : []),
        ...page('mcp','MCP'), ...page('connectors','连接器'),
        ...directoryPages.filter(p => p !== workflow),
      ]),
      ...module('插件管理',Puzzle,page('plugins','插件管理')),
      ...module('资源包管理',FolderArchive,page('business-assets','资源包管理')),
    ] },
    { title: '组织与权限', items: [
      ...module('组织架构',UsersRound,[...page('members','用户管理'), ...page('departments','部门管理')]),
      ...module('用户分组',Users,page('groups','用户分组')),
      ...module('角色与权限',ShieldCheck,page('roles','角色与权限')),
      ...module('开发空间',Boxes,page('spaces','开发空间')),
    ] },
    { title: '运营管理', items: [
      ...module('运行记录',MonitorCog,[
        ...page('assistant-runs','智能体'), ...page('workbench-runs','工作台'), ...page('runs','任务执行','admin-scenario-runs'),
      ]),
      ...module('用量与费用',ChartNoAxesCombined,page('usage','用量与费用')),
      ...module('审计日志',Logs,page('changes','审计日志')),
    ] },
    { title: '系统设置', items: [
      ...module('平台设置',Settings,[
        ...page('appearance','外观设置'), ...page('connections','连接与通知'),
        ...(extensions ? page('extensions','平台扩展') : []),
      ]),
    ] },
  ]
  return groups.filter(group=>group.items.length)
}

const history = [
  sample('roles', 'permission', 36, '角色权限已更新', '查看最新的角色授权范围。', '/admin/roles'),
  sample('connections', 'maintenance', 210, '系统连接检查完成', '可查看各项连接的可用状态。', '/admin/connections', true),
  sample('audit', 'security', 1480, '检测到敏感权限变更', '请在审计日志中核对近期的授权操作。', '/admin/changes', true),
  sample('usage', 'system', 3020, '用量统计已更新', '可查看组织用量与费用明细。', '/admin/usage', true),
  sample('review', 'maintenance', 5900, '运行记录已汇总', '查看工作台近期的运行情况。', '/admin/workbench-runs', true),
]
mountPlatform({
  id: 'admin',
  get homeId() {
    const org = useOrganizationAdminStore()
    return org.isAdmin ? 'overview' : org.adminHome.slice(1)
  },
  get groups() { return navigation() },
  get identity() {
    const { appearance } = useOrganizationAdminStore()
    const style: Record<string, string> = {}
    if (appearance.theme !== 'blue') {
      const colors = themeVars(appearance.theme)
      style['--rail-accent'] = colors['--accent']
      style['--rail-selected'] = style['--rail-avatar'] = colors['--soft']
    }
    return {
      style,
    }
  },
  get notices() {
    const org = useOrganizationAdminStore()
    const items = history.filter(item => org.canVisitAdmin(item.path.slice(1).replace('/', '-')))
    if (org.canVisitAdmin('admin-asset-requests')) {
      const count = useAdminReviews().pending.length
      if (count) items.unshift(sample('requests', 'approval', 3, '待处理的审批', '有 ' + count + ' 条审批待处理。', '/admin/asset-requests'))
    }
    return items
  },
})
