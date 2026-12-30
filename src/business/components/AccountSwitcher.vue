<script setup lang="ts">
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useDemoSession } from '../demoSession'
import { useShell } from '@/store'
import { usePlatformStore } from '../stores/platform'
import DemoAccountDialog from './DemoAccountDialog.vue'

const open = defineModel<boolean>({ required: true })
const router = useRouter()
const shell = useShell()
const session = useDemoSession()
const store = usePlatformStore()

async function switchAccount(id: string) {
  if (store.currentUser.id === id) return
  // 先让原账号处理编辑页离开确认，再切换身份并进入应用平台。
  const target = shell.platform === 'portal' ? '/apps' : '/access'
  if (router.currentRoute.value.fullPath !== target && await router.replace(target)) return
  ElMessage.closeAll()
  const previous = store.currentUser.id
  store.setCurrentUser(id)
  shell.folded.clear()
  shell.mobileOpen = false
  if (shell.platform === 'portal') {
    await shell.enterPortal()
    await router.replace(shell.home)
  } else if (!await session.redirectToPortal()) {
    store.setCurrentUser(previous)
    ElMessage.error('无法切换到应用平台，请允许浏览器使用会话存储后重试。')
    if (target !== shell.home) await router.replace(shell.home)
  }
}
</script>

<template>
  <DemoAccountDialog v-model="open" :signed-out="false" @select="switchAccount" />
</template>
