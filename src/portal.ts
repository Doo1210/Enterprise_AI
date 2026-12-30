import { sample } from './notifications'
import { Sparkles } from 'lucide-vue-next'
import { portalMenus } from './portal/startup'
import { boardLinks } from './portal/catalog'
import { link } from './navigation'
import { mountPlatform } from './main'

const assistant = link('work/chat', '智能助理', Sparkles)

mountPlatform({
  id: 'portal',
  homeId: assistant.id,
  groups: [
    { title: '', items: portalMenus },
    { title: '智能体', items: [assistant] },
    { title: '工作台', items: boardLinks },
  ],
  notices: [
    sample('design', 'workbench', 5, '工程设计工作台已开放', '进入工作台，查看图纸和评审任务。', '/workbench/design'),
    sample('drawing', 'conversation', 28, '新的图纸评审会话', '查看 ET-052 图纸的评审记录。', '/work/chat/drawing', true),
    sample('weekly', 'task', 115, '项目周报已生成', '自动化任务完成，查看本次执行结果。', '/work/automations'),
    sample('folder', 'share', 1445, '共享空间有新文件', '项目组更新了交付材料，点击查看。', '/files?scope=shared', true),
    sample('catalog', 'system', 1920, '应用目录已更新', '在应用探索中查看智能体和工作台。', '/apps', true),
    sample('docs', 'conversation', 4260, '文档助手已开放', '可使用文档助手整理长文和提取重点。', '/work/chat?assistant=portal-docs'),
  ],
})
