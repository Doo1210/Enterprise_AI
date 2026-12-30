import { onUnmounted, ref } from 'vue'
import { Bell, ChartNoAxesCombined, ClipboardCheck, Clock, FolderOpen, LayoutGrid, MessagesSquare, Rocket, ShieldCheck, UsersRound, Workflow, Wrench, Boxes } from 'lucide-vue-next'

export const categories = {
  workbench: ['工作台通知', LayoutGrid, 'blue'],
  conversation: ['智能体通知', MessagesSquare, 'green'],
  task: ['自动化任务', Clock, 'purple'],
  share: ['共享与协作', FolderOpen, 'amber'],
  evaluation: ['评测中心', ChartNoAxesCombined, 'purple'],
  release: ['应用发布', Rocket, 'blue'],
  flow: ['工作流运行', Workflow, 'green'],
  resource: ['资源变更', Boxes, 'amber'],
  approval: ['审批通知', ClipboardCheck, 'amber'],
  permission: ['权限变更', UsersRound, 'blue'],
  security: ['安全告警', ShieldCheck, 'red'],
  maintenance: ['系统运维', Wrench, 'green'],
  system: ['系统通知', Bell, 'blue'],
} as const

export interface Notice {
  id: string
  kind: keyof typeof categories
  title: string
  desc: string
  path: string
  time: number
  read: boolean
}

// Anchor sample events once per tab so their timestamps survive platform changes.
function sampleTime() {
  const key = 'enterpriseai.notices.start'
  const now = Date.now()
  try {
    const saved = Number(sessionStorage.getItem(key))
    if (saved > 0 && saved <= now) return saved
    sessionStorage.setItem(key, String(now))
  } catch { /* fall back to this page's start time */ }
  return now
}
const start = sampleTime()
export function sample(id: string, kind: Notice['kind'], minutes: number, title: string, desc: string, path: string, read = false): Notice {
  return { id, kind, title, desc, path, read, time: start - minutes * 60000 }
}

const pad = (n: number) => String(n).padStart(2, '0')
export function dateKey(time: number) {
  const d = new Date(time)
  return [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-')
}
export function clock(time: number, seconds = false) {
  const d = new Date(time)
  return pad(d.getHours()) + ':' + pad(d.getMinutes()) + (seconds ? ':' + pad(d.getSeconds()) : '')
}
export function dayLabel(time: number, now: number) {
  if (dateKey(time) === dateKey(now)) return '今天'
  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)
  if (dateKey(time) === dateKey(yesterday.getTime())) return '昨天'
  return dateKey(time).slice(new Date(time).getFullYear() === new Date(now).getFullYear() ? 5 : 0)
}
export function relativeTime(time: number, now: number) {
  const minutes = Math.floor((now - time) / 60000)
  if (minutes < 1) return '刚刚'
  if (minutes < 60) return minutes + ' 分钟前'
  const day = dayLabel(time, now)
  return (day === '今天' ? '' : day + ' ') + clock(time)
}
export function useNoticeClock() {
  const now = ref(Date.now())
  const timer = window.setInterval(() => { now.value = Date.now() }, 30000)
  onUnmounted(() => window.clearInterval(timer))
  return now
}
