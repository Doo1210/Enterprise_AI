<script setup lang="ts">
import PanelToggleIcon from '@/components/PanelToggleIcon.vue'
import { computed, nextTick, onMounted, onUnmounted, ref, useId, watch } from 'vue'
import { Box, Clock, Compass, FileText, FolderOpen, Globe, Maximize2, MessagesSquare, Minimize2, Plus, Terminal, X } from 'lucide-vue-next'
import { usePlatformStore, type Conversation } from '@/business/stores/platform'
import { useConversationUi } from '@/business/stores/conversationUi'
import type { ResolvedWorkspaceDirectory } from '@/business/workspaceDirectory'
import { sidebarGuide, type SidebarDebugExtension, type SidebarLayout, type SidebarPane, type SidebarTab } from './conversationSidebarLayout'
import PluginDebugBadge from './PluginDebugBadge.vue'
import { ElMessage } from 'element-plus'
import { cadExtensionId } from '@/business/stores/sessionExtensionSample'
import ConversationSidebarPane from './ConversationSidebarPane.vue'

const props = defineProps<{
  layout: SidebarLayout
  conversation?: Conversation
  draftId?: string
  debugExtension?: SidebarDebugExtension
  directory?: ResolvedWorkspaceDirectory
  expanded: boolean
  overlay: boolean
  canSave: boolean
  canReference: boolean
  tasks: { id: string; name: string; status: string }[]
}>()
const emit = defineEmits<{
  'update:layout': [layout: SidebarLayout]
  close: []
  expand: []
  reference: [id: string]
  editArtifact: [id: string]
}>()
const platform = usePlatformStore()
const ui = useConversationUi()
const sideDrop = ref(false)
const panel = ref<HTMLElement>()
const ids = useId()
const panelWidth = ref(0)
const dragged = ref<SidebarTab>()
const dropTarget = ref<SidebarTab>()
const activeFileId = computed(() => props.layout.active.startsWith('file:') ? props.layout.active.slice(5) : undefined)
const tools = {
  guide: { label: '开始', icon: Compass },
  files: { label: '文件', icon: FolderOpen },
  terminal: { label: '终端', icon: Terminal },
  browser: { label: '浏览器', icon: Globe },
  tasks: { label: '关联自动化', icon: Clock },
} as const

let observer: ResizeObserver | undefined
onMounted(() => {
  if (!panel.value) return
  observer = new ResizeObserver(([entry]) => { if (entry) panelWidth.value = entry.contentRect.width })
  observer.observe(panel.value)
})
onUnmounted(() => observer?.disconnect())

watch(() => [props.layout.open, props.layout.active], () => {
  if (!props.layout.open) return
  void nextTick(() => panel.value?.querySelectorAll('.sidebar-tab.selected').forEach(tab =>
    tab.scrollIntoView({ block: 'nearest', inline: 'nearest' })))
})

function tabLabel(tab: SidebarTab) {
  if (tab === props.debugExtension?.tab) return props.debugExtension.label
  if (tab.startsWith('extension:')) return platform.activeSessionExtensions.find(item => item.id === tab.slice(10))?.name ?? '会话扩展'
  if (tab.startsWith('session:')) return platform.personalConversations.find(chat => chat.id === tab.slice(8))?.title || '会话'
  if (tab.startsWith('file:')) return props.directory?.files.find(file => file.id === tab.slice(5))?.name ?? '文件'
  if (tab.startsWith('artifact:')) {
    const id = tab.slice(9)
    return props.directory?.files.find(file => file.id === 'artifact-' + id)?.name
      ?? props.conversation?.messages.find(message => message.id === id)?.artifactName ?? '产物'
  }
  return tools[tab as keyof typeof tools]?.label ?? '工具'
}

function tabIcon(tab: SidebarTab) {
  if (tab.startsWith('extension:')) return Box
  if (tab.startsWith('session:')) return MessagesSquare
  return tools[tab as keyof typeof tools]?.icon ?? FileText
}

function updatePane(next: SidebarPane) {
  emit('update:layout', { ...props.layout, ...next, open: true })
}

function select(tab: SidebarTab) {
  if (props.layout.active !== tab) updatePane({ tabs: props.layout.tabs, active: tab })
}

function tabId(tab: SidebarTab) {
  return ids + '-' + encodeURIComponent(tab)
}

function focusTab(tab = props.layout.active) {
  document.getElementById(tabId(tab))?.focus({ preventScroll: true })
}

function onTabKey(event: KeyboardEvent, tab: SidebarTab) {
  if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const tabs = props.layout.tabs
  const index = tabs.indexOf(tab)
  const offsets = { ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length, Home: 0, End: tabs.length - 1 }
  if (Object.hasOwn(offsets, event.key)) {
    event.preventDefault()
    focusTab(tabs[offsets[event.key as keyof typeof offsets]])
  } else if (event.key === 'Delete' && canClose(tab)) {
    event.preventDefault()
    closeTab(tab)
  }
}

function openTab(tab: SidebarTab, replaceGuide = false) {
  if (tab.startsWith('file:') && platform.activeSessionExtensions.some(item => item.id === cadExtensionId)) {
    const file = props.directory?.files.find(item => item.id === tab.slice(5))
    if (file && /\.dxf$/i.test(file.name)) {
      try { platform.openCadDrawing(props.conversation?.id ?? props.draftId, file) }
      catch (error) { ElMessage.warning((error as Error).message) }
      tab = `extension:${cadExtensionId}`
    }
  }
  const tabs = replaceGuide ? props.layout.tabs.filter(item => item !== 'guide') : [...props.layout.tabs]
  if (!tabs.includes(tab)) tabs.push(tab)
  updatePane({ tabs, active: tab })
  void nextTick(() => focusTab())
}

function canClose(tab: SidebarTab) {
  return tab !== 'guide' || props.layout.tabs.length > 1
}

function closeTab(tab: SidebarTab) {
  const { tabs, active } = props.layout
  const index = tabs.indexOf(tab)
  if (index < 0 || !canClose(tab)) return
  const remaining = tabs.filter(item => item !== tab)
  if (remaining.length) {
    updatePane({ tabs: remaining, active: active === tab ? remaining[Math.min(index, remaining.length - 1)]! : active })
    void nextTick(() => focusTab())
  } else {
    emit('update:layout', { ...props.layout, ...sidebarGuide, open: false })
  }
}

function tabCommand(command: string, tab: SidebarTab) {
  if (command === 'close') return closeTab(tab)
  const index = props.layout.tabs.indexOf(tab)
  if (index < 0 || (command !== 'others' && command !== 'right')) return
  const tabs = command === 'others' ? [tab] : props.layout.tabs.slice(0, index + 1)
  updatePane({ tabs, active: tabs.includes(props.layout.active) ? props.layout.active : tab })
  void nextTick(() => focusTab())
}

function openFile(id: string) {
  if (props.directory?.files.some(file => file.id === id)) openTab(`file:${id}`)
}

function openArtifact(id: string) {
  if (props.conversation?.messages.some(message => message.id === id && message.artifactName)) openTab(`artifact:${id}`)
}

function startDrag(event: DragEvent, tab: SidebarTab) {
  if (!event.dataTransfer) return
  dragged.value = tab
  event.dataTransfer.setData('text/plain', tab)
  event.dataTransfer.effectAllowed = 'move'
}

function endDrag() {
  dragged.value = undefined
  dropTarget.value = undefined
}

function onDragOver(event: DragEvent, tab?: SidebarTab) {
  if (!dragged.value) return
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
  dropTarget.value = tab
}

function dropTab(event: DragEvent, before?: SidebarTab) {
  const moved = dragged.value
  endDrag()
  if (!moved) return
  event.preventDefault()
  if (before === moved || !props.layout.tabs.includes(moved)) return
  const tabs = props.layout.tabs.filter(tab => tab !== moved)
  const insertion = before === undefined ? tabs.length : tabs.indexOf(before)
  tabs.splice(insertion < 0 ? tabs.length : insertion, 0, moved)
  updatePane({ tabs, active: moved })
  void nextTick(() => focusTab())
}

function resizeSidebar(width: number) {
  const bounded = Math.max(300, Math.min(960, window.innerWidth * .7, width))
  emit('update:layout', { ...props.layout, width: bounded })
}

function startResize(event: PointerEvent) {
  if (event.button !== 0) return
  event.preventDefault()
  const handle = event.currentTarget as HTMLElement
  handle.setPointerCapture(event.pointerId)
}

function dragSidebarWidth(event: PointerEvent) {
  if ((event.currentTarget as HTMLElement).hasPointerCapture(event.pointerId)) resizeSidebar(window.innerWidth - event.clientX)
}

function dropSession() {
  const target = platform.personalConversations.find(chat => chat.id === ui.dragging)
  ui.dragging = ''
  sideDrop.value = false
  if (target && !target.archived && target.id !== props.conversation?.id) openTab(`session:${target.id}`, true)
}
const webLink = ref<{ url: string }>()
function openWeb(url: string) {
  webLink.value = { url }
  openTab('browser', true)
}
defineExpose({ dropSession, openTab, openFile, openArtifact, focusTab, openWeb })
</script>

<template>
  <aside id="conversation-right-sidebar" ref="panel" class="right-sidebar" aria-label="会话右侧栏"
    @dragend="endDrag">
    <div v-if="!overlay" class="sidebar-resize" role="separator" tabindex="0" aria-label="调整右侧栏宽度" aria-orientation="vertical"
      @pointerdown="startResize" @pointermove="dragSidebarWidth"
      @keydown.left.prevent="resizeSidebar(panelWidth + 24)" @keydown.right.prevent="resizeSidebar(panelWidth - 24)" />
    <header class="sidebar-toolbar">
      <div class="sidebar-tabs" role="tablist" aria-label="工具标签" @dragover="onDragOver" @drop="dropTab">
        <el-dropdown v-for="(tab, index) in layout.tabs" :key="tab" trigger="contextmenu" placement="bottom-start" :show-arrow="false"
          :trigger-keys="[]" :tabindex="-1" :disabled="!canClose(tab)"
          :aria-label="'管理标签 ' + tabLabel(tab)" @command="tabCommand($event, tab)">
          <div class="sidebar-tab"
            :class="{ selected: layout.active === tab, 'quiet-tab': !canClose(tab), 'drop-target': dropTarget === tab }"
            draggable="true" @dragstart="startDrag($event, tab)"
            @dragover.stop="onDragOver($event, tab)" @drop.stop="dropTab($event, tab)">
            <button :id="tabId(tab)" type="button" role="tab" :aria-selected="layout.active === tab"
              :aria-controls="tabId(tab) + '-panel'" :tabindex="layout.active === tab ? 0 : -1" :title="tabLabel(tab)"
              @keydown="onTabKey($event, tab)" @click="select(tab)">
              <component :is="tabIcon(tab)" :size="14" aria-hidden="true" /><span>{{ tabLabel(tab) }}</span>
              <PluginDebugBadge v-if="tab === debugExtension?.tab" />
            </button>
            <button v-if="canClose(tab)" type="button" class="tab-close" :aria-label="'关闭标签 ' + tabLabel(tab)"
              :tabindex="layout.active === tab ? 0 : -1" @click="closeTab(tab)">
              <X :size="12" aria-hidden="true" />
            </button>
          </div>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="close">关闭标签</el-dropdown-item>
              <el-dropdown-item v-if="layout.tabs.length > 1" command="others">关闭其他标签</el-dropdown-item>
              <el-dropdown-item v-if="index < layout.tabs.length - 1" command="right">关闭右侧标签</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
      <button v-if="!layout.tabs.includes('guide')" type="button" class="toolbar-button" aria-label="新建标签" title="新建标签" @click="openTab('guide')">
        <Plus :size="16" />
      </button>
      <button v-if="!overlay || expanded" type="button" class="toolbar-button" :aria-label="expanded ? '退出全屏' : '全屏右侧栏'"
        :title="expanded ? '退出全屏' : '全屏右侧栏'" @click="emit('expand')">
        <component :is="expanded ? Minimize2 : Maximize2" :size="16" />
      </button>
      <button type="button" class="toolbar-button"
        aria-label="收起右侧栏" title="收起右侧栏" aria-expanded="true" aria-controls="conversation-right-sidebar" @click="emit('close')">
        <PanelToggleIcon side="right" expanded />
      </button>
    </header>
    <div v-for="tab in layout.tabs" v-show="layout.active === tab" :id="tabId(tab) + '-panel'" :key="tab"
      class="sidebar-tab-content" role="tabpanel" :aria-labelledby="tabId(tab)">
      <slot v-if="tab.startsWith('session:')" name="session" :id="tab.slice(8)" :visible="layout.active === tab && layout.open" />
      <slot v-else-if="tab === 'extension:' + cadExtensionId" name="cad" />
      <slot v-else-if="tab === debugExtension?.tab" name="debug-extension" />
      <ConversationSidebarPane v-else :tab="tab" :debug-extension="debugExtension" :web-link="webLink" :active-file-id="activeFileId" :conversation="conversation" :directory="directory" :tasks="tasks" :can-save="canSave" :can-reference="canReference"
        @open-tab="openTab" @reference="emit('reference', $event)" @edit-artifact="emit('editArtifact', $event)" />
    </div>
    <div v-if="ui.dragging && ui.dragging !== conversation?.id" class="sidebar-drop-zones">
      <div class="sidebar-drop-zone" :class="{ 'is-target': sideDrop }" @dragover.prevent="sideDrop = true"
        @dragleave="sideDrop = false" @drop.prevent.stop="dropSession()">在右侧栏打开会话</div>
    </div>
  </aside>
</template>

<style scoped>
@import '../conversationSidebar.css';

.right-sidebar { grid-template-rows: auto minmax(0, 1fr); }
.sidebar-tab-content, .sidebar-drop-zones { grid-area: 2 / 1; }
.sidebar-tab-content { display: flex; min-width: 0; min-height: 0; }
.sidebar-toolbar { height: var(--conversation-header-height); gap: 3px; padding: 0 12px; border: 0; box-shadow: inset 0 -1px var(--line); }
.toolbar-button { width: var(--conversation-action-size); height: var(--conversation-action-size); }
.sidebar-tab { border-radius: 8px; }
.sidebar-tab.selected { background: var(--surface-hover); color: var(--text); }
.sidebar-tab.quiet-tab { background: transparent; color: var(--muted); }
.sidebar-tab.drop-target { box-shadow: inset 2px 0 var(--accent); }
.sidebar-tab button { cursor: grab; }
.sidebar-tab button svg { flex: none; }
.sidebar-tab .tab-close { margin-inline-end: 3px; padding-inline: 3px; min-height: 23px; border-radius: 5px; opacity: 0; cursor: pointer; }
.sidebar-tab:is(.selected, :hover, :focus-within) .tab-close { opacity: 1; }
.tab-close:hover { color: var(--text); background: var(--surface-hover); }
.toolbar-button[aria-controls] { border-radius:50%; }
.sidebar-resize { position: absolute; z-index: 2; inset-block: 0; inset-inline-start: 0; width: 7px; cursor: col-resize; touch-action: none; }
.sidebar-resize:hover { background: var(--surface-hover); }
.sidebar-drop-zones { z-index: 1; display: flex; gap: 6px; min-width: 0; min-height: 0; padding: 8px; background: color-mix(in srgb, var(--canvas) 82%, transparent); }
.sidebar-drop-zone {
  display: grid; flex: 1; place-content: center; justify-items: center; gap: 6px; min-width: 0; border: 1px dashed var(--line-strong);
  border-radius: 10px; color: var(--muted); font-size: 12px; text-align: center;
}
.sidebar-drop-zone.is-target { background: var(--soft); border-color: var(--accent); color: var(--accent); }
@media (pointer: coarse) { .sidebar-tab .tab-close { opacity: 1; } }
</style>
