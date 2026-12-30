<script setup lang="ts">
import PanelToggleIcon from '@/components/PanelToggleIcon.vue'
import NewConversationIcon from '@/components/NewConversationIcon.vue'
import { computed, nextTick, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { ElDropdown, ElDropdownItem, ElDropdownMenu, ElMessage } from 'element-plus'
import { ArrowUp, AtSign, ChevronDown, ChevronRight, Plus, X, Bot, ListChecks, MessageSquare, Bug, WandSparkles, Check, FileText, ArrowUpRight, Sparkles, CornerDownRight, Paperclip, Copy, Slash } from 'lucide-vue-next'
import { kinds, models, modes, type Kind, type Mode, type Turn } from './objects'
import { useBuilder } from './store'
import Mark from './Mark.vue'
const b=useBuilder()
const {s,w}=storeToRefs(b)
const quick=['agents','apps','flows','skills','tools'] as const
type Scene=typeof quick[number]
const examples:Record<Scene,string[]>={
  agents:[
    '创建采购问答智能体，根据采购制度解答审批和报销问题',
    '创建图纸复核智能体，按工艺标准检查尺寸和公差',
    '创建库存预警智能体，找出低于安全库存的物料',
    '创建合同审查智能体，提取付款条件并标注风险条款',
  ],
  apps:[
    '构建采购管理工作台，支持订单查询、供应商评估和采购审批',
    '构建设备运维工作台，跟踪报修进度和维修记录',
    '构建库存管理工作台，展示库存变化和缺料清单',
    '构建质量追溯工作台，按批次查询检验记录',
  ],
  flows:[
    '编排采购申请工作流，根据订单金额匹配审批人',
    '编排设备报修工作流，按故障类型分派工单',
    '编排来料检验工作流，不合格时通知供应商',
    '编排合同会签工作流，汇总法务和财务的意见',
  ],
  skills:[
    '开发合同摘要技能，提取双方责任和交付日期',
    '开发供应商评分技能，按交期和合格率计算得分',
    '开发图纸对比技能，列出两版图纸的尺寸差异',
    '开发会议纪要技能，整理待办事项和负责人',
  ],
  tools:[
    '开发订单跟踪工具，按订单号查询物流进度',
    '开发物料查询工具，根据编码获取规格和库存',
    '开发汇率换算工具，支持多币种采购报价',
    '开发工单查询工具，按设备编号返回维修记录',
  ],
}
const scene=ref<Scene>(quick.find(k=>k===s.value.intent) || 'agents')
const dragging=ref(false)
const modeIcons={Agent:Bot,Plan:ListChecks,Ask:MessageSquare,Debug:Bug}
const input=ref<HTMLTextAreaElement>()
const upload=ref<HTMLInputElement>()
const feed=ref<HTMLElement>()
const selected=ref(0)
const workbench=computed(()=>s.value.editOpen && !!b.agentWorkbench)
const empty=computed(()=>!s.value.turns.length)
const home=computed(()=>empty.value && !s.value.tab && !s.value.title)
const token=computed(()=>{
  const token=s.value.draft.match(/(?<![\w:/])([@/])([^@/\s]*)$/)
  return token?.[1]==='/'&&!b.directory.edit ? null : token
})
const canSend=computed(()=>token.value?.[2]!=='' && (!!s.value.draft.trim() || !!s.value.files.length))
const templateDraft=computed(()=>quick.some(k=>starter(k)===s.value.draft || examples[k].includes(s.value.draft)))
const choices=computed(()=>{
  const m=token.value
  if(!m) return []
  const options=m[1]==='@'?w.value.objects.map(o=>({key:o.id,label:o.config.name,desc:kinds[o.kind].title,action:()=>{
    if(!s.value.mentions.includes(o.id)) s.value.mentions.push(o.id)
  }})):(Object.keys(modes) as Mode[]).map(key=>({key,label:key,desc:modes[key],action:()=>s.value.mode=key}))
  return options.filter(o=>(o.label+o.desc).toLowerCase().includes(m[2].toLowerCase()))
})
function focus(){nextTick(()=>input.value?.focus())}
function mention(symbol='@'){
  const draft=token.value ? s.value.draft.slice(0,token.value.index).trimEnd() : s.value.draft.trimEnd()
  s.value.draft=draft+(draft?' ':'')+symbol
  focus()
}
function addFiles(files?:FileList|null) {
  if(!files?.length) return
  s.value.files.push(...files)
  focus()
}
function paste(e:ClipboardEvent) {
  if(!e.clipboardData?.files.length) return
  e.preventDefault()
  addFiles(e.clipboardData.files)
}
function add(command:string) {
  if(command==='files') upload.value?.click()
  else mention(command)
}
async function copyReply(text:string) {
  try { await navigator.clipboard.writeText(text); ElMessage.success('已复制回复') }
  catch { ElMessage.warning('无法访问剪贴板，请手动复制') }
}
function choose(index:number) {
  const option=choices.value[index]
  if(!option || !token.value) return
  s.value.draft=s.value.draft.slice(0,-token.value[0].length)
  option.action()
  focus()
}
function keydown(e:KeyboardEvent) {
  if(e.isComposing) return
  if(token.value && e.key==='Escape') { s.value.draft=s.value.draft.slice(0,-token.value[0].length); return }
  if(choices.value.length && ['ArrowDown','ArrowUp','Enter'].includes(e.key)) {
    e.preventDefault()
    if(e.key==='Enter') return choose(selected.value)
    selected.value=(selected.value+(e.key==='ArrowDown'?1:-1)+choices.value.length)%choices.value.length
    nextTick(()=>input.value?.parentElement?.querySelector('.match')?.scrollIntoView({block:'nearest'}))
  } else if(e.key==='Enter' && !e.shiftKey && (w.value.enter || e.metaKey || e.ctrlKey)) {
    e.preventDefault()
    if(canSend.value) b.send()
  }
}
function starter(k:Scene) {
  const text=kinds[k].action
  return '帮我'+text.slice(0,2)+'一个'+text.slice(2)
}
function suggest(text:string) {
  const t=s.value
  t.draft=t.draft.trim() && !templateDraft.value ? t.draft.trimEnd()+'\n'+text : text
  t.intent=scene.value
  if(t.mode==='Ask'||t.mode==='Debug') t.mode='Agent'
  focus()
}
function shortcut(k:Scene) {
  scene.value=k
  if(!s.value.draft.trim() || templateDraft.value) {
    suggest(starter(k))
    nextTick(()=>input.value?.setSelectionRange(6,6))
  } else focus()
}
function optimize() {
  if(templateDraft.value) s.value.draft=''
  s.value.intent=undefined
  s.value.mode='Agent'
  mention()
}
function drop(e:DragEvent) {
  dragging.value=false
  if(!e.dataTransfer?.files.length) return
  e.preventDefault()
  addFiles(e.dataTransfer.files)
}
function review(turn:Turn){
  if(turn.plan) { s.value.plan=turn.plan; b.open('plan') }
  if(turn.patch) { s.value.patch=turn.patch; b.open('diff') }
}
watch(()=>s.value.draft,text=>{
  selected.value=0
  if(s.value.intent && !text.includes(kinds[s.value.intent].title)) s.value.intent=undefined
})
watch(()=>[s.value.id,s.value.turns.length],()=>nextTick(()=>{if(feed.value) feed.value.scrollTop=feed.value.scrollHeight}),{immediate:true})
defineExpose({focus,mention})
</script>

<template>
  <section class="builder-chat" :class="{landing:home,blank:empty,workbench}" aria-label="AI 开发会话">
    <header v-if="w.layout==='editor' && !home" class="chat-head row">
      <Sparkles :size="16" color="var(--blue)"/>开发助手
      <div class="row end">
        <button class="icon" title="新建开发会话" @click="b.fresh"><NewConversationIcon :size="17"/></button>
        <button v-if="s.editOpen" class="icon" title="收起开发助手" @click="s.chatOpen=false;w.panel='edit'"><PanelToggleIcon side="right" expanded/></button>
      </div>
    </header>
    <div v-if="!empty" ref="feed" class="thread-log" role="log">
      <div v-for="(turn,i) in s.turns" :key="i" class="turn">
        <div v-if="turn.user" class="request">
          <small v-for="x in turn.context" :key="x">{{ x }}</small>{{ turn.user }}
        </div>
        <div class="row by"><Sparkles :size="15"/> 开发助手 <small v-if="turn.mode">{{ turn.mode }} · {{ turn.model }}</small>
          <button class="icon end" title="复制回复" aria-label="复制回复" @click="copyReply(turn.answer)"><Copy :size="14"/></button>
        </div>
        <p>{{ turn.answer }}</p>
        <RouterLink v-if="turn.destination" class="result row" :to="'/'+turn.destination">前往资源中心<ArrowUpRight :size="14"/></RouterLink>
        <button v-if="turn.plan || turn.patch" class="result row" @click="review(turn)">
          <FileText :size="17"/>{{ turn.plan?'开发方案':'修改差异' }}
          <small class="end">{{ turn.plan?(turn.plan.created.length?'已确认':'待确认'):turn.patch?.status }}</small><ChevronRight :size="14"/>
        </button>
        <div v-if="turn.objects" class="chips">
          <button v-for="id in turn.objects" :key="id" @click="b.open(id)">{{ b.find(id)?.config.name }}<ArrowUpRight :size="12"/></button>
        </div>
      </div>
    </div>
    <div class="chat-center">
      <h2 v-if="empty"><Mark v-if="home" class="hero-mark"/>{{ home||workbench?'今天想开发什么？':'有什么需要我帮忙？' }}</h2>
      <div v-if="home && b.directory.edit" class="quick-grid" role="group" aria-label="开发场景">
        <button v-for="k in quick" :key="k" :aria-label="kinds[k].action" :aria-pressed="scene===k" @click="shortcut(k)">
          <component :is="kinds[k].icon" :size="16"/><span><span class="verb">{{ kinds[k].action.slice(0,2) }}</span>{{ kinds[k].title }}</span>
        </button>
        <button aria-label="优化已有对象" @click="optimize"><WandSparkles :size="16"/><span>优化<span class="verb">已有</span>对象</span></button>
      </div>
      <p v-if="!b.directory.edit" class="hint">只读成员可通过 @ 查询空间内的应用和资源。</p>
      <div class="prompt-box" :class="{dragging}" @paste="paste" @drop="drop"
        @dragover="if($event.dataTransfer?.types.includes('Files')) { $event.preventDefault(); dragging=true }"
        @dragleave="dragging=false">
        <div v-if="dragging" class="drop-target"><Paperclip :size="18"/>松开添加附件</div>
        <div v-if="token" class="picker">
          <small>{{ token[1]==='@'?'引用工作空间对象':'切换开发模式' }}</small>
          <button v-for="(item,i) in choices" :key="item.key" :class="{match:selected===i}" @click="choose(i)">{{ item.label }}<small class="end">{{ item.desc }}</small></button>
          <p v-if="!choices.length">无匹配结果</p>
        </div>
        <div class="chips" v-if="s.files.length || s.mentions.length || s.selection">
          <button v-for="id in s.mentions" :key="id" @click="s.mentions=s.mentions.filter(x=>x!==id)">@{{ b.find(id)?.config.name }}<X :size="12"/></button>
          <button v-for="(file,i) in s.files" :key="i" :aria-label="'移除附件 '+file.name" @click="s.files.splice(i,1)"><Paperclip :size="13"/>{{ file.name }}<X :size="12"/></button>
          <button v-if="s.selection" @click="s.selection=''">{{ s.selection.slice(0,28) }}<X :size="12"/></button>
        </div>
        <textarea ref="input" v-model="s.draft" aria-label="开发需求" rows="2" @keydown="keydown"
          :placeholder="!b.directory.edit?'输入 @ 引用对象，查询配置与用途':home||empty?'描述你的开发需求，输入 @ 引用已有对象，/ 切换模式':'继续描述需求，@ 引用对象，/ 切换模式'"/>
        <div class="row tools">
          <input hidden type="file" multiple ref="upload" @change="addFiles(upload?.files); if(upload) upload.value=''">
          <ElDropdown trigger="click" placement="top-start" @command="add">
            <button class="icon add" title="添加文件或指令" aria-label="添加文件或指令"><Plus :size="20"/></button>
            <template #dropdown><ElDropdownMenu>
              <ElDropdownItem command="files" :icon="Paperclip">添加附件</ElDropdownItem>
              <ElDropdownItem command="@" :icon="AtSign">引用对象</ElDropdownItem>
              <ElDropdownItem v-if="b.directory.edit" command="/" :icon="Slash" divided>切换模式</ElDropdownItem>
            </ElDropdownMenu></template>
          </ElDropdown>
          <ElDropdown v-if="b.directory.edit" trigger="click" placement="top-start" @command="(mode:Mode)=>s.mode=mode">
            <button class="row mode-pick" aria-label="开发模式"><component :is="modeIcons[s.mode]" :size="16"/>{{ s.mode }}<ChevronDown :size="13"/></button>
            <template #dropdown><ElDropdownMenu>
              <ElDropdownItem v-for="(desc,k) in modes" :key="k" :command="k" :icon="modeIcons[k]">{{ k }}　{{ desc }}<Check v-if="s.mode===k" :size="13"/></ElDropdownItem>
            </ElDropdownMenu></template>
          </ElDropdown>
          <ElDropdown class="end model" trigger="click" placement="top-end" @command="(name:string)=>s.model=name">
            <button class="row" aria-label="选择开发模型"><span>{{ s.model }}</span><ChevronDown :size="13"/></button>
            <template #dropdown><ElDropdownMenu>
              <ElDropdownItem v-for="name in models" :key="name" :command="name">{{ name }}<Check v-if="name===s.model" :size="14"/></ElDropdownItem>
            </ElDropdownMenu></template>
          </ElDropdown>
          <button class="go" aria-label="发送开发需求" :disabled="!canSend" @click="b.send"><ArrowUp :size="19"/></button>
        </div>
      </div>
      <div v-if="home && b.directory.edit" class="examples" role="group" aria-label="需求示例" :inert="!!token">
        <button v-for="text in examples[scene]" :key="text" @click="suggest(text)">
          <CornerDownRight :size="15"/><span>{{ text }}</span><ArrowUpRight class="end" :size="15"/>
        </button>
      </div>
    </div>
  </section>
</template>
<style scoped>
.builder-chat { display:flex; flex-direction:column; min-width:0; min-height:0; flex:1; container-type:inline-size; background:#fff; overflow:auto }
.chat-center { padding:12px 16px 18px; width:min(100%,820px); margin:0 auto }
.blank .chat-center { margin:auto }
.workbench.blank h2 { font-size:22px; font-weight:630; margin-bottom:14px }
.workbench.blank .chat-center { padding-inline:clamp(12px,7cqw,30px) }
.landing .chat-center { padding:32px clamp(20px,4cqw,42px) clamp(48px,9vh,100px); width:min(100%,872px) }
h2 { display:flex; align-items:center; justify-content:center; gap:12px; font-size:18px; font-weight:570; margin:0 0 20px }
.landing h2 { justify-content:flex-start; font-size:28px; font-weight:630; letter-spacing:.2px; margin-bottom:clamp(30px,6vh,62px) }
.hero-mark { width:65px; height:48px; margin-left:-9px }
.quick-grid { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:15px }
.quick-grid button { display:flex; align-items:center; gap:6px; min-height:36px; padding:0 13px; border-radius:20px; font-size:13px; color:#394355; background:#f4f6fa }
.quick-grid button:hover { background:#ebeff6 }
.quick-grid button[aria-pressed=true] { background:var(--soft); color:var(--blue); font-weight:550 }
.prompt-box { position:relative; padding:9px; border:1px solid #dbe1eb; border-radius:18px; background:white; box-shadow:0 3px 12px #21396608 }
.landing .prompt-box { padding:13px 12px 11px; border-color:#d4deef; box-shadow:0 4px 19px #223d7210,0 1px 4px #223d7205 }
.prompt-box:focus-within,.prompt-box.dragging { border-color:#799bff; box-shadow:0 3px 16px #4164ef14 }
.drop-target { position:absolute; inset:0; display:flex; justify-content:center; align-items:center; gap:8px; border-radius:inherit; background:#f1f5fffa; color:var(--blue); z-index:3 }
.prompt-box .chips { max-height:min(22dvh,160px); overflow:auto; margin:0 0 6px }
.prompt-box textarea { field-sizing:content; height:auto; min-height:46px; max-height:min(30dvh,300px); padding:4px 7px; font-size:14px; line-height:24px }
.landing textarea { font-size:15px; min-height:76px }
.tools { margin-top:8px; gap:5px }
.tools .add { color:#445066; width:32px; height:32px; border-radius:50%; background:#f4f6fa }
.tools .add:hover { background:var(--soft); color:var(--blue) }
.tools .row { padding:6px; font-size:13px; color:#495771; white-space:nowrap; border-radius:7px; gap:6px; min-width:0 }
.tools .row:hover { background:#f4f7fc }
.tools .mode-pick svg:first-child { color:var(--blue) }
.model { min-width:0 }
.model span { text-overflow:ellipsis; overflow:hidden }
.go { width:34px; height:34px; flex:none; border-radius:50%; display:grid; place-items:center; color:white; background:var(--blue); margin-left:3px }
.go:hover:enabled { background:#244ad8 }
.go:disabled { background:#dce2ec }
.examples { margin-top:24px; display:grid; gap:3px }
.examples[inert] { visibility:hidden }
.examples button { display:flex; gap:11px; align-items:center; text-align:left; padding:10px 13px; line-height:22px; border-radius:9px; color:#45516a }
.examples svg { color:#97a3b9 }
.examples .end { opacity:0 }
.examples button:is(:hover,:focus-visible) { background:#f6f8fc; color:var(--blue) }
.examples button:is(:hover,:focus-visible) svg { opacity:1; color:inherit }
.picker { position:absolute; bottom:calc(100% + 5px); left:0; width:min(310px,100%); max-height:min(25vh,210px); overflow:auto; padding:8px; z-index:2; background:white; box-shadow:0 6px 24px #2034681c; border-radius:12px; border:1px solid var(--line) }
.landing .picker { top:calc(100% + 6px); bottom:auto }
.picker small { padding:6px; display:block }
.picker button { width:100%; display:flex; align-items:center; padding:3px 8px; border-radius:6px; font-size:13px; text-align:left; overflow-wrap:anywhere }
.picker button small { flex:none }
.picker button:hover,.match { background:var(--soft); color:var(--blue) }
.chat-head { height:44px; padding:0 8px; font-size:13px; font-weight:550; border-bottom:1px solid var(--line); flex:none }
.thread-log { flex:1; overflow:auto; min-height:120px; padding:22px 18px; width:min(100%,820px); margin:0 auto; overscroll-behavior:contain }
.turn { margin-bottom:24px; line-height:1.75; overflow-wrap:anywhere; white-space:pre-wrap }
.request { margin:0 0 20px auto; background:#f2f5fa; padding:10px 14px; border-radius:16px 16px 4px 16px; width:fit-content; max-width:88% }
.request small { display:block }
.by { font-size:13px; font-weight:570; margin-bottom:7px; color:#344782 }
.by svg { color:var(--blue) }
.by small { font-weight:400 }
.result { width:100%; margin-top:12px; border:1px solid #d6e1ff; background:#f7f9ff; border-radius:10px; color:var(--blue); padding:12px }
.chips { display:flex; gap:5px; flex-wrap:wrap; margin:8px 0 }
.chips button { display:flex; align-items:center; max-width:100%; overflow-wrap:anywhere; gap:4px; border-radius:6px; font-size:12px; padding:4px 8px; background:#f1f5fe; color:#385ea8 }
@container (max-width:835px) {
  .quick-grid button { padding:0 11px }
  .quick-grid .verb { display:none }
}
@container (max-width:610px) {
  .landing .chat-center { padding:22px 20px 38px }
  .quick-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:7px }
  .quick-grid button { justify-content:center; padding:0 3px }
  .landing h2 { font-size:24px; margin-bottom:26px; gap:7px }
  .hero-mark { width:55px; height:41px }
  .examples { margin-top:15px }
  .examples button { padding:8px 4px; font-size:13px; gap:7px }
  .examples .end { display:none }
}
@container (max-width:408px) {
  .chat-center { padding-inline:12px }
  .landing .prompt-box,.prompt-box { padding:9px }
  .mode-pick svg:first-child { display:none }
  .tools .row { font-size:12px; gap:2px; padding:4px }
  .tools .add,.go { width:29px; height:29px }
  .thread-log { padding:14px 12px }
}
@media(pointer:coarse) { .prompt-box textarea { font-size:16px } }
</style>
