<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  Activity, ArrowDownLeft, ArrowUpRight, Blocks, BookOpen, ChevronRight, CircleAlert, Cpu,
  Maximize2, Minimize2, PanelsTopLeft, ShieldCheck, Trash2, Workflow, Wrench, X,
} from 'lucide-vue-next'
import type { Instance } from './store'
import type { Step } from './trace'

const {run}=defineProps<{run:Instance}>()
const tabs=['执行链路','上下文','运行日志'] as const
const icons:Record<Step['kind'],typeof Cpu>={
  模型调用:Cpu,工具调用:Wrench,技能调用:Blocks,工作流节点:Workflow,知识检索:BookOpen,
  工作台操作:PanelsTopLeft,配置检查:CircleAlert,权限检查:ShieldCheck,
}
const tab=ref<typeof tabs[number]>('执行链路')
const full=computed(()=>run.session.panel==='full')
const selected=ref('')
const errorsOnly=ref(false)
const records=computed(()=>{
  const chats=run.turns.flatMap((t,i)=>t.execution?[{item:t.execution,label:'第 '+(i+1)+' 轮 · '+t.input}]:[])
  const actions=(run.operations??[]).map(item=>({item,label:'工作台 · '+item.input}))
  return [...chats,...actions].sort((a,b)=>b.item.at.localeCompare(a.item.at))
})
const current=computed(()=>records.value.find(row=>row.item.id===selected.value)?.item??records.value[0]?.item)
watch(()=>records.value[0]?.item.id,()=>selected.value='')
const failed=computed(()=>current.value?.steps.some(s=>s.failed))
const logs=computed(()=>run.session.logs.filter(l=>l.tab!=='接口请求').reverse())
const errors=computed(()=>logs.value.filter(l=>l.tab==='异常'))
const visibleLogs=computed(()=>errorsOnly.value?errors.value:logs.value)
const time=(at:string)=>new Date(at).toTimeString().slice(0,8)
const elapsed=(duration:number)=>duration<1?'< 1 ms':Math.round(duration)+' ms'
</script>

<template>
  <header>
    <Activity :size="17" class="accent"/><strong>运行追踪</strong>
    <slot/>
    <button class="icon-button expand" :aria-label="full?'还原运行追踪':'最大化运行追踪'" :title="full?'还原运行追踪':'最大化运行追踪'"
      @click="run.session.panel=full?'open':'full'"><component :is="full?Minimize2:Maximize2" :size="15"/></button>
    <button class="icon-button" aria-label="收起运行追踪" title="收起运行追踪" @click="run.session.panel='collapsed'"><X :size="17"/></button>
  </header>
  <nav aria-label="追踪视图">
    <button v-for="t in tabs" :key="t" class="page-tab" :aria-pressed="tab===t" :aria-label="t" @click="tab=t">
      {{t}}<small v-if="t==='运行日志'&&errors.length" class="error">{{errors.length}}</small>
    </button>
  </nav>
  <template v-if="tab==='运行日志'">
    <div class="filters">
      <button :aria-pressed="!errorsOnly" @click="errorsOnly=false">全部 {{logs.length}}</button>
      <button :aria-pressed="errorsOnly" @click="errorsOnly=true">异常 {{errors.length}}</button>
      <button class="icon-button" aria-label="清空运行日志" title="清空运行日志" :disabled="!logs.length"
        @click="run.session.logs=[]"><Trash2 :size="15"/></button>
    </div>
    <div class="body logs" :key="String(errorsOnly)">
      <p v-if="!visibleLogs.length" class="empty">{{errorsOnly?'未发现异常':'暂无运行日志'}}</p>
      <details v-for="(entry,i) in visibleLogs" :key="logs.length-i+entry.time+entry.message" class="log">
        <summary>
          <time>{{entry.time}}</time>
          <span :class="{error:entry.tab==='异常'}">{{entry.message}}</span>
          <ChevronRight :size="14" class="chevron"/>
        </summary>
        <div class="fields">
          <b>{{entry.source}}</b>
          <template v-for="(value,key) in entry.detail" :key="key">
            <label>{{key}}</label><pre>{{typeof value==='string'?value:JSON.stringify(value,null,2)}}</pre>
          </template>
        </div>
      </details>
    </div>
  </template>
  <template v-else-if="current">
    <div class="picker">
      <select aria-label="选择追踪记录" :value="current.id" @change="selected=($event.target as HTMLSelectElement).value">
        <option v-for="{item,label} in records" :key="item.id" :value="item.id">{{time(item.at)}}　{{label.slice(0,60)}}</option>
      </select>
      <div class="meta">
        <span :class="failed?'error':'accent'">{{failed?'执行失败':'已完成'}}</span>
        <span>{{current.version}}</span><span>本地模拟 · {{elapsed(current.duration)}}</span>
      </div>
    </div>
    <div v-if="tab==='执行链路'" class="body chain" :key="current.id">
      <div class="node">
        <i><ArrowDownLeft :size="15"/></i>
        <div><b>{{current.agent?'用户输入':'工作台操作'}}</b><p>{{current.input}}</p></div>
      </div>
      <div v-for="(step,i) in current.steps" :key="i" class="node" :class="{failed:step.failed}">
        <i><component :is="icons[step.kind]" :size="15"/></i>
        <details :open="step.failed">
          <summary><b>{{step.kind}}</b><span>{{step.name}}</span><ChevronRight :size="14" class="chevron"/></summary>
          <div class="fields">
            <label>输入</label><pre>{{step.input}}</pre>
            <label>{{step.failed?'失败原因':'输出'}}</label><pre>{{step.output}}</pre>
          </div>
        </details>
      </div>
      <div class="node">
        <i><ArrowUpRight :size="15"/></i>
        <div><b>{{failed?'异常信息':'输出结果'}}</b><p>{{current.output}}</p></div>
      </div>
    </div>
    <div v-else class="body context" :key="'context'+current.id">
      <template v-if="current.agent">
        <b>{{current.agent}}</b>
        <label>系统提示词</label><p>{{current.prompt||'未配置'}}</p>
        <label>会话记忆</label><p>{{current.memory}}</p>
      </template>
      <b>{{current.variables['工作台']?'工作台上下文与变量':'本轮变量'}}</b>
      <dl>
        <template v-for="(value,key) in current.variables" :key="key"><dt>{{key}}</dt><dd>{{value||'无'}}</dd></template>
      </dl>
    </div>
  </template>
  <div v-else class="empty">
    <Activity :size="24"/>
    <b>暂无追踪记录</b>
    <p>{{run.app.kind==='apps'?'操作工作台或发送消息后可查看记录':'发送消息后可查看本轮执行过程'}}</p>
  </div>
</template>

<style scoped>
header,nav,.meta,.filters,summary,.node { display:flex; align-items:center }
header { flex:none; gap:6px; min-height:50px; padding:8px 10px 0 16px }
header strong { font-size:15px; margin-right:4px; white-space:nowrap }
.accent { color:var(--accent) }
.icon-button { width:28px; height:28px; color:var(--muted); flex:none }
.expand,.filters .icon-button,.meta span:last-child { margin-left:auto }
nav { flex:none; padding-inline:16px; gap:24px; border-bottom:1px solid var(--line) }
.page-tab { min-height:41px; padding:0; font-size:13px; gap:4px }
.error,.failed b { color:var(--palette-red) }
small.error { font-size:11px; padding:1px 5px; border-radius:5px; background:#fff1f0 }
.picker { padding:16px; border-bottom:1px solid var(--line) }
.picker select { width:100%; border:1px solid var(--line); border-radius:7px; padding:7px 6px; font-size:13px; background:var(--surface); color:var(--text); text-overflow:ellipsis; cursor:pointer }
.meta { font-size:12px; gap:12px; margin-top:10px; color:var(--muted) }
.body { min-height:0; overflow:auto; flex:1; padding:18px 16px; font-size:13px; line-height:1.65; overflow-wrap:anywhere }
.empty { display:grid; justify-items:center; text-align:center; margin:auto; color:var(--muted); font-size:13px; gap:8px; padding:24px }
.empty b { color:var(--text); font-size:14px }
.node { align-items:flex-start; gap:10px; position:relative; padding-bottom:20px }
.node:not(:last-child)::before { content:''; position:absolute; top:26px; left:13px; bottom:0; border-left:1px solid var(--line) }
.node i { display:grid; place-items:center; flex:none; width:27px; height:27px; border-radius:8px; color:var(--accent); background:var(--soft) }
.node:first-child i,.node:last-child i { color:var(--muted); background:var(--surface-muted) }
.node.failed i { color:var(--palette-red); background:#fff1f0 }
.node>div,.node details { flex:1; min-width:0 }
.node b { line-height:27px; flex:none }
p,pre,dd { margin:0; white-space:pre-wrap; color:var(--text-secondary) }
summary { gap:8px; list-style:none; cursor:pointer }
summary::-webkit-details-marker { display:none }
summary span { min-width:0; color:var(--text-secondary) }
summary:hover b,summary:hover span { color:var(--accent) }
.chevron { margin-left:auto; flex:none; color:var(--muted) }
details[open] .chevron { transform:rotate(90deg) }
.fields,dl { margin:8px 0 0; padding:10px 12px; border-radius:8px; background:var(--surface-subtle); border:1px solid var(--line) }
label,dt,time { display:block; color:var(--muted); font-size:12px }
pre { font:inherit; overflow-wrap:anywhere }
pre+label,.context label { margin-top:12px }
.context b { display:block; font-size:14px }
.context p+b { margin-top:22px }
dl { display:grid; grid-template-columns:auto minmax(0,1fr); gap:10px 14px }
.filters { gap:6px; padding:12px 16px 0 }
.filters button:not(.icon-button) { padding:5px 10px; font-size:12px; color:var(--muted); border-radius:6px }
.filters [aria-pressed=true]:not(.icon-button) { color:var(--accent); background:var(--soft) }
.logs { padding-top:6px }
.log { border-bottom:1px solid var(--line); padding:11px 0 }
.log .fields { margin-bottom:2px }
time { flex:none; font-variant-numeric:tabular-nums }
</style>
