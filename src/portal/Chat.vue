<script setup lang="ts">
import { computed,ref,nextTick,watch } from 'vue'
import { ElDialog,ElPopover } from 'element-plus'
import { ArrowUp, ChevronDown, Check, X, FileText, Library, Plus, Paperclip, FolderOpen, ArrowUpRight, Sparkles, LockKeyhole, Search, RefreshCw } from 'lucide-vue-next'
import { cancelPending,usePortal,type Chat,type Turn,type BoardSession,type Capability } from './store'
import { type Board,type Agent } from './catalog'
import Tile from './Tile.vue'

const props=defineProps<{chat:Chat;board:Board;session:BoardSession
  runtime?:{ agents:Agent[]; capabilities:Capability[]; description:string; submit:()=>void }
}>()
const b=usePortal()
const editor=ref<HTMLTextAreaElement>()
const upload=ref<HTMLInputElement>()
const feed=ref<HTMLElement>()
const picking=ref(false)
const resources=ref(false)
const attach=ref(false)
const files=ref(false)
const query=ref('')
const agents=computed(()=>props.runtime?.agents??b.allAgents)
function findAgent(id:string){
  return props.runtime?props.runtime.agents.find(a=>a.id===id)??props.runtime.agents[0]:b.findAgent(id)
}
const agent=computed(()=>findAgent(props.chat.agent))
const row=computed(()=>b.current(props.board,props.session))
const options=computed(()=>props.runtime?.capabilities??b.available(props.chat,props.board,props.session))
const enabled=computed(()=>options.value.filter(i=>!i.reason))
const selection=computed(()=>enabled.value.find(i=>i.id===props.chat.selected))
const groups=computed(()=>['当前工作台','Agent 自带','资源中心','本次会话'].map(source=>({source,items:options.value.filter(i=>i.source===source)})).filter(g=>g.items.length))
const filtered=computed(()=>agents.value.filter(a=>a.name.toLowerCase().includes(query.value.toLowerCase())))
function focus(){nextTick(()=>editor.value?.focus())}
function setAgent(id:string) {
  if(props.chat.agent!==id)cancelPending(props.chat)
  props.chat.agent=id
  props.chat.selected=''
  picking.value=false
  focus()
}
function pickFile(){
  files.value=true
  attach.value=false
  void import('./migration').then(m=>m.connectDirectories(b))
}
function addFile(name:string){
  if(!props.chat.attachments.includes(name))props.chat.attachments.push(name)
  files.value=false
  focus()
}
function localFiles(){
  for(const file of upload.value?.files||[])addFile(file.name)
  if(upload.value)upload.value.value=''
}
function submit(){
  if(props.runtime)props.runtime.submit()
  else b.send(props.chat, props.board,props.session)
  focus()
}
function confirm(turn:Turn){
  const action=turn.action
  if(action?.state==='待确认')b.finish(props.board,action.id,turn,props.session)
}
function boardAction(id:'read'|'write') {
  props.chat.selected=id
  props.chat.draft=props.board[id]
  submit()
}
function useResource(id:string){
  if(id.startsWith('file:'))return
  props.chat.selected=props.chat.selected===id?'':id
  resources.value=false
  focus()
}
watch(()=>[props.chat.turns.length,props.chat],()=>nextTick(()=>{ if(feed.value)feed.value.scrollTop=feed.value.scrollHeight }),{immediate:true})
watch(()=>row.value?.id,()=>{props.chat.selected=''})
watch(selection,selected=>{if(!selected)props.chat.selected=''})
</script>
<template>
  <section class="conversation embedded">
    <header v-if="row" class="context">
      <div class="line"><Tile :item="board" :size="27"/><b class="ellipsis">{{ row.id }} · {{ row.name }}</b></div>
      <p class="quiet">已接入{{ board.name }}的 {{ options.filter(x=>x.source==='当前工作台').length }} 个工具及当前{{ board.noun }}上下文</p>
      <div v-if="chat.turns.length" class="line context-tools">
        <button class="p-link" @click="boardAction('read')">{{ board.read }}</button>
        <span v-if="row.done" class="pill ok">{{ board.done }}</span>
        <button v-else class="p-link" @click="boardAction('write')">{{ board.write }}</button>
      </div>
    </header>
    <div ref="feed" class="log" role="log">
      <section v-if="!chat.turns.length" class="board-start">
        <Tile :item="agent" :size="35"/>
        <h3>{{ agent.name }}</h3>
        <p>{{ runtime?.description || '我可以帮你查看当前'+board.noun+'，也可以在你确认后更新记录。' }}</p>
        <button class="p-btn" @click="boardAction('read')">{{ board.read }}<ArrowUpRight :size="14"/></button>
        <button v-if="!row?.done" class="p-btn" @click="boardAction('write')">{{ board.write }}<ArrowUpRight :size="14"/></button>
      </section>
      <div v-for="(turn,i) in chat.turns" :key="i" class="turn">
        <div class="bubble"><small v-if="turn.context">{{ turn.context }}</small>{{ turn.prompt }}</div>
        <b class="line"><Tile :item="findAgent(turn.agent)" :size="28"/>{{ findAgent(turn.agent).name }} <small>模拟回复</small></b>
        <p>{{ turn.reply }}</p>
        <div v-if="turn.action" class="line action">
          <template v-if="turn.action.state==='待确认'">
            <button class="p-btn" @click="turn.action.state='已取消'">取消</button>
            <button class="p-btn blue" @click="confirm(turn)">确认{{ turn.action.label }}</button>
          </template>
          <small v-else>{{ turn.action.state }} · {{ turn.action.label }}</small>
        </div>
        <small v-if="turn.used.length">本轮资源 · {{ turn.used.join('、') }}</small>
      </div>
    </div>
    <div class="compose-area">
      <form class="compose" @submit.prevent="submit">
        <div v-if="chat.attachments.length||selection" class="line chips">
          <button type="button" v-if="selection" @click="chat.selected=''"><Sparkles :size="13"/>{{ selection.name }}<X :size="12"/></button>
          <button type="button" v-for="(name,i) in chat.attachments" :key="name" @click="chat.attachments.splice(i,1)"><Paperclip :size="13"/><span class="ellipsis">{{ name }}</span><X :size="12"/></button>
        </div>
        <textarea ref="editor" v-model="chat.draft" aria-label="消息内容" rows="3" :placeholder="'询问当前'+board.noun+'，或描述要执行的操作…'"
          @keydown.enter="e=>{if(!e.isComposing&&!e.shiftKey){e.preventDefault();submit()}}"/>
        <div class="line composer-tools">
          <input hidden type="file" multiple ref="upload" @change="localFiles">
          <ElPopover v-model:visible="attach" trigger="click" :width="184" placement="top-start" :show-arrow="false">
            <template #reference><button type="button" class="p-icon add" title="添加附件" aria-label="添加附件"><Plus :size="18"/></button></template>
            <div class="portal-popup">
              <button class="line pop-action" @click="attach=false;upload?.click()"><Paperclip :size="16"/>本地文件</button>
              <button v-if="!runtime" class="line pop-action" @click="pickFile()"><FolderOpen :size="16"/>引用工作空间文件</button>
            </div>
          </ElPopover>
          <ElPopover v-model:visible="picking" trigger="click" width="min(370px,94vw)" placement="top-start" :show-arrow="false" @show="query=''">
            <template #reference>
              <button type="button" class="line picker-btn" aria-label="选择 Agent" :title="agent.name"><component :is="agent.icon" :color="agent.color" :size="16"/><span class="ellipsis">{{ agent.name }}</span><ChevronDown :size="13"/></button>
            </template>
            <div class="portal-popup agent-picker">
              <label class="p-search"><Search :size="15"/><input type="search" v-model="query" placeholder="搜索 Agent" aria-label="搜索 Agent"/></label>
              <div class="pop-scroll">
                <div v-for="a in filtered" :key="a.id" class="line pick-row" :class="{active:agent.id===a.id}">
                  <button class="line select-agent" @click="setAgent(a.id)" :aria-label="'使用'+a.name"><Tile :item="a" :size="30"/>{{ a.name }}<Check v-if="agent.id===a.id" :size="14"/></button>
                </div>
                <p class="quiet" v-if="!filtered.length">没有匹配的 Agent</p>
              </div>
              <button class="line pop-action" @click="setAgent(board.agent)"><RefreshCw :size="14"/>恢复工作台默认 Agent</button>
            </div>
          </ElPopover>
          <ElPopover v-model:visible="resources" trigger="click" width="min(365px,94vw)" placement="top-end" :show-arrow="false">
            <template #reference>
              <button type="button" class="line picker-btn resources" aria-label="可用资源" title="查看可用资源">
                <Library :size="16"/><span>可用资源</span><b>{{ enabled.length }}</b><ChevronDown :size="13"/>
              </button>
            </template>
            <div class="portal-popup">
              <header class="line pop-head"><strong>可用资源</strong></header>
              <div class="pop-scroll sources">
                <section v-for="g in groups" :key="g.source">
                  <small>{{ g.source }}</small>
                  <button v-for="option in g.items" :key="option.id" class="line pop-action" :class="{active:selection?.id===option.id}" :disabled="!!option.reason||option.id.startsWith('file:')" @click="useResource(option.id)">
                    <span class="ellipsis">{{ option.name }}</span><Check v-if="selection?.id===option.id" :size="14"/>
                    <small class="line right"><LockKeyhole v-if="option.reason" :size="12"/>{{ option.reason||option.desc }}</small>
                  </button>
                </section>
              </div>
              <small>按需使用，也可点击资源指定本轮使用。</small>
            </div>
          </ElPopover>
          <button type="submit" class="go right" :disabled="!chat.draft.trim()&&!chat.attachments.length&&!selection" aria-label="发送"><ArrowUp :size="20"/></button>
        </div>
      </form>
    </div>
    <ElDialog v-model="files" title="引用工作空间文件" width="min(450px,94vw)" align-center append-to-body>
      <div class="portal-popup pop-scroll">
        <RouterLink class="line pop-action" to="/files"><FolderOpen :size="15"/>文件管理与共享空间<ArrowUpRight :size="14"/></RouterLink>
        <button v-for="f in b.files" :key="f.name" class="line pop-action" @click="addFile(f.name)"><FileText :size="15"/><span class="ellipsis">{{ f.name }}</span><small class="right">{{ f.area }}</small></button>
      </div>
    </ElDialog>
  </section>
</template>
<style scoped>
.conversation { display:flex; flex-direction:column; height:100%; min-width:0; container-type:inline-size }
.compose-area { width:min(calc(100% - 64px),748px); margin:0 auto }
.compose { background:linear-gradient(white,white) padding-box,linear-gradient(115deg,#9cbeff,#b8b7ff 70%,#ddd9ff) border-box; border:1.3px solid transparent; box-shadow:0 9px 30px #4066ca10,0 3px 8px #3359c006; padding:16px 17px 14px; border-radius:20px }
.compose:focus-within { border-color:#7499ff; box-shadow:0 5px 23px #325ff31c }
.compose textarea { padding:4px 5px; height:72px }
.composer-tools { gap:7px }
.composer-tools button { height:34px }
.add,.picker-btn { background:#f5f7fb; color:#495873; border-radius:9px; font-size:13px }
.add { width:34px }
.picker-btn { padding:0 10px; gap:6px; white-space:nowrap }
.picker-btn:hover,.picker-btn[aria-expanded=true] { background:var(--soft); color:var(--blue) }
.resources b { font-size:12px; font-weight:550; background:#e4ebff; color:#3562dd; padding:1px 5px; border-radius:6px }
.go { display:grid; place-items:center; flex:none; border-radius:50%; width:35px; color:white; background:var(--blue) }
.go:disabled { opacity:1!important; background:#b6c8ff }
.log { flex:1; overflow:auto; min-height:120px; overscroll-behavior:contain; padding:20px max(16px,calc((100% - 728px)/2)) }
.turn { line-height:1.75; white-space:pre-wrap; overflow-wrap:anywhere; margin:0 0 28px }
.turn p { margin:10px 0; font-size:15px }
.turn b { font-weight:560 }
.turn b small { font-weight:400 }
.bubble { width:fit-content; max-width:85%; margin:0 0 22px auto; padding:11px 16px; background:#f0f4fb; border-radius:15px 15px 3px 15px }
.bubble small { display:block; margin-bottom:3px }
.chips { flex-wrap:wrap; margin-bottom:8px }
.chips button { overflow-wrap:anywhere; max-width:100%; display:flex; align-items:center; gap:6px; padding:5px 8px; font-size:12px; background:#edf3ff; border-radius:6px; color:#3158ab }
.context { padding:14px 18px; border-bottom:1px solid var(--line); background:#fbfcff }
.context-tools { margin-top:10px; gap:16px }
.context p { font-size:12px; margin-top:4px }
.board-start { padding:18px 0; line-height:1.75 }
.board-start h3 { margin:9px 0 }
.board-start p { color:#5c6980; margin-bottom:15px }
.board-start button { margin:0 7px 7px 0 }
.embedded .compose-area { width:calc(100% - 24px); margin-bottom:12px }
.embedded .compose { border-radius:15px; box-shadow:none }
.pop-scroll { max-height:min(44vh,360px); overflow:auto; padding:5px 0; overscroll-behavior:contain }
.pop-action,.pick-row { width:100%; padding:9px 8px; border-radius:7px; font-size:13px; color:#39465d }
.pop-action:enabled:hover,.pick-row:hover,a.pop-action:hover,.active { background:#f0f4ff; color:var(--blue) }
.pick-row { padding:2px 6px; gap:5px }
.select-agent { flex:1; height:43px; text-align:left }
.pop-head { padding:3px 7px 10px; border-bottom:1px solid var(--line) }
.sources section>small { display:block; padding:8px; font-weight:560 }
.sources section+section { border-top:1px solid var(--line); margin-top:3px }
.sources { border-bottom:1px solid var(--line);margin-bottom:10px }
@container(max-width:570px){
 .compose-area { width:calc(100% - 32px) }
 .compose { padding:12px }
 .picker-btn { padding:0 7px }
 .composer-tools { gap:5px }

 .composer-tools .picker-btn:not(.resources) { max-width:145px }
}
@container(max-width:393px){
 .composer-tools .resources>span { display:none }
}
@container(max-width:365px){
 .compose { padding:8px }
 .composer-tools { gap:3px }
 .composer-tools .picker-btn:not(.resources) { max-width:127px }
 .composer-tools .resources svg:last-child { display:none }
 .suggestions button { padding:0 8px }
}
</style>
