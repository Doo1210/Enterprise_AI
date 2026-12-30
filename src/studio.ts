import { sample } from './notifications'
import {
  Blocks, BookOpen, Cable, ChartNoAxesCombined, Cpu, FlaskConical, LayoutGrid, Logs,
  Plug, Puzzle, Rocket, Settings, SquareCode, UsersRound, Workflow, Wrench,
} from 'lucide-vue-next'
import { link } from './navigation'
import { mountPlatform } from './main'

mountPlatform({
  id: 'studio',
  groups: [
    { title: '', items: [link('smart', '智能开发', SquareCode)] },
    { title: '开发与部署', items: [
      link('applications', '应用开发', LayoutGrid),
      link('plugins', '扩展开发', Puzzle),
      link('evaluation', '评测中心', FlaskConical),
      link('release', '版本与发布', Rocket),
    ] },
    { title: '资源中心', items: [
      link('models', '模型', Cpu), link('skills', '技能', Blocks),
      link('tools', '工具', Wrench), link('knowledge', '知识', BookOpen),
      link('flows', '工作流', Workflow), link('mcp', 'MCP', Cable),
      link('connectors', '连接器', Plug),
    ] },
    { title: '空间管理', items: [
      link('space/settings', '空间设置', Settings),
      link('space/members', '成员与权限', UsersRound),
      link('space/usage', '用量统计', ChartNoAxesCombined),
      link('space/logs', '操作日志', Logs),
    ] },
  ],
  notices: [
    sample('result', 'evaluation', 8, '评测已完成', '图纸审查 Agent 的评测结果已生成。', '/evaluation'),
    sample('version', 'release', 43, '新版本已发布', '在版本与发布中查看发布记录。', '/release'),
    sample('flow', 'flow', 182, '工作流运行完成', '文档处理流程已执行完毕。', '/flows', true),
    sample('knowledge', 'resource', 1460, '知识库已更新', '知识库中的文档已完成索引。', '/knowledge', true),
    sample('space', 'system', 2900, '工作空间用量已汇总', '可查看近期的空间资源使用情况。', '/space/usage', true),
    sample('models', 'resource', 5800, '模型目录已更新', '查看开发空间可用的模型。', '/models', true),
  ],
})
