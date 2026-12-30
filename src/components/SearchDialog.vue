<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElDialog } from 'element-plus'
import { CornerDownLeft, Search } from 'lucide-vue-next'
import { usePortal } from '@/portal/store'
import { useShell } from '@/store'

const open = defineModel<boolean>({ required: true })
const shell = useShell()
const router = useRouter()
const text = ref('')
const active = ref(0)
const input = ref<HTMLInputElement>()
const portal = shell.platform==='portal' ? usePortal() : undefined
const destinations = computed(() => {
  if (shell.platform === 'admin' && text.value.trim()) return shell.links.flatMap(link => [
    link, ...(link.pages ?? []).filter(p => p.title !== link.title && p.title !== '全部' && p.title.includes(text.value.trim()))
      .map(p => ({ ...link, path: '/' + p.id, group: link.title, title:p.title })),
  ])
  if (!portal) return shell.links
  const main = shell.links.filter(item=>item.group!=='工作台' && item.group!=='智能体')
  const supplemental = [portal.agentNav,portal.boardNav].flatMap(list=>list.entries.map(item=>({
    ...item, title:item.name, group:list.title, area:shell.title, platform:shell.platform,
    path:list===portal.agentNav ? router.resolve(portal.newConversation(item.id)).fullPath : portal.boardPath(item.id),
  })))
  return [...main,...supplemental]
})
const matches = computed(() => destinations.value.filter(item =>
  (item.area + item.group + item.title).toLowerCase().includes(text.value.trim().toLowerCase())
))
watch([text, open], () => { active.value = 0 })
function move(step: number) {
  const n = matches.value.length
  if (!n) return
  active.value = (active.value + step + n) % n
  document.getElementById('result-' + active.value)?.scrollIntoView({ block: 'nearest' })
}
function jump(path?: string) {
  if (!path) return
  open.value = false
  shell.mobileOpen = false
  router.push(path)
}
</script>

<template>
  <ElDialog v-model="open" class="search-dialog" title="搜索导航" top="12vh" width="min(94vw, 560px)"
    :show-close="false" destroy-on-close @open="text = ''" @open-auto-focus="input?.focus()" @opened="input?.focus()">
    <template #header>
      <Search :size="20" />
      <input ref="input" v-model="text" aria-label="搜索菜单或会话" :placeholder="shell.platform === 'portal' ? '搜索菜单或会话' : '搜索菜单'"
        @keydown.down.prevent="move(1)" @keydown.up.prevent="move(-1)" @keydown.enter.prevent="!$event.isComposing && jump(matches[active]?.path)">
      <button @click="open = false">取消</button>
    </template>
    <div class="results">
      <button v-for="(link, i) in matches" :id="'result-' + i" :key="link.path + link.title"
        :class="{ highlighted: active === i }" @click="jump(link.path)" @mousemove="active = i">
        <component :is="link.icon" :size="17"/><span>{{ link.title }}</span><small>{{ link.group || link.area }}</small>
        <CornerDownLeft :size="14" />
      </button>
      <p v-if="!matches.length">没有匹配的菜单或会话</p>
    </div>
  </ElDialog>
</template>
