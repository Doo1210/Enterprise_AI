<script setup lang="ts">
import NotificationMenu from './NotificationMenu.vue'
import AccountMenu from './AccountMenu.vue'
import PlatformLogo from './PlatformLogo.vue'
import { computed, nextTick, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { ChevronsLeft, ChevronsRight } from 'lucide-vue-next'
import type { Platform } from '@/navigation'
import SpaceSwitcher from '@/development/spaces/SpaceSwitcher.vue'
import { useAdminSection } from '@/business/adminSection'
import { useShell } from '@/store'
import { usePortal } from '@/portal/store'
import SidebarGroup from '@/portal/SidebarGroup.vue'

const props = defineProps<{ platform: Platform, mobile: boolean }>()
const emit = defineEmits<{ settings: [], switchAccount: [], logout: [] }>()
const shell = useShell()
const router = useRouter()
const portal = props.platform === 'portal' ? usePortal() : undefined
if (portal) void import('@/portal/migration').then(m => m.connectDirectories(portal))
const groups = computed(() => shell.groups.filter(group => group.title !== '最近会话' && (!portal || !group.title)))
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
        <section v-for="group in groups" :key="group.title" class="nav-group">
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
        <template v-if="portal">
          <section v-for="list in [portal.agentNav, portal.boardNav]" :key="list.title" class="nav-group portal-section">
            <SidebarGroup :list="list" :compact="compact" :mobile="mobile"/>
          </section>
        </template>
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
