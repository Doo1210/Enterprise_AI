<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { Bug, CodeXml, Ellipsis, ExternalLink, Maximize, RefreshCw, Square, TriangleAlert } from 'lucide-vue-next'
import { ElDropdown, ElDropdownItem, ElDropdownMenu } from 'element-plus'
import { useShell } from '@/store'
import { kinds } from '../smart/objects'
import { assistantIconOption } from '@/business/assistantIcons'
import { agentIcon } from '../smart/agentProfile'
import { pathFor, useAppDebug } from './store'
defineProps<{compact:boolean}>()
const debug=useAppDebug()
const shell=useShell()
const group=ref<HTMLElement>()
const title='应用调试'
const statusIcons={调试中:Bug,待重新加载:RefreshCw,运行异常:TriangleAlert}
const items=computed(()=>debug.runs.map(r=>({r,status:debug.status(r)})))
watch(()=>debug.active?.id,async id=>{
  if(!id)return
  shell.folded.delete(title)
  await nextTick()
  group.value?.querySelector('.selected')?.scrollIntoView({block:'nearest'})
},{immediate:true})
</script>

<template>
  <section v-if="debug.runs.length" ref="group" class="nav-group" aria-label="应用调试">
    <div v-if="!compact" class="group-heading">
      <button class="nav-label" :aria-expanded="!shell.folded.has(title)" @click="shell.toggleGroup(title)">{{title}}</button>
    </div>
    <div v-show="compact||!shell.folded.has(title)" class="items">
      <div v-for="{r,status} in items" :key="r.id" class="debug-item">
        <RouterLink :to="pathFor(r)" class="side-link" exact-active-class="selected" :aria-label="r.app.config.name"
          :title="r.app.config.name+' · '+status" :aria-description="status" @click="shell.mobileOpen=false">
          <component :is="r.app.kind==='agents'?assistantIconOption(agentIcon(r.app.config.icon)).icon:kinds.apps.icon" :size="18"/>
          <span v-if="!compact">{{r.app.config.name}}</span>
          <component :is="statusIcons[status]" class="state" :data-state="status" :size="compact?11:15" aria-hidden="true"/>
        </RouterLink>
        <ElDropdown v-if="!compact" trigger="click" placement="bottom-start" :persistent="false">
          <button class="options" :aria-label="'调试操作：'+r.app.config.name"><Ellipsis :size="16"/></button>
          <template #dropdown>
            <ElDropdownMenu>
              <ElDropdownItem :icon="CodeXml" @click="debug.back(r)">返回开发</ElDropdownItem>
              <ElDropdownItem :icon="RefreshCw" @click="debug.reload(r)">重新加载</ElDropdownItem>
              <ElDropdownItem :icon="ExternalLink" @click="debug.newWindow(r)">新窗口打开</ElDropdownItem>
              <ElDropdownItem :icon="Maximize" @click="debug.open(r,true)">全屏预览</ElDropdownItem>
              <ElDropdownItem divided :icon="Square" style="color:#c3323a" @click="debug.stop(r)">停止调试</ElDropdownItem>
            </ElDropdownMenu>
          </template>
        </ElDropdown>
      </div>
    </div>
  </section>
</template>
<style scoped>
.debug-item { position:relative }
.debug-item :deep(.el-dropdown) { position:absolute; right:5px; top:50%; transform:translateY(-50%); opacity:0 }
.options { width:24px; height:26px; display:grid; place-items:center; border-radius:6px; color:var(--rail-text) }
.options:hover { background:var(--rail-hover) }
.debug-item:is(:hover,:focus-within) :deep(.el-dropdown) { opacity:1 }
.side-link { padding-right:32px }
.state { position:absolute; right:10px }
.side-link .state[data-state="待重新加载"] { color:#b56812 }
.side-link .state[data-state="运行异常"] { color:#c3323a }
.compact .state { top:2px; right:2px }
.debug-item:has(.options):is(:hover,:focus-within) .state { visibility:hidden }
@media(hover:none){.debug-item :deep(.el-dropdown){opacity:1}.debug-item:has(.options) .state{right:33px}.side-link{padding-right:52px}}
</style>
