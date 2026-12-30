import { Blocks, Cable, FolderCode, MessagesSquare, PanelsTopLeft, Wrench } from 'lucide-vue-next'
import { isWorkspaceTextFileName, validWorkspaceEntryName } from './workspaceTextFiles'

export const pluginTypes = {
  draft: { name: '未配置', icon: FolderCode, hint: '输入一段内容，查看运行结果', label: '运行', example: '我的插件' },
  workbench: { name: '工作台', icon: PanelsTopLeft, hint: '提供独立的业务操作界面', label: '开始处理', example: '工艺编制' },
  session: { name: '会话扩展', icon: MessagesSquare, hint: '在会话中增加功能或侧栏', label: '添加批注', example: '图纸批注' },
  resource: { name: '资源扩展', icon: Blocks, hint: '扩展资源目录与助理配置', label: '检索', example: '工艺知识' },
  connector: { name: '连接器', icon: Cable, hint: '连接企业系统和外部服务', label: '测试连接', example: 'ERP 查询' },
  tool: { name: '工具', icon: Wrench, hint: '供助理调用的独立能力', label: '测试工具', example: '单位换算' },
} as const
export type PluginType = Exclude<keyof typeof pluginTypes, 'draft'>
export const typeKeys = ['tool', 'connector', 'workbench', 'resource', 'session'] as const satisfies readonly PluginType[]
export interface ProjectInfo {
  name: string
  bundle: string
  type: PluginType | 'draft'
  tags?: string[]
  description: string
  bom: boolean
}
export const samples: ProjectInfo[] = [
  { name: 'BOM 对比', bundle: 'bom-compare', type: 'workbench', description: '比较两版物料清单并汇总差异。', bom: true },
  { name: 'CAD 图纸批注', bundle: 'cad-annotation', type: 'session', description: '在会话中标记图纸并添加批注。', bom: false },
  { name: '工艺知识引擎', bundle: 'process-knowledge', type: 'resource', description: '检索工艺规范与作业指导书。', bom: false },
  { name: 'ERP 数据查询', bundle: 'erp-connector', type: 'connector', description: '验证连接并查询物料信息。', bom: false },
  { name: '工程单位换算', bundle: 'unit-converter', type: 'tool', description: '将长度从毫米换算为米。', bom: false },
]
export const projectLink = (id: string) => ({ path: '/smart', query: { app: id } })
export const bundlePattern = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/
export function validateInfo(info: ProjectInfo) {
  if (!info.name.trim() || info.name.length > 24) throw Error('应用名称需为 1 至 24 个字符。')
  if (!bundlePattern.test(info.bundle) || !validWorkspaceEntryName(info.bundle) || info.bundle.length > 64)
    throw Error('manifest.json 中的 id 格式无效，请检查源码。')
  if (info.type !== 'draft' && !typeKeys.includes(info.type)) throw Error('不支持此插件类型。')
}
export type ProjectFiles = Record<string, string>
export interface SourceLocation {
  folders?: string[]
  binaries?: Record<string, Uint8Array>
  source?: ProjectFiles
  repository?: { url: string; branch: string }
}
export function inspectFiles(source: ProjectFiles): ProjectInfo {
  if (!source['manifest.json']) throw Error('应用根目录缺少 manifest.json。')
  let manifest
  try { manifest = JSON.parse(source['manifest.json']) } catch { throw Error('manifest.json 不是有效的 JSON。') }
  if (typeof manifest?.name !== 'string' || typeof manifest.id !== 'string')
    throw Error('manifest.json 缺少有效的 name 或 id。')
  if (manifest.type !== undefined && !typeKeys.includes(manifest.type))
    throw Error('manifest.json 中的 type 不是支持的插件类型。')
  if (manifest.tags !== undefined && (!Array.isArray(manifest.tags) || !manifest.tags.every((tag: unknown) => typeof tag === 'string')))
    throw Error('manifest.json 中的 tags 应为字符串数组。')
  if (!Object.hasOwn(source, manifest.entry || 'src/index.ts')) throw Error('找不到清单中声明的入口文件。')
  const info = { name: manifest.name.trim(), bundle: manifest.id, type: manifest.type ?? 'draft', tags: manifest.tags,
    description: String(manifest.description || ''), bom: manifest.type === 'workbench' && !!source['src/compare.ts'] }
  validateInfo(info)
  return info
}

export function suggestedProjectName(base: string, projects: { name: string }[]) {
  let name = base.slice(0, 24)
  for (let i = 1; projects.some(p => p.name === name); i++) {
    const suffix = i === 1 ? ' 副本' : ' 副本 ' + i
    name = base.slice(0, 24 - suffix.length).trimEnd() + suffix
  }
  return name
}

export function validProjectPath(path: string) {
  return path.split('/').every(part => validWorkspaceEntryName(part) && part === part.trim()
    && !Object.hasOwn(Object.prototype, part) && part !== 'prototype')
}

export function includeInPackage(path: string) {
  return path.split('/').every(part => !['node_modules', '.git', '.cache', '.DS_Store', '__MACOSX', 'dist'].includes(part)
    && (!/^\.env($|\.)/i.test(part) || part === '.env.example'))
}

export function decodeProjectFile(name: string, bytes: Uint8Array) {
  if (!isWorkspaceTextFileName(name) && (bytes.includes(0) || /\.(png|jpe?g|gif|webp|ico|pdf|zip|woff2?|xlsx?|docx?|pptx?)$/i.test(name)))
    return { text: '', binary: bytes }
  try { return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes) } }
  catch {
    if (isWorkspaceTextFileName(name)) throw Error(name + ' 需要使用 UTF-8 编码。')
    return { text: '', binary: bytes }
  }
}

export function downloadProjectFile(file: File) {
  const link = document.createElement('a')
  link.download = file.name
  link.href = URL.createObjectURL(file)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
