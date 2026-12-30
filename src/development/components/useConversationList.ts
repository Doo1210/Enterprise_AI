import { ref, onMounted, onBeforeUnmount } from 'vue'
import type { threadStatus } from '@/development/stores/development'
export type HistoryRow = { status: ReturnType<typeof threadStatus> }

export function useHistoryClock() {
  const now = ref(Date.now())
  let clock: ReturnType<typeof setInterval>
  onMounted(() => { clock = setInterval(() => { now.value = Date.now() }, 30_000) })
  onBeforeUnmount(() => clearInterval(clock))
  return now
}

export function timeLabel(time: number, now: number, compact = false) {
  const seconds = Math.max(0, Math.floor((now - time) / 1000))
  if (seconds < 60) return '刚刚'
  if (seconds < 3600) return Math.floor(seconds / 60) + (compact ? '分' : '分钟')
  if (seconds < 86400) return Math.floor(seconds / 3600) + (compact ? '时' : '小时')
  if (seconds < 86400 * 30) return Math.floor(seconds / 86400) + '天'
  const date = new Date(time)
  return compact ? (date.getMonth() + 1) + '/' + date.getDate() : date.toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })
}
