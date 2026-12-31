<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { isNavigationFailure, NavigationFailureType, RouterLink, useRoute, useRouter } from 'vue-router'
import { ElDropdown, ElDropdownItem, ElDropdownMenu } from 'element-plus'
import { Check, Ellipsis, Settings2 } from 'lucide-vue-next'
import { usePlatformStore } from '@/business/stores/platform'
import { useShell } from '@/store'
import { usePortal } from './store'
import type { NavList } from './sidebar'
import SidebarSettings from './SidebarSettings.vue'

const props = defineProps<{ list: NavList, compact: boolean, mobile: boolean }>()
const portal = usePortal()
const shell = useShell()
const route = useRoute()
const router = useRouter()
const settings = ref(false)
const menu = ref<InstanceType<typeof ElDropdown>>()
const moreButton = ref<HTMLButtonElement>()
const menuWidth = ref(192)
const menuHeight = ref(368)
function fitMenu() {
  const button = moreButton.value
  const sidebar = button?.closest('#sidebar')
  if (!button || !sidebar) return
  // Inset the menu by 4px on either side. Keep labels readable in the compact rail.
  menuWidth.value = Math.max(192, sidebar.getBoundingClientRect().width - 8)
  const space = button.getBoundingClientRect().top - 6 - 6 - 2 // gap, viewport margin, border
  const rows = Math.floor((space - 8) / 36)
  menuHeight.value = Math.min(10, Math.max(1, rows)) * 36 + 8
}
const menuOptions = {
  modifiers: [
    { name: 'offset', options: { offset: [0, 6] } },
    { name: 'preventOverflow', options: { padding: 4 } },
    { name: 'flip', options: { altAxis: false } },
    { name: 'fitMenu', enabled: true, phase: 'beforeRead' as const, fn: fitMenu },
  ],
}
const agents = computed(() => props.list.title === '智能体')
const current = computed(() => agents.value
  ? (route.path.startsWith('/work/chat') ? portal.agentFilter || portal.defaultId : '')
  : portal.allBoards.find(board=>'/'+board.path===route.path)?.id ?? route.path.slice(1))
const platform = usePlatformStore()
const selectedMore = computed(() => props.list.remaining.find(item => item.id === current.value))
const itemsEl = ref<HTMLElement>()
watch(current, () => {
  itemsEl.value?.querySelector('.selected')?.scrollIntoView({ block: 'nearest' })
}, { flush: 'post' })
function open(id: string) {
  shell.mobileOpen = false
  return router.push(agents.value ? portal.newConversation(id) : portal.boardPath(id))
}
async function openFromMore(id: string) {
  const member = platform.currentUser.id
  const failure = await open(id)
  if (failure && !isNavigationFailure(failure, NavigationFailureType.duplicated)) return
  if (platform.currentUser.id === member) props.list.reveal(id)
}
function closeMenu() { menu.value?.handleClose() }
watch([() => props.compact, () => props.mobile, () => shell.mobileOpen, () => route.fullPath], closeMenu)
</script>

<template>
  <div v-if="!compact" class="group-heading">
    <span class="nav-label">{{ list.title }}</span>
    <button class="rail-icon" :title="list.title+'设置'" :aria-label="list.title+'设置'" @click="settings=true">
      <Settings2 :size="15"/>
    </button>
  </div>
  <div ref="itemsEl" class="items">
    <template v-for="item in list.displayed" :key="item.id">
      <button v-if="agents && item.id!==list.fixedId" class="side-link" :class="{selected:item.id===current}"
        :title="item.name" :aria-label="'与'+item.name+'会话'" @click="open(item.id)">
        <component :is="item.icon" :size="18"/><span v-if="!compact">{{ item.name }}</span>
      </button>
      <RouterLink v-else :to="agents ? portal.newConversation() : portal.boardPath(item.id)" class="side-link"
        :class="{selected:item.id===current}" :aria-label="item.name" :title="item.name" @click="shell.mobileOpen=false">
        <component :is="item.icon" :size="18"/><span v-if="!compact">{{ item.name }}</span>
      </RouterLink>
    </template>
  </div>
  <ElDropdown v-if="list.remaining.length" ref="menu" trigger="click" class="group-more"
    :placement="compact ? 'top-start' : 'top'" :show-arrow="false" :max-height="menuHeight"
    :popper-options="menuOptions" :popper-style="{width:menuWidth+'px'}"
    popper-class="group-more-menu" @visible-change="$event && fitMenu()" @command="openFromMore">
    <button ref="moreButton" class="rail-icon" :class="{selected: !!selectedMore}" :aria-label="'更多'+list.title"
      :title="selectedMore?.name || '更多'+list.title" @keydown.esc.stop="closeMenu">
      <Ellipsis :size="18"/>
    </button>
    <template #dropdown>
      <ElDropdownMenu @keydown.esc.capture.stop="closeMenu">
        <ElDropdownItem v-for="item in list.remaining" :key="item.id" :command="item.id" :class="{current:item.id===current}">
          <component :is="item.icon" :size="16"/><span :title="item.name">{{ item.name }}</span><Check v-if="item.id===current" :size="14"/>
        </ElDropdownItem>
      </ElDropdownMenu>
    </template>
  </ElDropdown>
  <SidebarSettings v-if="settings" :list="list" @close="settings=false"/>
</template>
