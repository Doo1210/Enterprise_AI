import type { RouteLocationNormalizedLoaded } from 'vue-router'
import type { Platform } from '../navigation'

export type Destination=[string,string]
export const sections:Record<string,Destination[]>={
  people:[['组织与用户','/admin/members'],['部门管理','/admin/departments'],['用户分组','/admin/groups'],['角色与权限','/admin/roles']],
  resources:[['模型','/admin/models'],['技能','/admin/skills'],['工具','/admin/tools'],['连接器','/admin/connectors'],['MCP 服务','/admin/mcp'],['知识库','/admin/knowledge'],['业务资产','/admin/business-assets']],
  apps:[['智能体','/admin/assistants'],['工作台与扩展','/admin/extensions'],['AI 员工','/admin/employees']],
  settings:[['外观设置','/admin/appearance'],['系统连接','/admin/connections']],
  plugins:[['插件管理','/admin/plugins'],['业务资产','/admin/business-assets']],
  monitor:[['智能体运行','/admin/assistant-runs'],['工作台运行','/admin/workbench-runs'],['场景任务','/admin/runs']],
  catalog:[['模型','/work/resources?type=模型'],['技能','/work/resources?type=技能'],['工具','/work/resources?type=工具'],['MCP 服务','/work/resources?type=MCP'],['知识库','/work/resources?type=知识'],['可调用服务','/work/resources?type=可调用服务'],['连接器','/work/resources/connectors'],['工作台与扩展','/work/resources/extensions']],
  assistants:[['智能体目录','/work/assistants'],['AI 员工','/employees']],
  employees:[['员工目录','/employees'],['任务总览','/employees/overview'],['任务列表','/employees/tasks'],['员工管理','/employees/manage']],
  automation:[['自动化任务','/work/automations']],
  conversation:[['新建会话','/work/chat'],['智能体目录','/work/assistants'],['自动化任务','/work/automations']],
  build:[['场景编排与联调','/work/development-2'],['代码与版本','/work/development']],
}
export function sectionFor(route:RouteLocationNormalizedLoaded,platform:Platform){
  const name=String(route.name)
  if(name==='workspace')return 'workspace'
  if(route.path.startsWith('/work/chat'))return 'conversation'
  if(name==='workbench' || route.path.startsWith('/workbench/'))return 'workbenches'
  if(route.meta.requiresDevelopment)return 'build'
  if(name.startsWith('personal-automation'))return 'automation'
  if(name.startsWith('personal-assistant'))return 'assistants'
  if(name.startsWith('asset-')||name==='resource-management')return 'catalog'
  if(route.path.startsWith('/employees'))return 'employees'
  if(name.startsWith('admin-member')||name==='admin-groups'||name==='admin-roles')return 'people'
  if(name.startsWith('admin-assistant-configuration')||name==='admin-assistants'||name==='admin-employees'||name==='admin-extensions'||name==='admin-workbenches')return 'apps'
  if(name==='admin-departments')return 'people'
  if(name==='admin-appearance'||name==='admin-connections')return 'settings'
  if(name==='admin-plugins')return 'plugins'
  if(name.endsWith('-runs'))return 'monitor'
  if(/^admin-(model|skill|tool|connector|mcp|knowledge|business|agent-directory|resources)/.test(name))return 'resources'
  return platform
}
