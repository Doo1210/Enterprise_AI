<script setup lang="ts">
import PanelToggleIcon from '@/components/PanelToggleIcon.vue'
import NewConversationIcon from '@/components/NewConversationIcon.vue'
import { ElPopover } from 'element-plus'
import { computed, nextTick, ref, watch } from 'vue'
import { ArrowDown, AtSign, Bot, Bug, Check, ChevronRight, ListChecks, FileJson, History, MessageSquare, Paperclip, LoaderCircle, X } from 'lucide-vue-next'
import { ElMessage } from 'element-plus'
import StudioThreads from './StudioThreads.vue'
import ConversationComposer from './ConversationComposer.vue'
import ConversationMessage from './ConversationMessage.vue'
import { codingDiff, codingFileName, type CodingReference } from '@/development/stores/codingWorkbench'
import {
  closeThread, createThread, displayPath, emptyThread, propose, selectThread, stopThread, useDevelopmentStore,
  threadName, threadPending, proposalStatus, type Thread, type ThreadAction, type ChatMode,
  type Message, type Project, type Proposal, type StudioSettings,
} from '@/development/stores/development'

const props = defineProps<{ project: Project; settings: StudioSettings; narrow: boolean; issues: { path: string; reason: string }[] }>()
const emit = defineEmits<{ review: [proposal: Proposal]; resolve: [proposal: Proposal, action: 'accepted' | 'dismissed' | 'undone']; action: [command: ThreadAction, id: number]; close: []; dock: [tab: '终端' | '问题' | '输出']; file: [path: string, line: number] }>()
const modes = {
  Agent: { icon: Bot, label: '自主开发', description: '生成可审查的修改' },
  Plan: { icon: ListChecks, label: '计划模式', description: '先制定计划，确认后执行' },
  Ask: { icon: MessageSquare, label: '只读问答', description: '阅读和解释代码' },
  Debug: { icon: Bug, label: '调试模式', description: '检查配置和构建问题' },
}
const tabs = ref<HTMLElement>()
const picker = ref<InstanceType<typeof StudioThreads>>()
const trigger = ref<HTMLButtonElement>()
const popover = ref<{ hide: () => void }>()
const thread = computed(() => props.project.threads[props.project.currentThread])
const prompt = ref<InstanceType<typeof ConversationComposer>>()
const log = ref<HTMLElement>()
const following = ref(true)
const hasMessages = computed(() => !!(thread.value.messages.length || thread.value.running))
const studio = useDevelopmentStore()
const issue = computed(() => studio.canAccess(props.project) ? '' : '当前应用已不可用。')
function setMode(mode: ChatMode) {
  if (thread.value.running) return
  thread.value.mode = mode
  focus()
}
const commands = computed(() => thread.value.running ? [] : [
  { id: 'project', group: '添加' as const, icon: AtSign, label: '应用引用', description: '引用文件、终端或问题', action: () => prompt.value?.startMention() },
  ...(Object.keys(modes) as ChatMode[]).map(mode => ({
    ...modes[mode], id: mode.toLowerCase(), group: '指令' as const,
    selected: mode === thread.value.mode, action: () => setMode(mode),
  })),
])
const refs = computed(() => {
  const { project, issues } = props
  if (!studio.canAccess(project)) return []
  const files = Object.entries(project.source).map(([name, text]) => ({ id: 'source:' + name, name, text }))
  return [
    ...files.sort((a, b) => Number(b.name === project.active) - Number(a.name === project.active)),
    { id: 'studio:terminal', name: '终端输出', text: project.terminal.join('\n') },
    { id: 'studio:issues', name: '应用问题', text: issues.map(i => i.path + ' · ' + i.reason).join('\n') || '暂无问题' },
    { id: 'studio:output', name: '构建输出', text: project.output.join('\n') || '暂无输出' },
  ]
})
function openReference(id: string) {
  const item = refs.value.find(r => r.id === id)
  if (!item) return ElMessage.info('该引用已不可用')
  if (id === 'studio:terminal') return emit('dock', '终端')
  if (id === 'studio:issues') return emit('dock', '问题')
  if (id === 'studio:output') return emit('dock', '输出')
emit('file', item.name, 1)
}
function latest() {
  following.value = true
  if (log.value) log.value.scrollTop = log.value.scrollHeight
}
function onScroll() {
  const el = log.value
  if (el) following.value = el.scrollHeight - el.clientHeight - el.scrollTop < 40
}
watch([log, thread, () => thread.value.messages.length, () => thread.value.running], ([, t], [, old]) => {
  if (t !== old || following.value) latest()
}, { flush: 'post' })
const turns = computed(() => thread.value.running ? [...thread.value.messages, thread.value.running] : thread.value.messages)
const compactDiff = (proposal: Proposal) => codingDiff(proposal.before, proposal.after).filter(line => line.kind !== 'same')
function manageThread(command: ThreadAction, id: number) {
  popover.value?.hide()
  emit('action', command, id)
}
function attach(context: CodingReference) {
  if (thread.value.running) return ElMessage.info('请等待本轮处理完成后再添加代码选区。')
  thread.value.context = context
  thread.value.updated = Date.now()
  prompt.value?.focus()
}
function focus() {
  void nextTick(() => prompt.value?.focus())
}
defineExpose({ attach, focus, search: () => trigger.value?.click() })
function scrollToTab() {
  tabs.value?.querySelector('.selected')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
function scrollTabs(event: WheelEvent) {
  const el = tabs.value
  if (!el || !event.deltaY || el.scrollWidth <= el.clientWidth) return
  event.preventDefault()
  el.scrollLeft += event.deltaY
}
function activate(id?: number) {
  popover.value?.hide()
  if (id === undefined) createThread(props.project)
  else selectThread(props.project, id)
  focus()
}
watch([thread, tabs], scrollToTab, { flush: 'post' })
watch(() => threadName(thread.value), scrollToTab, { flush: 'post' })

function send(plan?: Message) {
  const t = thread.value
  if (t.running) {
    if (!t.input.trim() || plan) return
    t.queue.push(t.input.trim())
    t.input = ''
    return
  }
  if (issue.value) return ElMessage.warning(issue.value)
  const request = (plan?.plan?.request ?? t.input).trim()
  if (!request && !t.attachments.length) return
  const references = plan?.references ?? refs.value.filter(item => t.attachedIds.includes(item.id))
  if (!plan && references.length < t.attachedIds.length) {
    t.attachedIds = references.map(item => item.id)
    return ElMessage.warning('应用引用已变化，请核对后重新发送。')
  }
  const mode = plan ? 'Agent' : t.mode
  const first = refs.value.find(item => item.id === references[0]?.id)
  const context = plan ? plan.reference : t.context
  const primary = context ?? (first
    ? { path: first.name, text: first.text, start: 1, end: first.text.split('\n').length } : undefined)
  const message: Message = {
    request: plan ? '执行计划' : request, answer: '', mode, model: t.model || '代码开发模型（个人）',
    createdAt: new Date().toISOString(), reference: context,
    references: references.map(({ name, id }) => ({ name, id })), attachments: plan ? [] : t.attachments,
  }
  t.unread = false
  following.value = true
  if (!plan) {
    t.input = ''
    t.context = undefined
    t.attachedIds = []
    t.attachments = []
  }
  run(t, message, primary, plan)
}

// 结果和排队消息始终写回发起请求的会话。
function run(t: Thread, message: Message, primary?: CodingReference, plan?: Message) {
  const { project } = props
  t.running = message
  const token = t.running
  t.updated = Date.now()
  const before = project.source[displayPath]
  const pending = threadPending(t)
  const base = pending && pending.before === before ? pending.after : before
  const request = plan?.plan?.request ?? message.request
  const mode = message.mode
  window.setTimeout(() => {
    if (t.running !== token || t.archivedAt || !project.threads.includes(t)) return
    if (!studio.canAccess(project)) return stopThread(t)
    let reply: Message
    if (!request) {
      reply = { request, answer: '已收到附件。可以补充希望修改的功能或需要分析的问题。' }
    } else if (mode === 'Debug') {
      const issues = props.issues
      reply = { request, answer: issues.length ? issues.map(i => i.path + ' · ' + i.reason).join('\n')
        : '清单、入口和显示配置检查通过。可以点击「运行并调试」，结合调试日志检查实际效果。' }
    } else if (mode === 'Ask') {
      reply = propose('分析 ' + request, before, primary, project)
    } else {
      reply = propose(request, base, primary, project)
      if (mode === 'Plan' && reply.proposal) {
        reply = { request, answer: '1. 读取 `src/display.json`，检查现有配置。\n2. ' + reply.answer
          + '\n3. 生成代码差异，确认后运行并调试。', plan: { request, executed: false } }
      }
      if (plan?.plan) plan.plan.executed = true
    }
    if (reply.proposal && pending && pending.status === 'pending') {
      pending.status = 'dismissed'
      reply.proposal.before = before
      if (project.review === pending) project.review = reply.proposal
    }
    t.messages.push({ ...message, answer: reply.answer, proposal: reply.proposal, plan: reply.plan, repliedAt: new Date().toISOString() })
    t.running = undefined
    t.updated = Date.now()
    t.unread = project.threads[project.currentThread] !== t
    const next = t.queue.shift()
    if (!next) return
    run(t, { request: next, answer: '', mode: t.mode, model: t.model || '代码开发模型（个人）', createdAt: new Date().toISOString() })
  }, 1250)
}
</script>

<template>
  <aside class="agent" aria-label="AI 开发助手">
    <header v-if="project.layout === 'editor'" class="studio-strip">
      <div ref="tabs" class="file-tabs" aria-label="会话标签" @wheel="scrollTabs">
        <div v-for="id in project.chatTabs" :key="id" :class="{ selected: id === project.currentThread }">
          <button :title="threadName(project.threads[id])" :aria-pressed="id === project.currentThread" @click="activate(id)">
            <MessageSquare :size="14" /><span>{{ threadName(project.threads[id]) }}</span>
          </button>
          <button v-if="project.chatTabs.length > 1 || !emptyThread(project.threads[id])" class="close-tab"
            :aria-label="'关闭会话 ' + threadName(project.threads[id])" title="关闭标签，保留会话" @click="closeThread(project, id)"><X :size="13" /></button>
        </div>
      </div>
      <button class="icon-button" title="新建会话" aria-label="新建会话" @click="activate()"><NewConversationIcon :size="17" /></button>
      <el-popover ref="popover" trigger="click" placement="bottom-end" width="min(338px, calc(100vw - 24px))"
        :show-arrow="false" @before-enter="picker?.clear()" @after-enter="picker?.focus()">
        <template #reference>
          <button ref="trigger" class="icon-button" title="会话历史 · ⌘ / Ctrl Alt U" aria-label="会话历史"><History :size="16" /></button>
        </template>
        <StudioThreads ref="picker" :project="project" @switch="activate" @action="manageThread"
          @keydown.esc="popover?.hide(); trigger?.focus()" />
      </el-popover>
      <button v-if="!narrow" class="icon-button" title="关闭 AI 对话" aria-label="关闭 AI 对话" @click="emit('close')"><PanelToggleIcon side="right" expanded /></button>
    </header>
    <div ref="log" class="conversation-page conversation-surface" :class="{ 'with-thread': hasMessages, 'is-new-chat': !hasMessages }"
      @scroll.passive="onScroll">
      <section v-if="!hasMessages" class="welcome">
        <h2>今天想开发什么？</h2>
      </section>
      <section v-else :key="thread.id" class="thread" role="log" :aria-label="'会话消息 · ' + threadName(thread)">
        <section v-for="(message, index) in turns" :key="index" class="conversation-turn" aria-label="一次对话">
          <ConversationMessage user :text="message.request" :created-at="message.createdAt" :attachments="message.attachments">
            <template #references>
              <div v-if="message.reference || message.references?.length" class="message-references">
                <button v-if="message.reference" type="button" @click="emit('file', message.reference.path, message.reference.start)">
                  <Paperclip :size="14" />{{ message.reference.path }} · {{ message.reference.start }}–{{ message.reference.end }}
                </button>
                <button v-for="item in message.references" :key="item.id" type="button" @click="openReference(item.id)">
                  <Paperclip :size="14" />{{ item.name }}
                </button>
              </div>
            </template>
          </ConversationMessage>
          <div v-if="thread.running === message" class="reply-status" role="status">
            <LoaderCircle :size="15" />正在处理
            <span v-if="thread.queue.length">{{ thread.queue.length }} 条消息排队中</span>
          </div>
          <template v-else>
            <details class="turn-process">
              <summary>{{ message.plan ? '方案准备' : '本轮处理' }}</summary>
              <ul>
                <li>{{ modes[message.mode || 'Agent'].label }}</li>
                <li v-for="line in message.configuration" :key="line">{{ line }}</li>
                <li v-if="message.model">本轮模型 · {{ message.model }}</li>
                <li v-if="message.proposal">生成 {{ displayPath }} 修改建议</li>
                <li v-if="message.mode === 'Debug'">检查应用配置</li>
              </ul>
            </details>
            <ConversationMessage :text="message.answer" :model="message.model" :created-at="message.repliedAt">
              <template v-if="message.model && settings.density === '详细' && message.repliedAt && message.createdAt" #usage>
                <span>耗时 {{ ((Date.parse(message.repliedAt) - Date.parse(message.createdAt)) / 1000).toFixed(1) }} 秒 ·
                  预估输入 {{ Array.from(message.request).length }} Tokens</span>
              </template>
              <button v-if="message.plan && !message.plan.executed" type="button" class="plan-action"
                :disabled="!!thread.running || !!issue" @click="send(message)">执行计划</button>
              <span v-else-if="message.plan" class="summary">计划已执行</span>
              <div v-if="message.proposal" class="patch">
                <button class="patch-file" @click="emit('review', message.proposal)">
                  <FileJson :size="16" color="#b47c16" />display.json
                  <span class="grow" /><span class="plus">+{{ compactDiff(message.proposal).filter(l => l.kind === 'added').length }}</span>
                  <span class="minus">−{{ compactDiff(message.proposal).filter(l => l.kind === 'removed').length }}</span>
                  <ChevronRight :size="14" />
                </button>
                <div v-if="settings.density === '详细'" class="patch-lines">
                  <code v-for="(line, n) in compactDiff(message.proposal)" :key="n" :class="line.kind">
                    {{ line.kind === 'added' ? '+' : '−' }} {{ line.text.trim() }}
                  </code>
                </div>
                <div v-else-if="settings.density === '均衡'" class="summary">显示配置 · {{ compactDiff(message.proposal).length }} 行变更</div>
                <div v-if="message.proposal.status === 'pending' && message.proposal.before !== project.source[displayPath]" class="summary">源文件已变更，请重新生成建议。</div>
                <div class="decide">
                  <template v-if="message.proposal.status === 'pending'">
                    <button @click="emit('review', message.proposal)">查看差异</button>

                    <span class="grow" />
                    <button :disabled="!!thread.running" @click="emit('resolve', message.proposal, 'dismissed')">忽略</button>
                    <button class="theme-primary" :disabled="!!issue || !!thread.running || message.proposal.before !== project.source[displayPath]" @click="emit('resolve', message.proposal, 'accepted')"><Check :size="14" />应用修改</button>
                  </template>
                  <template v-else>
                    <span>{{ proposalStatus[message.proposal.status] }}</span>
                    <button v-if="!issue && !thread.running && message.proposal.status === 'accepted' && project.source[displayPath] === message.proposal.after"
                      @click="emit('resolve', message.proposal, 'undone')">撤销</button>
                  </template>
                </div>
              </div>
            </ConversationMessage>
          </template>
        </section>
      </section>
      <section class="composer-section" aria-label="会话操作">
        <button v-if="hasMessages && !following" class="latest-button icon-button" aria-label="回到最新消息" title="回到最新消息" @click="latest">
          <ArrowDown :size="17" />
        </button>
        <div v-if="issue" class="binding-issue" role="status">{{ issue }}</div>
        <!-- 开发会话仅能修改当前应用的源码，不继承「工作」中会话的权限或目录。 -->
        <ConversationComposer :key="thread.id" ref="prompt" v-model="thread.input" v-model:model-id="thread.model"
          v-model:attachments="thread.attachments" v-model:attached-ids="thread.attachedIds"
          :blocked="!!issue"
          :commands="commands" :reference-options="refs" :pending="!!thread.running"
          :busy-action="thread.running ? '排队发送' : undefined" input-label="开发需求"
          :placeholder="thread.mode === 'Plan' ? '描述需求，先制定计划再执行' : '描述开发需求，/ 调用指令，@ 引用应用文件'"
          :context-label="thread.context && codingFileName(thread.context.path) + ' · ' + thread.context.start + '–' + thread.context.end"
          @remove-context="thread.context = undefined"
          @send="send()" @stop="stopThread(thread)" @update:model-value="thread.updated = Date.now()"
          @update:attachments="thread.updated = Date.now()" @update:attached-ids="thread.updated = Date.now()">
          <template #mode>
            <button v-if="thread.mode !== 'Agent'" type="button" class="composer-mode studio-mode" :disabled="!!thread.running"
              :aria-label="'退出' + modes[thread.mode].label" :title="modes[thread.mode].label + '已开启，点击恢复自主开发'"
              @click="setMode('Agent')">
              <component :is="modes[thread.mode].icon" :size="14" />{{ modes[thread.mode].label }}<X :size="12" />
            </button>
          </template>
        </ConversationComposer>
      </section>
    </div>
  </aside>
</template>

<style scoped>
@import '../conversationSurface.css';
@import '../conversationThread.css';

.agent {
  --conversation-header-height: 0px;
  display:flex; flex-direction:column; min-width:0; min-height:0; container-type:inline-size; background:var(--surface); font-size:14px;
}
.agent .conversation-page { --canvas:var(--surface); }
.agent .studio-mode { white-space:nowrap; color:var(--accent); background:var(--soft); }
.agent .studio-mode:hover { background:var(--surface-hover); }
.plan-action { font-size:13px; background:var(--soft); border:0; color:var(--accent); margin-top:10px; padding:6px 12px; border-radius:6px; }
.summary { font-size:12px; color:var(--muted); padding:6px 10px; }
.decide, .patch-file { display:flex; align-items:center; gap:7px; }
.agent .binding-issue { margin-bottom:8px; font-size:12px; }
.agent :deep(.message.is-assistant .message-body:has(.patch)) { width:100%; }
@container (max-width:520px) {
  .agent :deep(.composer-toolbar), .agent :deep(.composer-tools), .agent :deep(.composer-trailing) { gap:3px; }
  .agent :deep(.composer-model-trigger), .agent .composer-mode { padding-inline:4px; }
}
@container (max-width:360px) {
  .agent .studio-mode { font-size:11px; gap:2px; }
  .agent .studio-mode svg:first-child { display:none; }
}
.agent .studio-strip { padding:0 5px 0 0; gap:0; height:var(--studio-row); background:var(--studio-side); }
.agent .file-tabs { min-width:0; }
.agent .file-tabs > div { padding-right:5px; max-width:min(172px,100%); min-width:min(95px,100%); flex:0 1 auto; }
.agent .file-tabs button:first-child { min-width:0; flex:1; padding:0 5px 0 8px; gap:5px; }
.agent .file-tabs button svg { flex:none; }
.agent .file-tabs button span { text-overflow:ellipsis; overflow:hidden; }
.agent .file-tabs .close-tab { flex:none; }
.patch { margin-top:14px; border:1px solid var(--line); border-radius:10px; overflow:hidden; font-size:13px; }
.patch-file { padding:8px 11px; width:100%; font-weight:550; background:var(--surface-subtle); border:0; color:inherit; }
.patch-file:hover { color:var(--accent); }
.plus { color:#16845a; }
.minus { color:#bf4551; }
.patch-lines { overflow:auto; max-height:155px; }
code { display:block; width:max-content; min-width:100%; padding:2px 12px; white-space:pre; font:12px/21px var(--studio-mono); }
.added { background:#e7f8ef; color:#11633e; }
.removed { background:#fff0ef; color:#953c43; }
.decide { padding:8px; flex-wrap:wrap; color:var(--muted); font-size:12px; gap:4px; }
.decide button { font-size:12px; border-radius:6px; min-height:28px; padding:3px 8px; display:flex; gap:4px; align-items:center; }
.decide button:not(.theme-primary) { background:transparent; border:0; color:var(--text-secondary); }
.decide button:not(.theme-primary):hover { background:var(--surface-hover); }
</style>
