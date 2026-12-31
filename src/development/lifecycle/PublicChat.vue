<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { ArrowUp, Bot, SquarePen } from 'lucide-vue-next'
import type { Experience } from './experience'
import { exampleResponse } from './exampleResponse'
const props=defineProps<{view:Experience}>()
const message=ref('')
const turns=ref<{question:string;reply:string}[]>([])
const feed=ref<HTMLElement>()
const title=computed(()=>props.view.kind==='agents'?props.view.name:'工作台助手')
function send(){
  const question=message.value.trim()
  if(!question)return
  const response=exampleResponse(question,id=>props.view.examples.includes(id))
  turns.value.push({question,reply:response?.text||props.view.description||'请补充您希望处理的内容。'})
  message.value=''
  nextTick(()=>feed.value?.scrollTo(0,feed.value.scrollHeight))
}
</script>
<template>
  <section class="public-chat">
    <header><Bot :size="20"/><strong>{{title}}</strong><small>{{view.tag}}</small>
      <button aria-label="新建会话" title="新建会话" @click="turns=[];message=''"><SquarePen :size="17"/></button>
    </header>
    <div v-if="!turns.length" class="welcome">
      <Bot :size="32"/><h1>{{title}}</h1><p>{{view.description}}</p>
    </div>
    <div v-else ref="feed" class="feed" role="log" aria-label="会话消息">
      <div v-for="(turn,i) in turns" :key="i" class="turn">
        <p>{{turn.question}}</p><div>{{turn.reply}}</div>
      </div>
    </div>
    <form @submit.prevent="send">
      <textarea v-model="message" rows="2" maxlength="4000" placeholder="输入消息，Enter 发送" aria-label="输入消息"
        @keydown.enter.exact="e=>{if(!e.isComposing){e.preventDefault();send()}}"/>
      <button :disabled="!message.trim()" aria-label="发送"><ArrowUp :size="18"/></button>
    </form>
    <small class="hint">当前为应用体验，回复由示例数据生成</small>
  </section>
</template>
<style scoped>
.public-chat { height:100%; min-height:0; display:flex; flex-direction:column; color:#202735; background:white; overflow-wrap:anywhere }
header { display:flex; align-items:center; padding:16px 22px; gap:10px; border-bottom:1px solid var(--line) }
header button { margin-left:auto; padding:6px; color:#68758c }
header small,.hint,.welcome p { color:#737e90 }
header>svg,.welcome svg { color:var(--accent) }
.welcome { display:grid; place-items:center; margin:auto auto 0; padding:28px; text-align:center; gap:14px; max-width:650px; overflow:auto }
.welcome h1 { font-size:24px }
.welcome p { line-height:1.7 }
.feed { flex:1; overflow:auto; min-height:0 }
.turn,form { width:min(760px,calc(100% - 36px)); margin:26px auto; white-space:pre-wrap; line-height:1.75 }
.turn p { width:fit-content; margin:0 0 24px auto; max-width:85%; background:#eef3ff; border-radius:16px; padding:10px 16px }
form { flex:none; display:flex; align-items:flex-end; gap:12px; border:1px solid #d8dee9; box-shadow:0 3px 12px #23325a0d; border-radius:18px; padding:15px 16px; margin-bottom:10px }
form:focus-within { border-color:#8ca6fe }
textarea { flex:1; min-width:0; resize:none; line-height:1.65; outline:none }
form button { display:grid; place-items:center; width:32px; height:32px; border-radius:50%; background:var(--accent); color:white }
form button:disabled { opacity:.4; cursor:default }
.hint { margin:0 auto 18px; font-size:12px }
.welcome ~ .hint { margin-bottom:auto }
</style>
