<script setup lang="ts">
import PanelToggleIcon from '@/components/PanelToggleIcon.vue'
import NewConversationIcon from '@/components/NewConversationIcon.vue'
import { computed, onUnmounted, provide, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElDrawer } from 'element-plus'
import { FolderOpen, X } from 'lucide-vue-next'
import { usePlatformStore } from '@/business/stores/platform'
import { workspaceDirectoryLocation, workspaceDirectoryKey } from '@/business/workspaceDirectory'
import { conversationPanelKey } from '@/business/components/ConversationListActions.vue'
import ConversationHistory from '@/business/components/ConversationHistory.vue'
import type { ConversationScope } from '@/business/components/useConversationList'
import { usePortal } from './store'
import DemoConversation from './DemoConversation.vue'
import { usePortalDemo } from './demo'
import { workAgent } from './catalog'

const props=defineProps<{localHistory?:boolean}>()
const emit=defineEmits<{newChat:[]}>()
const route = useRoute()
const demo=usePortalDemo()
const router = useRouter()
const portal = usePortal()
const platform = usePlatformStore()
const active = computed(() => platform.personalConversations.find(chat => chat.id === route.params.id))
const directoryKey = computed(() => portal.directoryFilter ? workspaceDirectoryKey(portal.directoryFilter) : '')
const assistantId = computed(() => portal.agentFilter ? platform.resolveAssistantId(workAgent(portal.agentFilter)) : undefined)
const scope = computed<ConversationScope>(() => ({
  assistantId: assistantId.value,
  directory: portal.directoryFilter,
}))
const filteredDirectory = computed(() => portal.directoryFilter && platform.resolveConversationDirectory(portal.directoryFilter))
const media = window.matchMedia('(max-width: 980px)')
const narrow = ref(media.matches)
const drawer = ref(false)
const collapsed = ref(false)
provide(conversationPanelKey, {
  get narrow() { return narrow.value },
  get collapsed() { return collapsed.value },
  newChat,
  toggle() {
    if (narrow.value) drawer.value = true
    else collapsed.value = !collapsed.value
  },
})
function resize() { narrow.value = media.matches; drawer.value = false }
media.addEventListener('change',resize)
onUnmounted(() => media.removeEventListener('change',resize))

// 工作目录只限定列表和新会话，已打开的会话保留原绑定。
function clearDirectory() {
  portal.directoryFilter = undefined
  if (!active.value && route.query.view === 'directory') {
    const { view, scope, space, folder, context, ...query } = route.query
    router.replace({ path: '/work/chat', query })
  }
}
function newChat() {
  drawer.value = false
  if(props.localHistory)return emit('newChat')
  demo.choose()
  router.push(portal.newConversation(portal.agentFilter))
}
// The shared directory can arrive after the first route on a hard refresh.
const requestedAgent = computed(() => portal.allAgents.find(a => a.id !== portal.defaultId &&
  (a.id === route.query.agent || workAgent(a.id) === route.query.assistant))?.id)
watch([() => route.fullPath, requestedAgent], () => {
  drawer.value = false
  if(props.localHistory)return
  const { view, space, folder, agent } = route.query
  if (view === 'directory') {
    const requested = active.value?.directory ?? {
      spaceId: typeof space === 'string' ? space : undefined,
      folderId: typeof folder === 'string' ? folder : undefined,
    }
    portal.directoryFilter = platform.resolveConversationDirectory(requested) ? requested : {}
  } else if (!active.value && !space && !folder) {
    portal.directoryFilter = undefined
  }
  if (!active.value || agent || view === 'directory') {
    portal.agentFilter = requestedAgent.value ?? ''
  }
  const chat = active.value
  if (chat) {
    if (directoryKey.value && directoryKey.value !== workspaceDirectoryKey(chat.directory ?? {})) {
      portal.directoryFilter = chat.directory ?? {}
    }
    if (assistantId.value && assistantId.value !== platform.resolveAssistantId(chat.assistantId)) {
      portal.agentFilter = ''
    }
  }
}, {immediate:true})
</script>

<template>
  <div class="chat-hub">
    <component :is="narrow ? ElDrawer : 'aside'"
      :model-value="drawer" @update:model-value="drawer=$event" direction="ltr" size="min(300px,88vw)"
      :with-header="false" id="session-panel" class="session-panel" :class="{ collapsed: !narrow && collapsed }" aria-label="会话列表">
      <div class="panel-body">
        <template v-if="localHistory">
          <div class="conversation-list-toolbar">
            <slot name="tools"/>
            <button class="new-session" @click="newChat" aria-label="新建会话"><NewConversationIcon/>新建会话</button>
            <button v-if="narrow" class="panel-icon" aria-label="关闭会话抽屉" @click="drawer=false"><PanelToggleIcon expanded/></button>
          </div>
          <slot name="history" :close="()=>drawer=false"/>
        </template>
        <div v-else-if="demo.scene==='first'" class="first">
          <button class="new-session" @click="newChat"><NewConversationIcon/>新建会话</button>
          <p>暂无历史会话</p>
        </div>
        <ConversationHistory v-else :compact="false" :scope="scope" @navigate="drawer=false">
          <template #primary>
            <button class="new-session" @click="newChat" aria-label="新建会话"><NewConversationIcon/>新建会话</button>
          </template>
          <template #trailing>
            <button v-if="narrow" class="panel-icon" aria-label="关闭会话抽屉" @click="drawer=false"><PanelToggleIcon expanded/></button>
          </template>
          <template #context>
            <div v-if="portal.directoryFilter" class="directory-context">
              <RouterLink :to="workspaceDirectoryLocation(portal.directoryFilter)" aria-label="打开所在目录" :title="filteredDirectory?.path">
                <FolderOpen :size="14"/><span>{{ filteredDirectory?.label ?? '原工作目录' }}</span>
              </RouterLink>
              <button class="panel-icon" aria-label="清除工作目录筛选" title="清除工作目录筛选" @click="clearDirectory"><X :size="14"/></button>
            </div>
          </template>
        </ConversationHistory>
      </div>
    </component>
    <div v-if="!localHistory && demo.scene && !demo.statusOnly" class="session-detail">
      <DemoConversation :key="demo.page.key+demo.scene" style="flex:1;min-width:0"/>
    </div>
    <div v-show="localHistory||!demo.scene" class="session-detail">
      <slot/>
    </div>
  </div>
</template>

<style scoped>
.first button{height:36px;width:100%}
.first p{margin-top:28px;text-align:center;color:var(--muted)}
.chat-hub,.session-detail { display:flex; flex:1; min-width:0; min-height:0; height:100%; position:relative }
.session-panel { flex:none; width:var(--expanded-rail-width); min-width:0; border-right:1px solid #e4e9f1; background:var(--surface) }
.session-panel.collapsed { display:none }
:global(.session-panel.el-drawer .el-drawer__body) { padding:0; min-height:0 }
.panel-body {
  --panel-inset:10px;
  --toolbar-inset:calc((var(--conversation-header-height) - var(--conversation-action-size)) / 2);
  --accent:#2b59da; --soft:#eaf1ff;
  height:100%; display:flex; flex-direction:column; padding:var(--toolbar-inset) var(--panel-inset) 0;
  color:var(--text); font-size:var(--conversation-label-size);
}
/* 用面板右侧的留白容纳滚动条，避免列表溢出时标题和时间移位。 */
.panel-body :deep(.history-nav) {
  margin-inline-end:calc(-1 * var(--panel-inset));
  scrollbar-gutter:stable;
}
.directory-context,.directory-context a,.new-session { display:flex; align-items:center; gap:6px }
.new-session {
  flex:1; justify-content:center; height:100%; margin-inline-start:2px; padding:0 8px;
  border:1px solid #d2d9e4; border-radius:7px; background:var(--surface); box-shadow:0 1px 3px #20345414;
  color:var(--text); font-weight:600; line-height:20px; white-space:nowrap;
}
.conversation-list-toolbar { display:flex; height:var(--conversation-action-size); gap:2px }
.conversation-list-toolbar > .new-session { margin-inline-start:8px }
.new-session:hover { background:var(--surface-hover); border-color:var(--line-strong) }
.new-session:active { background:var(--surface-pressed); box-shadow:none }
.panel-icon { display:grid; place-items:center; height:32px; width:32px; border-radius:6px; color:#606f86 }
.panel-icon:hover,.directory-context a:hover { background:#f0f4fb; color:#2b59da }
.directory-context a { flex:1; min-width:0; height:28px; padding-left:8px; border-radius:6px; color:#536079 }
.directory-context span { flex:1; overflow:hidden; white-space:nowrap; text-overflow:ellipsis }
.directory-context .panel-icon { width:28px; height:28px }
@media(max-width:980px){.new-session { padding-inline:4px }.panel-icon{width:40px; height:40px}}
</style>
