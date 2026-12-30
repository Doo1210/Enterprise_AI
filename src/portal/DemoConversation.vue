<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { ArrowUp, LoaderCircle } from 'lucide-vue-next'
import ConversationHeader from '@/business/components/ConversationHeader.vue'
import ConversationMessage from '@/business/components/ConversationMessage.vue'
import { usePortalDemo } from './demo'
const demo=usePortalDemo()
const mode=ref(demo.scene)
const draft=ref('')
const feed=ref<HTMLElement>()
const question='请整理本周项目进展和下一步安排。'
const answer='本周已完成图纸比对和采购清单核对。下周需要确认控制模块交期，并安排样机联调。'
const messages=ref<{user:boolean;text:string}[]>(mode.value==='first'?[]:[
  {user:true,text:mode.value==='confirm'?'明天下午三点约陈晓开一次图纸评审会。':question},
])
function reply(text:string){
  messages.value.push({user:false,text})
  mode.value=''
  nextTick(()=>{if(feed.value)feed.value.scrollTop=feed.value.scrollHeight})
}
function send(){
  const text=draft.value.trim()
  if(!text||mode.value==='writing'||mode.value==='confirm')return
  messages.value.push({user:true,text})
  draft.value=''
  reply(/周报|进展/.test(text)?answer:'已收到你的问题。可以补充相关文件或说明希望输出的格式。')
}
</script>
<template>
  <div class="page-surface preview-thread">
    <ConversationHeader :title="demo.page.title"/>
    <div ref="feed" class="conversation-page conversation-surface" :class="messages.length?'with-thread':'is-new-chat'">
      <section v-if="!messages.length" class="welcome"><h1>有什么需要帮忙？</h1></section>
      <section v-else class="thread" role="log" aria-label="会话消息">
        <ConversationMessage v-for="(message,i) in messages" :key="i" v-bind="message"/>
        <div v-if="mode==='writing'" class="reply-status" role="status">
          <LoaderCircle :size="16"/>正在整理项目进展…
          <button @click="reply('已停止生成。')">停止生成</button><button @click="reply(answer)">查看完整回复</button>
        </div>
        <div v-if="mode==='failed'" class="issue" role="status">
          暂时无法生成回复，请稍后重试。<button @click="reply(answer)">重新生成</button>
        </div>
        <section v-if="mode==='confirm'" class="approval">
          <strong>创建日程 · 图纸评审会</strong>
          <p>明天 15:00 – 15:30　参会人 · 陈晓</p>
          <button @click="reply('已取消，未创建日程。')">取消</button>
          <button class="primary" @click="reply('已模拟创建图纸评审会，未发送真实邀请。')">确认创建</button>
        </section>
      </section>
      <section class="composer-section">
        <form @submit.prevent="send">
          <textarea v-model="draft" aria-label="消息内容" rows="3" placeholder="输入消息…" @keydown.enter="e=>{if(!e.isComposing&&!e.shiftKey){e.preventDefault();send()}}"/>
          <button class="primary" aria-label="发送消息" :disabled="!draft.trim()||mode==='writing'||mode==='confirm'"><ArrowUp :size="17"/></button>
        </form>
      </section>
    </div>
  </div>
</template>
<style scoped>
@import '../business/conversationSurface.css';
@import '../business/conversationThread.css';
.preview-thread{display:flex;flex-direction:column;height:100%;container-type:inline-size}
form,.approval{background:white;border:1px solid var(--line);border-radius:16px;padding:16px;box-shadow:0 4px 14px #2036520a}
form{width:min(100%,var(--composer-width));margin:auto;display:flex;align-items:flex-end}
textarea{width:100%;resize:none;line-height:1.6}
.issue,.approval p{margin:10px 0;color:var(--text-secondary)}
button{color:var(--link);padding:6px 10px;border-radius:8px;font-size:13px}
button:hover{background:var(--soft)}
.primary{background:var(--link);color:white}
.primary:hover{background:var(--accent)}
.primary:disabled{opacity:.4;cursor:default}
form button{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;flex:none;padding:0}
.reply-status{flex-wrap:wrap}
</style>
