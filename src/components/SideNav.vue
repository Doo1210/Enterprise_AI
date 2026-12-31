<script setup lang="ts">
import NotificationMenu from './NotificationMenu.vue'
import AccountMenu from './AccountMenu.vue'
import PlatformLogo from './PlatformLogo.vue'
import { computed, defineAsyncComponent, nextTick, onUnmounted, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { ChevronsLeft, ChevronsRight } from 'lucide-vue-next'
import type { Platform } from '@/navigation'
import SpaceSwitcher from '@/development/spaces/SpaceSwitcher.vue'
import { useAdminSection } from '@/business/adminSection'
import { useShell } from '@/store'
import { usePortal } from '@/portal/store'
import { workAgent } from '@/portal/catalog'
import { boardKey } from '@/portal/workbenchVersions'
import SidebarGroup from '@/portal/SidebarGroup.vue'

const DebugNav=defineAsyncComponent(()=>import('@/development/debug/DebugNav.vue'))
const props = defineProps<{ platform: Platform, mobile: boolean }>()
const emit = defineEmits<{ settings: [], switchAccount: [], logout: [] }>()
const shell = useShell()
const router = useRouter()
const portal = props.platform === 'portal' ? usePortal() : undefined
if (portal) void import('@/portal/migration').then(m => m.connectDirectories(portal))
// 在分组外处理，工作台全部移除、分组未挂载时也能恢复入口。
if (portal) onUnmounted(router.afterEach((to, from, failure) => {
  if (failure || from.path !== '/apps') return
  if (to.path === '/work/chat' && to.query.assistant) {
    const agent = portal.agentNav.catalog.find(item => workAgent(item.id) === to.query.assistant)
    if (agent) portal.agentNav.reveal(agent.id)
  } else if (to.path.startsWith('/workbench/') || to.name === 'workbench') {
    portal.boardNav.reveal(boardKey(to.path.slice(1)))
  }
}))
const groups = computed(() => shell.groups.filter(group => group.title !== '最近会话' && (!portal || !group.title)))
const portalGroups = computed(() => portal
  ? [portal.agentNav, portal.boardNav].filter(list => list.entries.length > 0)
  : [])
const compact = computed(() => shell.compact && !props.mobile)
const toggleLabel = computed(() => props.mobile ? '关闭侧栏' : compact.value ? '展开侧栏' : '收起侧栏')
const route = router.currentRoute
const scroller = ref<HTMLElement>()
const section = useAdminSection()
const adminLink = computed(() => section.value?.item)
watch([adminLink, () => route.value.name, () => shell.mobileOpen], async ([item]) => {
  if (item) {
    shell.folded.delete(item.group)
    await nextTick()
    scroller.value?.querySelector('.selected')?.scrollIntoView({ block: 'nearest' })
  }
}, { flush: 'post', immediate: true })
const news = ref<InstanceType<typeof NotificationMenu>>()
const accountMenu = ref<InstanceType<typeof AccountMenu>>()
const spaceSwitcher = ref<InstanceType<typeof SpaceSwitcher>>()

function closePopovers() {
  const menuClosed = accountMenu.value?.close()
  const spaceClosed = spaceSwitcher.value?.close()
  return news.value?.close() || spaceClosed || menuClosed
}
watch([compact, () => shell.mobileOpen, () => props.mobile, () => route.value.fullPath], closePopovers)
defineExpose({ closePopovers })

function toggleNav() {
  if (props.mobile) shell.mobileOpen = false
  else shell.compact = !shell.compact
}
</script>

<template>
  <aside id="sidebar" :class="platform" :style="shell.identity?.style" :aria-label="shell.title">
    <div class="rail-head">
      <RouterLink class="brand" :to="shell.home" :aria-label="shell.title + '首页'"
        :title="shell.title + '首页'" @click="shell.mobileOpen = false">
        <PlatformLogo :platform="platform" :logo="compact ? shell.logos.squareLogo : shell.logos.logo" :compact="compact" />
      </RouterLink>
    </div>

    <div v-if="platform === 'studio' && shell.allowed" class="rail-space">
      <SpaceSwitcher ref="spaceSwitcher" :compact="compact"/>
    </div>

    <div ref="scroller" class="nav-scroll">
      <nav aria-label="侧栏导航">
        <template v-for="group in groups" :key="group.title">
        <section class="nav-group">
          <div v-if="group.title && !compact" class="group-heading">
            <button class="nav-label" :aria-expanded="!shell.folded.has(group.title)" @click="shell.toggleGroup(group.title)">
              {{ group.title }}
            </button>
          </div>
          <div v-show="compact || !shell.folded.has(group.title)" class="items">
            <RouterLink v-for="item in group.items" :key="item.id" :to="'/' + item.id"
              class="side-link" exact-active-class="selected" :title="item.badge ? item.title+'（'+item.badge+'）' : item.title"
              :aria-label="item.title" :aria-description="item.badge"
              :class="{ selected: adminLink?.id === item.id || $route.path.startsWith('/' + item.id + '/'),
                'divider-before': platform === 'portal' && item.id === 'files' }"
              v-bind="adminLink?.id === item.id ? { 'aria-current': 'page' } : {}"
              @click="shell.mobileOpen = false">
              <component :is="item.icon" :size="18" />
              <span v-if="!compact">{{ item.title }}</span>
              <small v-if="item.badge && !compact" class="nav-badge">{{ item.badge }}</small>
            </RouterLink>
          </div>
        </section>
        <DebugNav v-if="platform==='studio'&&!group.title&&shell.allowed" :compact="compact"/>
        </template>
        <section v-for="list in portalGroups" :key="list.title" class="nav-group portal-section">
          <SidebarGroup :list="list" :compact="compact" :mobile="mobile"/>
        </section>
      </nav>
    </div>

    <div class="sidebar-footer">
      <div class="rail-account">
        <AccountMenu ref="accountMenu" :compact="compact"
          @open="news?.close()" @settings="emit('settings')"
          @switch="emit('switchAccount')" @logout="emit('logout')" />
        <NotificationMenu ref="news" @open="accountMenu?.close()" />
        <button class="rail-icon rail-toggle" :aria-label="toggleLabel" :title="toggleLabel"
          :aria-expanded="!compact" aria-controls="sidebar" @click="toggleNav">
          <ChevronsRight v-if="compact" :size="19" aria-hidden="true"/>
          <ChevronsLeft v-else :size="19" aria-hidden="true"/>
        </button>
      </div>
    </div>
  </aside>
</template>
