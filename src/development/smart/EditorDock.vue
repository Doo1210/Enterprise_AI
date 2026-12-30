<script setup lang="ts">
import PanelToggleIcon from '@/components/PanelToggleIcon.vue'
import { computed, nextTick, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import StudioDivider from '../components/StudioDivider.vue'
import { sources } from './source'
import { useBuilder } from './store'
import { check } from './objects'

const b=useBuilder()
const {s,w,active,linked,currentDock}=storeToRefs(b)
const output=ref<HTMLElement>()
const cmd=ref('')
const panels=['终端','问题','输出','调试'] as const
const issues=computed(()=>linked.value.filter(check))
const logs=computed(()=>currentDock.value==='调试'?s.value.logs:currentDock.value==='输出'?s.value.output:s.value.terminal)
function terminal(){
  const text=cmd.value.trim()
  if(!text)return
  cmd.value=''
  if(text==='clear') {s.value.terminal=[];return}
  s.value.terminal.push('❯ '+text,...(text==='ls'?active.value&&['apps','tools'].includes(active.value.kind)?Object.keys(sources(active.value)):linked.value.map(o=>o.config.name):text==='check'?[issues.value.length+' 个配置问题']:['模拟终端支持 ls、check、clear']))
}
function resize(delta:number|null){
  w.value.dockHeight=delta===null?168:Math.max(95,Math.min(360,w.value.dockHeight-delta))
}
watch(()=>[logs.value.length,currentDock.value],()=>nextTick(()=>{if(output.value)output.value.scrollTop=output.value.scrollHeight}))
</script>

<template>
    <template v-if="currentDock">
      <StudioDivider horizontal label="调整调试面板高度" @resize="resize"/>
      <section class="test-dock" :style="{height:w.dockHeight+'px'}">
        <header class="row">
          <button v-for="v in panels" :key="v" :aria-label="v==='调试'?'调试日志':undefined" :aria-pressed="currentDock===v" @click="currentDock=v">{{ v }} {{ v==='问题'?issues.length:'' }}</button>
          <button class="icon end" aria-label="关闭调试面板" @click="currentDock=''"><PanelToggleIcon side="bottom" expanded/></button>
        </header>
        <div class="log" ref="output">
          <template v-if="currentDock==='问题'">
            <button v-for="o in issues" :key="o.id" @click="b.open(o.id)">{{ o.config.name }} · {{ check(o) }}</button>
            <p v-if="!issues.length">未发现配置问题</p>
          </template>
          <template v-else>
            <p v-if="currentDock==='终端' && !logs.length && b.agentWorkbench" class="ready">✓ {{ b.agentWorkbench.config.name }} · 本地模拟环境已就绪</p>
            <p v-for="(line,i) in logs" :key="i">{{ line }}</p>
            <label v-if="currentDock==='终端'">❯ <input v-model="cmd" aria-label="终端命令" placeholder="输入 help 查看命令" @keydown.enter="terminal"></label>
            <small v-else-if="!logs.length">运行调试后在这里查看结果</small>
          </template>
        </div>
      </section>
    </template>
</template>
<style scoped>
.test-dock { display:flex; flex-direction:column; min-height:85px; max-height:50%; flex:none }
.test-dock header { padding:0 10px; height:35px; flex:none; border-bottom:1px solid var(--line) }
.test-dock header button { height:100%; padding:0 6px; font-size:12px; border-bottom:2px solid transparent }
.test-dock button[aria-pressed=true]{ color:var(--blue); border-color:var(--blue) }
.log { padding:9px 15px; font:12px/1.9 Menlo,monospace; white-space:pre-wrap; overflow:auto }
.ready { color:#168155 }
.log input { outline:none; width:85% }
</style>
