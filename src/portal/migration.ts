import { watchEffect } from 'vue'
import { Bot, CalendarCheck, FileText, ShieldCheck, ClipboardCheck, DraftingCompass, Calculator, ClipboardList, CodeXml, FileSearch, ListChecks, Package, PanelsTopLeft, PenTool, Ship, type LucideIcon } from 'lucide-vue-next'
import { usePlatformStore } from '@/business/stores/platform'
import { useSharedWorkspacesStore } from '@/business/stores/sharedWorkspaces'
import { workspaceFolderPath, type DirectoryFile, type DirectoryFolder } from '@/business/workspaceDirectory'
import { agents, workAgent } from './catalog'
import type { usePortal } from './store'

function agentAppearance(name:string) {
  if(/设计|图纸|工艺/.test(name))return {icon:DraftingCompass,color:'#7158be'}
  if(/报告|资料|文档/.test(name))return {icon:FileText,color:'#247bc7'}
  if(/审核|审查|复核|质检/.test(name))return {icon:ShieldCheck,color:'#b65686'}
  if(/交付|项目/.test(name))return {icon:ClipboardCheck,color:'#0a8779'}
  if(/会|计划/.test(name))return {icon:CalendarCheck,color:'#c47126'}
  return {icon:Bot,color:'#526bc5'}
}

const workbenchIcons: Record<string, LucideIcon> = {
  'clipboard-list': ClipboardList, 'code-xml': CodeXml, 'pen-tool': PenTool, calculator: Calculator,
  'file-search': FileSearch, 'list-checks': ListChecks, 'panels-top-left': PanelsTopLeft, package: Package, ship: Ship,
}

// Keep workbench chats and the full file directory on the same in-memory data.
const connected=new WeakSet<object>()
export function connectDirectories(portal:ReturnType<typeof usePortal>) {
  if(connected.has(portal))return
  connected.add(portal)
  const source=usePlatformStore()
  const shared=useSharedWorkspacesStore()
  const seeded = new Set(agents.map(a => workAgent(a.id)))
  watchEffect(()=>{
    const defaultId = source.resolveAssistantId('default')
    portal.businessAgents = source.visibleAssistants
      .filter(a => a.id !== defaultId && !seeded.has(a.id) && !source.conversationAssistantIssue(a.id))
      .map(a => ({
        id:'directory:'+a.id, name:a.name, desc:a.description, ...agentAppearance(a.name),
        origin:a.scope==='organization'?'企业发布':a.userId===source.currentUser.id?'个人智能体':'成员共享',
        builtins:a.resourceIds.map(id=>'directory:'+id),
      }))
  })
  watchEffect(()=>{
    portal.businessBoards=source.openableWorkbenches.map(w=>({
      id:w.id, name:w.name, desc:w.description,
      assistant:portal.businessAgents.find(a=>a.id==='directory:'+w.pairedAssistantId)?.name, color:w.color||'#3660ca', icon:workbenchIcons[w.icon] ?? PanelsTopLeft,
    }))
  })
  watchEffect(()=>{
    portal.files=[
      ...listFiles(source.myFolders, source.myFiles),
      ...shared.workspaces.flatMap(space=>listFiles(space.folders, space.files, space)),
    ]
  })
}
function listFiles(folders: DirectoryFolder[], files: DirectoryFile[], space?: {id:string; name:string}) {
  const byId = new Map(folders.map(folder => [folder.id, folder]))
  return files.map(file => ({
    id: file.id, spaceId: space?.id, area: space ? '共享空间' : '我的云盘',
    name: [space?.name, ...workspaceFolderPath(byId, file.folderId), file.name].filter(Boolean).join(' / '),
    desc: summary(file.content),
  }))
}
function summary(content:string) {
  return content&&!content.startsWith('data:')?content.slice(0,180):'可在文件管理中查看详情。'
}
