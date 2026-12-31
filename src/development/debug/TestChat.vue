<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { Search, SlidersHorizontal, X } from 'lucide-vue-next'
import { ElMessageBox } from 'element-plus'
import PanelToggleIcon from '@/components/PanelToggleIcon.vue'
import ConversationHub from '@/portal/ConversationHub.vue'
import ConversationHeader from '@/business/components/ConversationHeader.vue'
import ConversationComposer from '@/business/components/ConversationComposer.vue'
import ConversationDirectorySelect from '@/business/components/ConversationDirectorySelect.vue'
import ConversationListRow from '@/business/components/ConversationListRow.vue'
import ConversationMessage from '@/business/components/ConversationMessage.vue'
import ConversationRightSidebar from '@/business/components/ConversationRightSidebar.vue'
import { sidebarGuide, type SidebarLayout } from '@/business/components/conversationSidebarLayout'
import type { ConversationAttachment } from '@/business/conversationAttachments'
import { usePlatformStore } from '@/business/stores/platform'
import { uid } from '../smart/objects'
import { log, useAppDebug, type ChatRecord, type Instance } from './store'

const {run}=defineProps<{run:Instance}>()
const platform=usePlatformStore()
const debug=useAppDebug()
const feed=ref<HTMLElement>()
const composer=ref<InstanceType<typeof ConversationComposer>>()
const sidebar=ref<SidebarLayout>({...sidebarGuide,open:false})
const attachments=ref<ConversationAttachment[]>([])
const ids=ref<string[]>([])
const query=ref('')
const searching=ref(false)
const newest=ref(true)
const models=computed(()=>[...new Set([run.app.config.model,...platform.availableComposerModels.map(m=>m.name)])])
const model=computed({get:()=>run.model||run.app.config.model,set:value=>run.model=value})
const directory=computed(()=>platform.resolveConversationDirectory(run.directory??{}))
const title=(chat:ChatRecord)=>chat.turns[0]?.input.slice(0,42)||'新建会话'
const current=computed<ChatRecord>(()=>({
  id:run.currentChat??run.id,turns:run.turns,input:run.input,model:run.model,directory:run.directory,
}))
const history=computed(()=>{
  const rows=[current.value,...run.history??[]].filter(chat=>chat.turns.length&&chat.turns.some(t=>
    (t.input+t.output).toLowerCase().includes(query.value.trim().toLowerCase())))
  rows.sort((a,b)=>(b.turns.at(-1)?.at||'').localeCompare(a.turns.at(-1)?.at||''))
  return newest.value?rows:rows.reverse()
})
function select(chat?:ChatRecord,discard=false){
  if(chat?.id===current.value.id)return
  const previous=current.value
  run.history=(run.history??[]).filter(t=>t.id!==chat?.id)
  if(!discard&&previous.turns.length)run.history.unshift(previous)
  run.currentChat=chat?.id??uid()
  run.turns=chat?.turns??[]
  run.input=chat?.input??''
  run.model=chat?.model
  run.directory=chat?.directory??{}
  attachments.value=[]
  ids.value=[]
  sidebar.value={...sidebarGuide,open:false}
  if(!chat)log(run,'控制台','新建会话',run.app.config.name)
  nextTick(()=>composer.value?.focus())
}
async function remove(chat:ChatRecord){
  try{await ElMessageBox.confirm('删除「'+title(chat)+'」的会话记录？','删除会话',{confirmButtonText:'删除',cancelButtonText:'取消'})}catch{return}
  if(chat.id===current.value.id)select(undefined,true)
  else run.history=run.history?.filter(t=>t.id!==chat.id)
}
function closeSidebar(e:KeyboardEvent){
  if(!sidebar.value.open||run.session.panel!=='collapsed')return
  sidebar.value.open=false
  e.stopPropagation()
}
function reference(id:string){
  if(!ids.value.includes(id))ids.value.push(id)
  composer.value?.focus()
}
function send(){
  const files=directory.value?.files.filter(f=>ids.value.includes(f.id))??[]
  debug.send(run,run.input,[...attachments.value,...files].map(f=>f.name))
  attachments.value=[]
  ids.value=[]
  composer.value?.closeReferences()
  composer.value?.focus()
}
watch(()=>run.directory,()=>ids.value=[])
watch(()=>[run.turns.length,run.currentChat],async()=>{
  await nextTick()
  if(feed.value)feed.value.scrollTop=feed.value.scrollHeight
},{immediate:true})
</script>

<template>
  <ConversationHub local-history @new-chat="select()">
    <template #tools>
      <button class="icon-button" aria-label="搜索会话" title="搜索会话" @click="searching=!searching;query=''"><Search :size="15"/></button>
      <el-dropdown trigger="click" @command="newest=$event==='new'">
        <button class="icon-button" aria-label="会话列表展示设置" title="视图选项"><SlidersHorizontal :size="15"/></button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item command="new" :disabled="newest">最新在前</el-dropdown-item>
            <el-dropdown-item command="old" :disabled="!newest">最早在前</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </template>
    <template #history="{close}">
      <div v-if="searching" class="search">
        <input v-model="query" aria-label="搜索会话内容" placeholder="搜索会话" @keydown.esc.stop="query='';searching=false"/>
        <button class="icon-button" aria-label="关闭搜索" @click="query='';searching=false"><X :size="14"/></button>
      </div>
      <nav class="history-nav" aria-label="历史会话">
        <p v-if="!history.length">{{query?'没有匹配的会话':'暂无历史会话'}}</p>
        <ConversationListRow v-for="item in history" :key="item.id" :name="title(item)" :active="item.id===current.id"
          trailing-status :menu-open="false" status-label="已完成" @open="select(item);close()" @menu="remove(item)"/>
      </nav>
    </template>
    <div class="shell-main">
      <div class="page-surface conversation-layout" @keydown.esc="closeSidebar" :class="{'has-sidebar':sidebar.open}">
        <div class="conversation-main">
          <ConversationHeader :title="run.turns.length?title(current):undefined" :directory="directory">
            <button v-if="!sidebar.open" class="icon-button" aria-label="展开右侧栏" title="展开右侧栏" @click="sidebar.open=true">
              <PanelToggleIcon side="right" :expanded="false"/>
            </button>
          </ConversationHeader>
          <div ref="feed" class="conversation-page conversation-surface" :class="run.turns.length?'with-thread':'is-new-chat'">
            <section v-if="!run.turns.length" class="welcome"><h1>有什么需要帮忙？</h1></section>
            <section v-else class="thread" role="log" aria-label="会话消息">
              <section v-for="(turn,i) in run.turns" :key="i" class="conversation-turn" aria-label="一次对话">
                <ConversationMessage user :text="turn.input" :created-at="turn.at">
                  <template #references><div v-if="turn.files.length" class="message-references"><span v-for="file in turn.files" :key="file">{{file}}</span></div></template>
                </ConversationMessage>
                <ConversationMessage :text="turn.output" :model="turn.model" :created-at="turn.at"/>
              </section>
            </section>
            <section class="composer-section" aria-label="会话操作">
              <div v-if="!run.turns.length" class="composer-bindings" role="group" aria-label="会话绑定">
                <ConversationDirectorySelect v-model="run.directory" :display="directory"/>
              </div>
              <ConversationComposer ref="composer" v-model="run.input" v-model:model-id="model" :model-choices="models"
                v-model:attachments="attachments" v-model:attached-ids="ids" :session-id="current.id"
                :directory="directory" :initial="!run.turns.length" temporary input-label="工作内容" permission="read-only" @send="send"/>
            </section>
          </div>
        </div>
        <ConversationRightSidebar v-show="sidebar.open" v-model:layout="sidebar" class="conversation-sidebar"
          :class="{expanded:sidebar.expanded}" :directory="directory" :expanded="!!sidebar.expanded"
          :overlay="!!sidebar.expanded" :can-save="false" can-reference :tasks="[]" @reference="reference"
          @close="sidebar.open=false" @expand="sidebar.expanded=!sidebar.expanded"/>
      </div>
    </div>
  </ConversationHub>
</template>

<style scoped>
@import '../../business/conversationSurface.css';
@import '../../business/conversationThread.css';
.icon-button { width:var(--conversation-action-size); height:var(--conversation-action-size); color:var(--muted) }
.history-nav { flex:1; min-height:0; overflow:auto; margin-top:10px }
.history-nav :deep(.history-title) { white-space:nowrap; overflow:hidden; text-overflow:ellipsis }
.history-nav p { margin:24px 0; text-align:center; color:var(--muted) }
.search { display:flex; align-items:center; margin-top:8px; border:1px solid var(--line); border-radius:7px }
.search input { flex:1; width:0; padding-inline:6px }
.conversation-layout { position:relative; display:grid; grid-template-columns:minmax(0,1fr); height:100%; min-height:0 }
.conversation-main { display:flex; flex-direction:column; min-width:0; min-height:0; container-type:inline-size }
.conversation-sidebar { min-height:0; border-inline-start:1px solid var(--line); background:var(--surface) }
.has-sidebar { grid-template-columns:minmax(0,1fr) minmax(300px,45%) }
.conversation-sidebar.expanded { position:absolute; inset:0; z-index:11 }
@container (max-width:780px){
  .has-sidebar { grid-template-columns:minmax(0,1fr) }
  .conversation-sidebar { position:absolute; inset:0; z-index:11 }
}
</style>
