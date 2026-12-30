import { MessageSquare, type LucideIcon } from 'lucide-vue-next'
import type { InjectionKey } from 'vue'

export const studioAppTypes = ['agents', 'apps'] as const
export const platforms = [
  { id: 'portal', title: '应用平台' },
  { id: 'studio', title: '开发平台' },
  { id: 'admin', title: '管理后台' },
] as const
export type Platform = typeof platforms[number]['id']
export const platformUrl = (platform: Platform) => `${import.meta.env.BASE_URL}${platform}/`
export const platformIcon = (platform: Platform) => `${import.meta.env.BASE_URL}platform-icons/${platform}.svg`
export interface AdminPage { id: string; title: string }
export interface Item {
  pages?: AdminPage[]
  id: string
  title: string
  icon: LucideIcon
  color?: string
  badge?: string
}
export interface Group {
  title: string
  items: Item[]
}
export const link = (id: string, title: string, icon: LucideIcon, color?: string): Item => ({ id, title, icon, color })
export const recent = (id: string, title: string) => link('work/chat/' + id, title, MessageSquare)

export interface Entry {
  id: Platform
  homeId?: string
  identity?: { style: Record<string, string> }
  groups: Group[]
  notices: import('./notifications').Notice[]
}
export const entryKey: InjectionKey<Entry> = Symbol('platform')
