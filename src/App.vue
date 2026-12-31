<script setup lang="ts">
import { ChevronsRight } from 'lucide-vue-next'
import { useSpaces } from './development/spaces/store'
import { computed, defineAsyncComponent, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElConfigProvider } from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import { useShell } from './store'
import SideNav from './components/SideNav.vue'
import { usePortalDemo } from './portal/demo'
const DemoLauncher=defineAsyncComponent(()=>import('./portal/DemoLauncher.vue'))
const DemoStatus=defineAsyncComponent(()=>import('./portal/DemoStatus.vue'))
import SearchDialog from './components/SearchDialog.vue'

const PersonalSettingsDialog = defineAsyncComponent(() => import('./business/components/PersonalSettingsDialog.vue'))
const settings = ref(false)
const props = defineProps<{ loadBusiness: () => Promise<void> }>()
const AccountSwitcher = defineAsyncComponent(async () => {
  await props.loadBusiness()
  return import('./business/components/AccountSwitcher.vue')
})
const router = useRouter()
const route = useRoute()
const shell = useShell()
const spaces = shell.platform === 'studio' ? useSpaces() : undefined
const restriction = computed(() => {
  if (!spaces) return ''
  if (spaces.current.disabled) return '当前没有可用的开发空间，请联系企业管理员恢复空间或加入其他团队。'
  if (!route.meta.requiresDevelopment) return ''
  if (!spaces.edit) return '当前空间为只读权限，可在应用开发和资源中心查看内容。'
  if (route.meta.studio && route.name !== 'development-two' && !spaces.publish)
    return '当前角色没有发布权限，请联系空间所有者或管理员。'
  return ''
})
const demo = shell.platform === 'portal' ? usePortalDemo() : undefined
const search = ref(false)
const picker = ref(false)
const confirmingLogout = ref(false)
const sideNav = ref<InstanceType<typeof SideNav>>()
const menuTrigger = ref<HTMLButtonElement>()
watch(() => shell.mobileOpen, open => {
  if (open) document.querySelector<HTMLButtonElement>('#sidebar .rail-toggle')?.focus()
  else menuTrigger.value?.focus()
}, { flush: 'post' })
const narrow = window.matchMedia('(max-width: 800px)')
const mobile = ref(narrow.matches)
function resize() {
  mobile.value = narrow.matches
  shell.mobileOpen = false
}
async function logout() {
  confirmingLogout.value = true
  try {
    const { accountConfirm } = await import('./business/accountConfirm')
    if (await accountConfirm('确定退出当前账号吗？', '退出登录', { confirmButtonText: '退出登录' })) {
      await router.replace('/login')
    }
  } finally {
    confirmingLogout.value = false
  }
}
function keyboard(e: KeyboardEvent) {
  if (route.name === 'login' || route.name === 'help' || route.name === 'studio-experience' || confirmingLogout.value) return
  if (e.key === 'Escape' && !settings.value && !picker.value && !search.value) {
    if (!sideNav.value?.closePopovers()) shell.mobileOpen = false
  }
  if (!e.altKey && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    sideNav.value?.closePopovers()
    if (!settings.value && !picker.value) search.value = !search.value
  }
}
onMounted(() => {
  narrow.addEventListener('change', resize)
  window.addEventListener('keydown', keyboard)
})
onUnmounted(() => {
  narrow.removeEventListener('change', resize)
  window.removeEventListener('keydown', keyboard)
})
</script>

<template>
  <ElConfigProvider :locale="zhCn">
    <DemoStatus v-if="demo?.statusOnly && (route.name === 'login' || route.name === 'help')"/>
    <component v-else-if="route.name === 'login'" :is="route.meta.frame" />
    <RouterView v-else-if="route.name === 'help' || route.name === 'studio-experience'" :key="route.fullPath"/>
    <div v-else class="shell" :class="{ compact: shell.compact && !mobile }">
      <button v-if="mobile" ref="menuTrigger" class="menu-trigger" aria-label="切换导航菜单"
        aria-controls="sidebar" :aria-expanded="shell.mobileOpen" :inert="shell.mobileOpen" @click="shell.mobileOpen = true">
        <ChevronsRight :size="18" aria-hidden="true"/>
      </button>
      <button v-if="shell.mobileOpen" class="scrim" tabindex="-1" aria-label="关闭导航菜单" @click="shell.mobileOpen = false"></button>
      <SideNav ref="sideNav" v-show="!mobile || shell.mobileOpen" :platform="shell.platform" :mobile="mobile"
        @switch-account="picker = true" @logout="logout"
        @settings="settings = true" />
      <div v-if="demo?.statusOnly" class="demo-content" :class="{review:demo.inWorkbench}" :inert="shell.mobileOpen"><DemoStatus/></div>
      <main v-show="!demo?.statusOnly || demo.inWorkbench" :inert="shell.mobileOpen || demo?.statusOnly" :class="{ smart: route.path === '/smart' }">
        <section v-if="restriction" class="space-ui space-page">
          <div class="sp-card sp-empty">{{ restriction }}</div>
        </section>
        <component v-else-if="route.meta.business" :key="shell.spaceId" :is="route.meta.frame" />
        <RouterView v-else :key="shell.platform === 'studio' ? JSON.stringify([shell.spaceId,route.path,route.query.app]) : route.path" />
      </main>
    </div>
    <DemoLauncher v-if="demo"/>
    <SearchDialog v-model="search" />
    <PersonalSettingsDialog v-if="settings" v-model="settings" />
    <AccountSwitcher v-if="picker" v-model="picker" />
  </ElConfigProvider>
</template>

<style scoped>
.demo-content{grid-area:1/2;min-height:0;min-width:0}
.demo-content.review{position:relative;display:grid;place-items:center;z-index:950;padding:16px;background:#15264940}
</style>
