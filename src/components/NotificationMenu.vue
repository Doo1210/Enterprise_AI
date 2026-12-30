<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowRight, Bell, BellOff, CheckCheck, ChevronRight } from 'lucide-vue-next'
import { clock, dateKey, relativeTime, useNoticeClock, type Notice } from '@/notifications'
import NoticeIcon from './NoticeIcon.vue'
import { useShell } from '@/store'

const now = useNoticeClock()
const route = useRoute()
const emit = defineEmits<{ open: [] }>()
const shell = useShell()
const router = useRouter()
const trigger = ref<HTMLButtonElement>()
const panel = ref<HTMLElement>()
const expanded = ref(false)


function position() {
  const rail = trigger.value?.closest('#sidebar')?.getBoundingClientRect()
  if (!rail || !trigger.value || !panel.value) return
  const beside = rail.right + 12 + 352 + 10 <= innerWidth
  const edge = beside ? rail.bottom - 12 : trigger.value.getBoundingClientRect().top - 8
  Object.assign(panel.value.style, {
    left: (beside ? rail.right + 12 : 10) + 'px',
    bottom: innerHeight - edge + 'px',
    maxHeight: Math.min(590, Math.max(0, edge - 10)) + 'px',
  })
}
function toggle(event: Event) {
  expanded.value = (event as ToggleEvent).newState === 'open'
  if (expanded.value) {
    now.value = Date.now()
    panel.value?.querySelector('.notice-list')?.scrollTo(0, 0)
    emit('open')
    position()
    window.addEventListener('resize', position)
  } else window.removeEventListener('resize', position)
}
onBeforeUnmount(() => window.removeEventListener('resize', position))
function close() {
  if (!panel.value?.matches(':popover-open')) return false
  panel.value.hidePopover()
  return true
}
defineExpose({ close })
function visit(item?: Notice) {
  if (item) shell.markRead(item.id)
  close()
  shell.mobileOpen = false
  router.push(item?.path ?? '/notifications')
}
</script>

<template>
  <button class="rail-icon bell" :class="{selected: route.name === 'notifications'}" ref="trigger" aria-label="通知" :aria-expanded="expanded"
    :aria-description="shell.unreadCount + ' 条未读'" popovertarget="notification-menu" title="通知">
    <Bell :size="17"/><i v-if="shell.unreadCount"/>
  </button>
  <section ref="panel" id="notification-menu" popover="auto" aria-label="通知" @beforetoggle="toggle">
    <header>
      <strong>通知</strong>
      <span class="count" aria-live="polite">{{ shell.unreadCount ? shell.unreadCount + ' 条未读' : '' }}</span>
      <button v-if="shell.notices.length" :disabled="!shell.unreadCount" @click="shell.markRead()">
        <CheckCheck :size="15"/>全部已读
      </button>
    </header>
    <div v-if="shell.notices.length" class="notice-list">
      <button v-for="item in shell.notices.slice(0, 5)" :key="item.id" class="notice" :class="{ fresh: !item.read }"
        :aria-description="item.read ? '已读' : '未读'" @click="visit(item)">
        <NoticeIcon :kind="item.kind"/>
        <span class="copy"><b>{{ item.title }}</b><small>{{ item.desc }}</small>
          <time :datetime="new Date(item.time).toISOString()" :title="dateKey(item.time)+' '+clock(item.time,true)">{{ relativeTime(item.time,now) }}</time>
        </span>
        <span class="status"><i v-if="!item.read"/><ChevronRight :size="15"/></span>
      </button>
    </div>
    <div v-else class="empty"><BellOff :size="24"/>暂无通知</div>
    <button class="view-all" @click="visit()">查看全部通知<ArrowRight :size="15"/></button>
  </section>
</template>

<style scoped>
.bell { position:relative }
.bell[aria-expanded=true] { color:var(--rail-accent); background:var(--rail-selected) }
.bell i { position:absolute; width:8px; height:8px; top:4px; right:5px; background:#ef5056; border-radius:50%; border:1.5px solid var(--rail-bg) }
#notification-menu {
  position:fixed; inset:auto; margin:0; padding:0; width:min(352px, 100vw - 20px);
  border:1px solid var(--rail-line); border-radius:14px; background:white; color:var(--rail-ink);
  box-shadow:0 12px 32px #1f2d4817,0 2px 7px #1f2d480d;
}
#notification-menu:popover-open { display:flex; flex-direction:column }
header, header button { display:flex; align-items:center }
header { padding:0 12px 0 18px; min-height:52px; gap:9px; border-bottom:1px solid var(--rail-line) }
strong { font-size:16px; font-weight:600 }
.count { font-size:12px; line-height:20px; color:var(--rail-accent); background:var(--rail-selected); border-radius:6px; padding:0 7px }
.count:empty { display:none }
header button { margin-left:auto; padding:6px; gap:4px; color:var(--rail-accent); font-size:12px; border-radius:6px }
header button:disabled { color:var(--rail-muted); cursor:default }
header button:enabled:hover { background:var(--rail-selected) }
.notice-list { padding:6px; overflow:auto; overscroll-behavior:contain }
.notice {
  display:grid; width:100%; grid-template-columns:34px minmax(0,1fr) 16px; gap:10px; padding:11px;
  text-align:left; border-radius:9px; color:var(--rail-text);
}
.notice:is(:hover,:focus-visible) { background:var(--rail-hover) }
.status { display:grid; place-items:center }
time { color:var(--rail-muted); font-size:12px; line-height:16px }
.view-all { display:flex; align-items:center; justify-content:center; flex:none; gap:6px; height:44px; font-size:13px; color:var(--rail-accent); border-top:1px solid var(--rail-line) }
.view-all:hover { background:var(--rail-selected) }
.copy { display:grid; gap:4px; overflow-wrap:anywhere }
.copy b { font-size:14px; font-weight:500; line-height:20px }
.fresh b { font-weight:600; color:var(--rail-ink) }
.copy small { text-wrap:balance; font-size:13px; line-height:20px; color:var(--rail-muted) }
.status { height:20px; color:var(--rail-muted) }
.status i { width:7px; height:7px; border-radius:50%; background:var(--rail-accent) }
.status svg, .notice:is(:hover,:focus-visible) .status i { display:none }
.notice:is(:hover,:focus-visible) .status svg { display:block }
.empty { overflow:auto; display:grid; justify-items:center; gap:10px; padding:36px 0; color:var(--rail-muted); font-size:13px }
</style>
