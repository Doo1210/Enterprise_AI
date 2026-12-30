<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { ArrowLeftRight, ArrowRight, BookOpen, Clapperboard, ExternalLink, LogOut, Settings } from 'lucide-vue-next'
import StartupMenu from './StartupMenu.vue'
import { platformIcon, platformUrl } from '@/navigation'
import { usePortalDemo } from '@/portal/demo'
import { useShell } from '@/store'

const props = defineProps<{ compact: boolean }>()
const emit = defineEmits<{
  open: []; settings: []; switch: []; logout: []
}>()
const shell = useShell()
const demo=shell.platform==='portal'?usePortalDemo():undefined
const destinations = computed(() => shell.available.filter(p => p.id !== shell.platform))
const trigger = ref<HTMLButtonElement>()
const menu = ref<HTMLElement>()

// A native popover sits outside the sidebar scroll area. Align it with the avatar.
function position() {
  if (!trigger.value || !menu.value) return
  const box = trigger.value.getBoundingClientRect()
  const edge = props.compact ? box.bottom : box.top - 8
  const left = props.compact ? box.right + 12 : box.left
  Object.assign(menu.value.style, {
    left: left + 'px', bottom: innerHeight - edge + 'px', maxHeight: Math.max(0, edge - 8) + 'px',
  })
}
function beforeToggle(event: Event) {
  if ((event as ToggleEvent).newState === 'open') {
    emit('open')
    position()
    window.addEventListener('resize', position)
  } else {
    window.removeEventListener('resize', position)
  }
}
onBeforeUnmount(() => window.removeEventListener('resize', position))
function close() {
  if (!menu.value?.matches(':popover-open')) return false
  menu.value.hidePopover()
  return true
}
defineExpose({ close })

function move(event: KeyboardEvent) {
  if (!menu.value?.matches(':popover-open') || !['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return
  event.preventDefault()
  const items = Array.from(menu.value.querySelectorAll<HTMLElement>(':scope > button, a[href]'))
  const current = items.indexOf(document.activeElement as HTMLElement)
  const next = event.key === 'Home' ? 0 : event.key === 'End' || (current < 0 && event.key === 'ArrowUp') ? items.length - 1
    : current + (event.key === 'ArrowDown' ? 1 : -1)
  items[(next + items.length) % items.length]?.focus()
}
</script>

<template>
  <button ref="trigger" type="button" class="account-button profile" popovertarget="account-menu" aria-label="用户菜单" @keydown="move"
    :aria-description="shell.user.name" :title="shell.user.name">
    <span class="account-avatar">{{ shell.user.initials }}</span>
    <span v-if="!compact" class="account-name">{{ shell.user.name }}</span>
  </button>
  <div id="account-menu" ref="menu" class="account-menu" popover="auto" aria-label="用户菜单"
    @beforetoggle="beforeToggle" @keydown="move">
    <div class="account-summary">
      <span class="account-avatar" aria-hidden="true">{{ shell.user.initials }}</span>
      <div class="account-details">
        <strong :title="shell.user.name">{{ shell.user.name }}</strong>
        <span :title="shell.user.loginName">{{ shell.user.loginName }}</span>
      </div>
    </div>
    <hr />
    <template v-if="destinations.length">
      <nav class="platform-links" aria-label="切换平台">
        <a v-for="p in destinations" :key="p.id" :href="platformUrl(p.id)" @click="close">
          <img :src="platformIcon(p.id)" alt="" width="17" height="17">
          <span>前往{{ p.title }}</span>
          <ArrowRight :size="15" aria-hidden="true" />
        </a>
      </nav>
      <hr />
    </template>
    <StartupMenu />
    <button v-if="demo?.hidden" type="button" @click="close();demo.hidden=false">
      <Clapperboard :size="17" aria-hidden="true"/>显示演示按钮
    </button>
    <button type="button" aria-haspopup="dialog" @click="close(); emit('settings')">
      <Settings :size="17" aria-hidden="true" />设置
    </button>
    <RouterLink to="/help" target="_blank" rel="noopener noreferrer" aria-description="在新标签页打开" @click="close">
      <BookOpen :size="17" aria-hidden="true" />帮助文档
      <ExternalLink :size="15" aria-hidden="true" />
    </RouterLink>
    <hr />
    <button type="button" class="logout" aria-haspopup="dialog" @click="close(); emit('logout')">
      <LogOut :size="17" aria-hidden="true" />退出登录
    </button>
    <hr />
    <button type="button" aria-label="切换账号" aria-describedby="switch-account-note" aria-haspopup="dialog"
      @click="close(); emit('switch')">
      <ArrowLeftRight :size="17" aria-hidden="true" />切换账号
      <span id="switch-account-note" class="demo-tag">无该功能，仅原型演示</span>
    </button>
  </div>
</template>

<style scoped>
.account-button {
  display: flex; flex: 1; min-width: 0; align-items: center; gap: 10px; padding: 4px 5px; border: 0; border-radius: 9px;
  color: var(--rail-ink); background: transparent; font-weight: 500;
}
.account-avatar { display: grid; flex: none; place-items: center; width: 32px; height: 32px; border-radius: 50%; background: var(--rail-avatar); color: var(--rail-accent); font-weight: 650; }
.account-name { max-width: 8em; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.account-button:hover, .account-button:has(+ :popover-open) { background: var(--rail-hover); }
.account-button:has(+ :popover-open) .account-avatar { background: white; }
.compact .account-button { flex: none; width: 100%; }
.account-menu {
  --text: var(--rail-ink); --muted: var(--rail-muted); --surface-hover: #f3f4f6; --line: var(--rail-line);
  position: fixed; inset: auto; width: min(268px, 100vw - 20px); max-height: calc(100dvh - 16px);
  margin: 0; padding: 7px; overflow: auto; overscroll-behavior: contain; font-size: 14px;
  color: var(--text); background: white; border: 1px solid var(--line); border-radius: 14px;
  box-shadow: 0 12px 32px #1f2d4817, 0 2px 7px #1f2d480d;
}
.account-summary { display: flex; align-items: center; gap: 11px; padding: 10px 11px 7px; }
.account-summary .account-avatar { width: 38px; height: 38px; font-size: 16px; background: #e9ebee; }
.account-summary > .account-details { display: grid; min-width: 0; gap: 2px; color: var(--muted); font-size: 13px; }
.account-summary > .account-details > * { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.account-summary strong { color: var(--text); font-size: 15px; font-weight: 600; }
.account-menu > :deep(button), .account-menu a {
  display: flex; align-items: center; gap: 11px; width: 100%; min-height: 40px;
  padding: 0 12px; background: transparent; color: var(--text); border: 0; border-radius: 8px;
}
.account-menu a svg:last-child { margin-left: auto; }
.account-menu :is(button, a) svg { color: var(--muted); stroke-width: 1.8; }
.account-menu :is(button, a):is(:hover, :focus-visible) { color: var(--text); background: var(--surface-hover); outline-offset: -1px; }
.account-menu .logout:is(:hover, :focus-visible) { color: #bd3434; background: #fff2f2; }
.account-menu :is(button, a):is(:hover, :focus-visible) svg { color: inherit; }
.account-menu hr { margin: 6px 10px; border: 0; border-top: 1px solid var(--line); }
.demo-tag { margin-left: auto; padding: 2px 6px; border-radius: 5px; color: var(--muted); background: #f3f5f9; font-size: 11px; }
@media (pointer: coarse) {
  .account-menu > :deep(button), .account-menu a { min-height: 44px; }
}
</style>
