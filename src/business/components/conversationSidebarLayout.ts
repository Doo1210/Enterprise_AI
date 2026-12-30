export type SidebarTab = 'guide' | 'files' | 'terminal' | 'browser' | 'tasks' | `file:${string}` | `artifact:${string}` | `session:${string}` | `extension:${string}`
export interface SidebarDebugExtension {
  tab: `extension:${string}`
  label: string
}

export interface SidebarPane {
  tabs: SidebarTab[]
  active: SidebarTab
}

export interface SidebarLayout extends SidebarPane {
  open: boolean
  expanded?: boolean
  width?: number
}

export const sidebarGuide: SidebarPane = { tabs: ['guide'], active: 'guide' }

function isSidebarTab(value: unknown): value is SidebarTab {
  return typeof value === 'string' && /^(guide|files|terminal|browser|tasks|file:.+|artifact:.+|session:.+|extension:.+)$/.test(value)
}

function readPane(value: unknown): SidebarPane | undefined {
  if (!value || typeof value !== 'object') return
  const { tabs, active } = value as Partial<SidebarPane>
  if (Array.isArray(tabs) && tabs.length && tabs.every(isSidebarTab) && active && tabs.includes(active)) {
    return { tabs: [...new Set(tabs)], active }
  }
}

export function readSidebarLayout(value: unknown): SidebarLayout | undefined {
  if (!value || typeof value !== 'object') return
  const { open, expanded, width, secondary, focused } = value as Partial<SidebarLayout> & { secondary?: unknown; focused?: unknown }
  const primary = readPane(value)
  if (!primary || typeof open !== 'boolean') return
  // Keep tabs from previously saved split layouts in the single tab bar.
  const legacy = readPane(secondary)
  return {
    tabs: legacy ? [...new Set([...primary.tabs, ...legacy.tabs])] : primary.tabs,
    active: legacy && focused === 'secondary' ? legacy.active : primary.active,
    open, expanded: expanded === true,
    width: typeof width === 'number' && Number.isFinite(width) ? Math.min(960, Math.max(300, width)) : undefined,
  }
}

export function resetSidebarFiles(pane: SidebarPane): SidebarPane {
  const tabs = pane.tabs.filter(tab => !tab.startsWith('file:'))
  return tabs.length ? { tabs, active: tabs.includes(pane.active) ? pane.active : tabs[0]! } : sidebarGuide
}

// A disabled extension must disappear from parked sessions as well as the current one.
export function filterSidebarExtensions(layout: SidebarLayout, allowed: Set<string>): SidebarLayout {
  const tabs = layout.tabs.filter(tab => !tab.startsWith('extension:') || allowed.has(tab.slice(10)))
  if (tabs.length === layout.tabs.length) return layout
  if (!tabs.length) return { ...layout, ...sidebarGuide }
  return { ...layout, tabs, active: tabs.includes(layout.active) ? layout.active : tabs[0]! }
}
