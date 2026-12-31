<script setup lang="ts">
import PanelToggleIcon from '@/components/PanelToggleIcon.vue'
import NewConversationIcon from '@/components/NewConversationIcon.vue'
import { activeTags } from '../lifecycle/channels'
import { useRouter } from 'vue-router'
import { objectLink } from '../lifecycle/quality'
import { isApp, wasLive } from '../lifecycle/publication'
import { snapshots } from '../lifecycle/versions'
import VersionDialog from '../lifecycle/VersionDialog.vue'
import { computed, ref, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { storeToRefs } from 'pinia'
import { ElDialog,ElPopover,ElSwitch,ElMessage } from 'element-plus'
import { Eye, Settings2, ChevronDown, MessageSquare, Play, Settings, GitFork, Tags, PanelsTopLeft, ArrowUpRight, Send, List, CodeXml, Check, Search, FolderOpen } from 'lucide-vue-next'
import { useBuilder } from './store'
import { developmentKinds, kinds, type Resource } from './objects'
import StudioDivider from '../components/StudioDivider.vue'
import StudioLayouts from '../components/StudioLayouts.vue'
import Directory from './Directory.vue'
import Rail from './Rail.vue'
import Chat from './Chat.vue'
import Workspace from './Workspace.vue'
import WorkbenchOptions from './WorkbenchOptions.vue'
import { useApplicationSidebar } from './workbenchProject'
import ObjectIcon from './ObjectIcon.vue'
import './shared.css'

const publication=ref<InstanceType<typeof VersionDialog>>()
const b=useBuilder(),router=useRouter()
const {s,w,target,agentWorkbench,currentDock}=storeToRefs(b)
const appPanel=ref('')
const workbench=computed(()=>s.value.editOpen ? agentWorkbench.value : undefined)
useApplicationSidebar(()=>workbench.value)
watch(workbench,()=>{appPanel.value=''})
const workspace=ref<InstanceType<typeof Workspace>>()
const chat=ref<InstanceType<typeof Chat>>()
const root=ref<HTMLElement>()
const viewport=ref(window.innerWidth)
const width=ref(window.innerWidth)
const observer=new ResizeObserver(entries=>{width.value=entries[0].contentRect.width;viewport.value=window.innerWidth})
const panelMenu=ref(false)
const dialog=ref('')
const search=ref('')
const narrow=computed(()=>width.value<760)
const agent=computed(()=>w.value.layout==='agent')
const pinned=computed(()=>w.value.pinned && width.value>900)
const focused=computed(()=>s.value.maximized&&!narrow.value)
const visibleDirectory=computed(()=>narrow.value?w.value.panel==='directory':agent.value?
  s.value.directory || (pinned.value && s.value.editOpen&&!focused.value):w.value.editorDirectoryOpen&&!focused.value)
const visibleEdit=computed(()=>narrow.value?w.value.panel==='edit':
  s.value.editOpen && !(agent.value && visibleDirectory.value && !pinned.value))
const sideOpen=computed(()=>agent.value?visibleList.value:visibleDirectory.value)
const visibleChat=computed(()=>narrow.value?w.value.panel==='chat':!focused.value && s.value.chatOpen)
const split=computed(()=>visibleChat.value && visibleEdit.value)
// 开发面板中的手动展开只对这次打开有效，保留纯对话时的列表偏好。
const rightPanel=computed(()=>agent.value&&!narrow.value&&(visibleEdit.value||visibleDirectory.value))
const listBesidePanel=ref(false)
watch([()=>s.value.id,rightPanel],()=>{listBesidePanel.value=false})
const visibleList=computed(()=>agent.value && (narrow.value?w.value.panel==='list':
  (rightPanel.value?listBesidePanel.value:w.value.listOpen) &&
  !focused.value && !(split.value && (width.value<1100 || visibleDirectory.value))))
const listWidth=computed(()=>Math.min(w.value.listWidth,width.value*0.29))
const dirWidth=computed(()=>Math.min(w.value.directoryWidth,width.value*0.31))
const directoryOnRight=computed(()=>agent.value && visibleDirectory.value && !visibleEdit.value && !narrow.value)
const available=computed(()=>width.value-(visibleList.value?listWidth.value:0))
const chatLimit=computed(()=>available.value-(visibleDirectory.value && visibleEdit.value?dirWidth.value:0)-350)
const chatWidth=computed(()=>{
  const preferred=workbench.value ? w.value.appChatWidth || Math.max(338,Math.min(610,width.value*.316))
    : w.value.chatWidth || (agent.value && (!visibleDirectory.value || directoryOnRight.value) ? Math.max(380,available.value-viewport.value*.45) : 380)
  return Math.max(280,Math.min(preferred,chatLimit.value))
})
const items=computed(()=>w.value.objects.filter(o=>developmentKinds.some(k=>k===o.kind) && (o.config.name+kinds[o.kind].title).toLowerCase().includes(search.value.toLowerCase())))
const actions=computed(()=>visibleEdit.value && (!!b.active || (s.value.tab==='diff' && !!target.value)))
function showChat() {s.value.maximized=false;s.value.chatOpen=true;w.value.panel='chat';nextTick(()=>chat.value?.focus())}
function toggleSidebar(){
  s.value.editOpen=!rightPanel.value
  s.value.directory=false
  if(s.value.editOpen) w.value.panel='edit'
  else showChat()
}
function toggleDirectory(){
  if(narrow.value){w.value.panel=visibleDirectory.value?(s.value.editOpen?'edit':'chat'):'directory';return}
  if(!agent.value) {
    if(focused.value){s.value.maximized=false;w.value.editorDirectoryOpen=true}
    else w.value.editorDirectoryOpen=!w.value.editorDirectoryOpen
    return
  }
  if(visibleDirectory.value){
    s.value.directory=false
    w.value.pinned=false
    if(!s.value.editOpen) showChat()
  } else {
    s.value.directory=true
    w.value.scope=s.value.ids.length?'当前会话':'工作空间'
  }
}
function toggleRail() {
  if(!agent.value) return toggleDirectory()
  if(narrow.value){w.value.panel=w.value.panel==='list'?'chat':'list';return}
  if(!visibleList.value && (focused.value || (width.value<1100 && split.value))) {
    s.value.maximized=false
    s.value.editOpen=false
    s.value.directory=false
    showChat()
    w.value.listOpen=true
  } else if(rightPanel.value) {
    if(visibleDirectory.value && split.value) toggleDirectory()
    listBesidePanel.value=!visibleList.value
  } else w.value.listOpen=!w.value.listOpen
}
function resizeDirectory(value:number|null){
  if(directoryOnRight.value) return resize(value)
  w.value.directoryWidth=value===null?248:Math.min(380,Math.max(208,dirWidth.value+value))
}
function resize(value:number|null) {
  const delta=(w.value.layout==='agent'?1:-1)*(value||0)
  const size=Math.max(280,Math.min(chatWidth.value+delta,chatLimit.value))
  if(workbench.value) w.value.appChatWidth=value===null?0:size
  else w.value.chatWidth=value===null?0:size
}
function pick(){search.value='';dialog.value='选择开发对象'}
function select(o:Resource) {
  b.open(o.id)
  dialog.value=''
}
function setLayout(mode:'editor'|'agent'){panelMenu.value=false;b.setLayout(mode)}
function keyboard(e:KeyboardEvent){
  if(!(e.metaKey||e.ctrlKey) || e.isComposing || e.defaultPrevented || dialog.value || e.altKey || e.shiftKey || document.querySelector('.el-overlay:not([style*="display: none"])'))return
  if(e.code==='KeyE') setLayout(w.value.layout==='agent'?'editor':'agent')
  else if(e.code==='KeyB')toggleRail()
  else if(e.code==='KeyS' && b.active)b.save(b.active)
  else if(e.code==='KeyJ' && b.directory.edit) toggleDock()
  else return
  e.preventDefault()
}
function toggleDock(){
  s.value.directory=false
  if(currentDock.value && visibleEdit.value)currentDock.value=''
  else b.dock(currentDock.value||'终端')
}
function quote(text:string,path?:string,offset?:number) {
  s.value.selection=text
  s.value.selectionPath=path||''
  s.value.selectionOffset=offset
  s.value.selectionId=b.active?.id||''
  showChat()
}
function restore(content:string){
  if(!target.value)return
  target.value.config=JSON.parse(content)
  b.open(target.value.id)
  dialog.value=''
  ElMessage.success('已载入版本内容，可编辑后保存')
}
watch(()=>s.value.id,()=>{if(narrow.value && !s.value.editOpen)w.value.panel='chat'})
onMounted(()=>{observer.observe(root.value!);window.addEventListener('keydown',keyboard)})
onUnmounted(()=>{observer.disconnect();window.removeEventListener('keydown',keyboard)})
</script>

<template>
  <section ref="root" class="builder-ui smart-studio" aria-label="智能开发">
    <nav v-if="narrow" class="row mobile">
      <button v-if="agent" @click="w.panel='list'" :class="{chosen:visibleList}"><List :size="15"/>会话</button>
      <button aria-label="工作目录" @click="toggleDirectory" :class="{chosen:visibleDirectory}"><FolderOpen :size="14"/>目录</button>
      <button @click="showChat" :class="{chosen:visibleChat}"><MessageSquare :size="14"/>对话</button>
      <button @click="w.panel='edit';s.editOpen=true" :class="{chosen:visibleEdit}"><PanelToggleIcon :side="w.layout==='agent'?'right':'left'" :expanded="visibleEdit" :size="15"/>编辑器</button>
      <button @click="b.fresh"><NewConversationIcon :size="15"/>新建</button>
    </nav>
    <div class="desk" :class="{reverse:w.layout==='editor'&&!narrow}">
      <Rail id="development-sessions" v-show="visibleList" class="rail" :style="{width:narrow?'100%':listWidth+'px'}"/>
      <StudioDivider v-if="visibleList&&!narrow" label="调整侧栏宽度" @resize="v=>w.listWidth=v===null?200:Math.max(185,Math.min(320,listWidth+v))"/>
      <div v-show="!narrow || !visibleList" class="work-area">
        <div class="row studio-tools">
          <nav v-if="agent && !narrow" class="session-tools" aria-label="开发会话工具">
            <button class="icon panel-toggle" :title="visibleList?'收起会话列表':'展开会话列表'" :aria-label="visibleList?'收起会话列表':'展开会话列表'" aria-controls="development-sessions" :aria-expanded="visibleList" @click="toggleRail">
              <PanelToggleIcon :expanded="visibleList"/>
            </button>
            <button v-if="!visibleList && !focused" class="icon" aria-label="新建会话" title="新建会话" @click="b.fresh();showChat()"><NewConversationIcon/></button>
          </nav>
          <button v-if="!agent && !narrow" class="icon" title="切换工作目录" :aria-expanded="sideOpen" @click="toggleRail"><PanelToggleIcon :expanded="sideOpen"/></button>
          <button v-if="agent && !narrow" class="icon end panel-toggle" :title="rightPanel?'收起多功能侧栏':'展开多功能侧栏'"
            :aria-label="rightPanel?'收起右侧栏':'展开右侧栏'" aria-controls="development-sidebar" :aria-expanded="rightPanel" @click="toggleSidebar">
            <PanelToggleIcon side="right" :expanded="rightPanel"/>
          </button>
          <Teleport defer to="#development-actions" :disabled="!rightPanel">
            <div v-if="rightPanel || !agent || narrow" class="row end buttons" role="group" aria-label="开发操作">
              <button v-if="!agent&&!visibleEdit&&!narrow" class="minor" :aria-pressed="visibleDirectory" @click="toggleDirectory"><FolderOpen :size="15"/>工作目录</button>
              <button v-if="s.ids.length" class="icon" aria-label="对象关系图" title="对象关系图" @click="b.open('graph')"><GitFork :size="16"/></button>
              <template v-if="actions && b.directory.edit">
                <template v-if="workbench">
                  <button class="minor" aria-label="预览" title="工作台预览" @click="appPanel='预览'"><Eye :size="15"/><span>预览</span></button>
                  <button class="minor" aria-label="应用配置" title="应用配置与 Agent 配置" @click="appPanel='应用配置'"><Settings2 :size="15"/><span>应用配置</span></button>
                </template>
                <button :class="workbench?'primary':'minor'" aria-label="调试" title="运行并调试" @click="workspace?.run()"><Play :size="13"/><span>{{ workbench?'运行并调试':'调试' }}</span></button>
                <button class="minor" aria-label="版本管理" title="版本管理" @click="dialog='版本管理'"><Tags :size="15"/><span>版本管理</span></button>
                <button v-if="target&&isApp(target)" :class="workbench?'minor':'primary'" aria-label="前往应用开发" title="前往应用开发创建版本" @click="router.push(objectLink(target))"><ArrowUpRight :size="14"/><span>前往应用开发</span></button>
                <button v-else-if="target&&b.directory.publish" :class="workbench?'minor':'primary'" aria-label="发布" title="发布" @click="publication?.open('发布版本')"><Send :size="14"/><span>发布</span></button>
                <i></i>
              </template>
              <ElPopover v-model:visible="panelMenu" trigger="click" width="260" placement="bottom-end" :show-arrow="false">
                <template #reference>
                  <button class="minor switch-layout" aria-label="切换窗口布局" title="切换窗口布局 · ⌘ / Ctrl E">
                    <PanelsTopLeft :size="15"/><span class="layout-name">{{ w.layout==='agent'?'Agent':'Editor' }}</span><ChevronDown :size="13"/>
                  </button>
                </template>
                <div class="builder-ui layout-options">
                  <div class="row">窗口布局<small class="end">⌘ / Ctrl E</small></div>
                  <StudioLayouts :model-value="w.layout" @update:model-value="setLayout"/>
                  <button class="row" @click="toggleRail();panelMenu=false"><PanelToggleIcon :expanded="sideOpen" :size="15"/>{{ agent?'会话侧栏':'工作目录' }}<Check class="end" v-if="sideOpen" :size="14"/></button>
                  <button class="row" @click="s.maximized=false;s.directory=false;s.editOpen=!visibleEdit;s.chatOpen=true;w.panel=s.editOpen?'edit':'chat';panelMenu=false"><PanelToggleIcon :side="w.layout==='agent'?'right':'left'" :expanded="visibleEdit" :size="15"/>编辑器<Check class="end" v-if="visibleEdit" :size="14"/></button>
                  <button class="row" @click="visibleChat && visibleEdit ? s.chatOpen=false : showChat();panelMenu=false"><PanelToggleIcon :side="w.layout==='agent'?'left':'right'" :expanded="visibleChat" :size="15"/>开发会话<Check class="end" v-if="visibleChat" :size="14"/></button>
                  <button v-if="workbench" class="row" @click="s.appFiles=!s.appFiles;w.panel='edit';panelMenu=false"><PanelToggleIcon side="right" :expanded="s.appFiles" :size="15"/>应用文件<Check v-if="s.appFiles" class="end" :size="14"/></button>
                  <button v-if="b.directory.edit" class="row" @click="toggleDock();panelMenu=false"><PanelToggleIcon side="bottom" :expanded="!!currentDock" :size="15"/>底部面板<Check class="end" v-if="currentDock" :size="14"/></button>
                </div>
              </ElPopover>
              <template v-if="workbench && visibleEdit">
                <button class="icon" aria-label="切换终端" title="切换底部面板" :aria-pressed="!!currentDock" @click="toggleDock"><PanelToggleIcon side="bottom" :expanded="!!currentDock"/></button>
                <button class="icon" aria-label="切换应用文件" title="切换应用文件" :aria-pressed="s.appFiles" @click="s.appFiles=!s.appFiles"><PanelToggleIcon side="right" :expanded="s.appFiles"/></button>
              </template>
              <button v-if="s.tabs.length && !visibleEdit && !narrow && (!agent || visibleDirectory)" class="icon" title="显示编辑器" @click="s.directory=false;s.editOpen=true"><CodeXml :size="17"/></button>
              <button v-if="agent && split" class="icon" title="收起开发助手" @click="s.chatOpen=false;w.panel='edit'"><PanelToggleIcon side="left" expanded/></button>
              <button v-if="!visibleChat && !narrow" class="icon" title="打开开发助手" @click="showChat"><PanelToggleIcon :side="w.layout==='agent'?'left':'right'" :expanded="false"/></button>
              <button class="icon" aria-label="开发设置" title="开发设置" @click="dialog='开发设置'"><Settings :size="17"/></button>
            </div>
          </Teleport>
        </div>
        <div class="panes">
          <Chat v-show="visibleChat" ref="chat" :key="s.id" class="talk" :style="!narrow&&(split||directoryOnRight)?{flex:'0 0 '+chatWidth+'px'}:{}"/>
          <StudioDivider class="middle" v-if="!narrow&&split" label="调整会话宽度" @resize="resize"/>
          <StudioDivider v-if="!narrow&&visibleDirectory&&!visibleEdit&&visibleChat" label="调整工作目录宽度" @resize="resizeDirectory"/>
          <div id="development-sidebar" :class="{ 'side-panel':rightPanel }">
            <div v-show="rightPanel" id="development-actions" class="row panel-tools"></div>
            <div class="panel-body">
              <Directory v-if="visibleDirectory" :style="directoryOnRight?{flex:'1'}:{width:narrow?'100%':dirWidth+'px'}" @pick="pick" @chat="showChat" @close="toggleDirectory"/>
              <StudioDivider v-if="!narrow&&visibleDirectory&&visibleEdit" label="调整工作目录宽度" @resize="resizeDirectory"/>
              <Workspace :sidebar="rightPanel" ref="workspace" v-show="visibleEdit" :directory="visibleDirectory" @directory="toggleDirectory" :key="'editing'+s.id" class="stage" @pick="pick" @quote="quote" @chat="showChat"/>
            </div>
          </div>
        </div>
      </div>
    </div>
    <WorkbenchOptions v-if="workbench" v-model="appPanel" :workbench="workbench" @open="b.open"/>
    <VersionDialog v-if="target&&!isApp(target)" :key="target.id" ref="publication" :item="target"/>
    <ElDialog :model-value="!!dialog" @close="dialog=''" :title="dialog" align-center width="min(440px,94vw)" destroy-on-close>
      <div class="builder-ui preferences">
        <template v-if="dialog==='开发设置'">
          <label class="row">按 Enter 发送<ElSwitch v-model="w.enter" class="end"/></label>
          <p class="hint">Shift + Enter 换行，⌘ / Ctrl + Enter 发送。<br/>⌘ / Ctrl + E 切换布局，⌘ / Ctrl + J 切换底部面板。</p>
          <button class="minor" @click="w.listWidth=200;w.directoryWidth=248;w.chatWidth=0;w.appChatWidth=0;w.appFileWidth=0;w.dockHeight=168;w.listOpen=false;w.editorDirectoryOpen=true;dialog=''">恢复默认面板大小</button>
        </template>
        <template v-else-if="dialog==='选择开发对象'">
          <label class="row"><Search :size="16"/><input v-model="search" placeholder="搜索对象或类型" aria-label="搜索开发对象"></label>
          <button v-for="o in items" :key="o.id" class="row option" @click="select(o)"><ObjectIcon :kind="o.kind"/>{{ o.config.name }}<small class="end">{{ kinds[o.kind].title }}</small></button>
          <p class="muted" v-if="!items.length">没有匹配对象</p>
        </template>
        <template v-else-if="target && dialog">
          <b class="row"><ObjectIcon :kind="target.kind"/>{{ target.config.name }}</b>
          <button v-if="!isApp(target)" class="primary" @click="dialog='';publication?.open('创建版本')">创建版本</button>
          <p class="hint">载入版本会替换当前草稿，保存后生效。</p>
          <p v-if="!snapshots(target).length">尚未创建版本</p>
          <div v-for="v in snapshots(target)" :key="v.tag" class="row version">
            {{ v.tag }}<small>{{ activeTags(b.quality.channels,target).includes(v.tag)?'线上版本':wasLive(target,v)?'历史版本':'待发布' }}</small>
            <button class="link end" @click="restore(v.content)">载入草稿</button>
          </div>
        </template>
      </div>
    </ElDialog>
  </section>
</template>

<style scoped>
.smart-studio { overflow:hidden }
.work-area { display:flex; flex-direction:column; flex:1; min-width:0 }
.session-tools { display:flex; align-items:center; gap:2px }
.smart-studio .session-tools .icon,.smart-studio .panel-toggle { width:32px; height:32px; border-radius:7px }
.smart-studio .panel-toggle:hover { background:#f3f4f6; color:var(--ink) }
.desk,.panes { display:flex; flex:1; min-height:0; overflow:hidden }
.rail { flex:none }
.reverse .talk { order:3 }
.reverse .middle { order:2 }
.reverse .stage { order:1 }
#development-sidebar:not(.side-panel),.panel-body { display:contents }
.side-panel { display:flex; flex-direction:column; flex:1; min-width:0 }
.side-panel .panel-body { display:flex; flex:1; min-height:0 }
.panel-tools .buttons { flex-wrap:wrap; justify-content:flex-end }
.studio-tools,.panel-tools { container:tools / inline-size; min-height:44px; padding:6px 8px; flex:none; color:#637087 }
.smart-studio .buttons { gap:4px }
.buttons .minor,.buttons .primary { height:30px; padding:0 8px; border:none }
.buttons .minor { background:transparent }
.buttons .minor:hover,.buttons .icon[aria-pressed=true],.buttons .minor[aria-pressed=true] { color:var(--blue); background:var(--soft) }
.buttons i { width:1px; height:14px; background:var(--line); margin:0 4px }
.layout-options,.preferences { height:auto; gap:8px; font-size:13px; --accent:var(--blue) }
.layout-options button,.option,.version { padding:8px; border-radius:7px }
.layout-options button:hover,.option:hover { background:#f5f7fb }
.preferences { max-height:65vh; overflow:auto }
.mobile { height:40px; border-bottom:1px solid var(--line); flex:none; justify-content:space-evenly }
.mobile button { display:flex; align-items:center; font-size:12px; gap:4px; padding:6px; border-radius:6px }
.chosen { background:var(--soft); color:var(--blue) }
@container ide (max-width:380px) {
  .mobile { gap:1px!important }
  .mobile button { padding:5px 4px }
}
@container tools (max-width:760px) {
  .buttons .minor span:not(.layout-name),.buttons .primary span { display:none }
}
@container ide (max-width:460px) {
  .studio-tools { padding:2px 5px; min-height:36px }
}
@container tools (max-width:480px) {
  .buttons i,.switch-layout .layout-name { display:none }
  .smart-studio .buttons { gap:1px }
  .buttons .minor,.buttons .primary { padding:0 5px }
}
</style>
