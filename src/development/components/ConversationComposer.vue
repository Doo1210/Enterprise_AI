<script setup lang="ts">
import { computed, ref, nextTick, type Component } from 'vue'
import { ElMessage, ElDropdown, ElDropdownMenu, ElDropdownItem } from 'element-plus'
import { ArrowUp, Plus, Square, X, ChevronDown } from 'lucide-vue-next'
import { prepareAttachments, type ConversationAttachment } from '../conversationAttachments'

const text = defineModel<string>({ required:true })
const model = defineModel<string>('modelId', { required:true })
const ids = defineModel<string[]>('attachedIds', { required:true })
const attachments = defineModel<ConversationAttachment[]>('attachments', { required:true })
const props = defineProps<{
  inputLabel: string; placeholder:string; contextLabel?:string; blocked:boolean; pending:boolean; busyAction?:string
  commands: { id:string; icon:Component; label:string; action:()=>void }[]
  referenceOptions:{ id:string; name:string }[]
}>()
const emit = defineEmits<{ send: []; stop: []; removeContext: [] }>()
const input = ref<HTMLTextAreaElement>()
const upload = ref<HTMLInputElement>()
const focus = () => nextTick(()=>input.value?.focus())
const startMention = () => { text.value += '@'; focus() }
defineExpose({focus,startMention})
const token = computed(()=>text.value.match(/([@/])([^@/\s]*)$/))
const options = computed(()=>{
  const match = token.value
  if (!match || props.pending) return []
  const list = match[1] === '/' ? props.commands : props.referenceOptions.map(({id,name})=>({
    id, label:name, action:()=>{ if (!ids.value.includes(id)) ids.value = [...ids.value,id] },
  }))
  return list.filter(item=>(item.label + item.id).toLowerCase().includes(match[2].toLowerCase()))
})
function select(action:()=>void) {
  text.value = text.value.slice(0, -(token.value?.[0].length ?? 0))
  action()
  focus()
}
function key(e:KeyboardEvent) {
  if(e.isComposing || e.shiftKey) return
  if(e.key==='Escape' && token.value) select(()=>{})
  if(e.key!=='Enter') return
  e.preventDefault()
  if(options.value.length) select(options.value[0].action)
  else if(!props.blocked) emit('send')
}
async function addFiles() {
  if (!upload.value?.files) return
  try {
    const picked = await prepareAttachments([...upload.value.files], attachments.value)
    if (!props.pending && upload.value) attachments.value = [...attachments.value, ...picked]
  } catch(e) { ElMessage.error((e as Error).message) }
  finally { if (upload.value) upload.value.value = '' }
}
</script>

<template>
  <div class="dev-input">
    <div v-if="options.length" class="choices">
      <button v-for="item in options" :key="item.id" @click="select(item.action)">{{ item.label }}</button>
    </div>
    <div class="attachments">
      <button v-if="contextLabel" class="file-chip" @click="emit('removeContext')">{{ contextLabel }}<X :size="12"/></button>
      <button v-for="id in ids" :key="id" class="file-chip" @click="ids=ids.filter(i=>i!==id)">{{ referenceOptions.find(r=>r.id===id)?.name ?? id }}<X :size="12"/></button>
      <button v-for="(file,index) in attachments" :key="index" class="file-chip" @click="attachments=attachments.filter((_,i)=>i!==index)">{{ file.name }}<X :size="12"/></button>
    </div>
    <textarea ref="input" v-model="text" :aria-label="inputLabel" :placeholder="placeholder" @keydown="key"/>
    <div class="tools">
      <input ref="upload" type="file" hidden multiple @change="addFiles">
      <ElDropdown trigger="click" placement="top-start" :disabled="pending">
        <button aria-label="添加引用或指令" class="circle" :disabled="pending"><Plus :size="17"/></button>
        <template #dropdown><ElDropdownMenu>
          <ElDropdownItem :icon="Plus" @click="upload?.click()">上传附件</ElDropdownItem>
          <ElDropdownItem v-for="item in commands" :key="item.id" :icon="item.icon" @click="item.action()">{{ item.label }}</ElDropdownItem>
        </ElDropdownMenu></template>
      </ElDropdown>
      <slot name="mode"/>
      <div class="model">
        <ElDropdown trigger="click" placement="top-end" :disabled="pending">
          <button aria-label="切换开发模型"><span>{{ model || '代码开发模型（个人）' }}</span><ChevronDown :size="12"/></button>
          <template #dropdown><ElDropdownMenu>
            <ElDropdownItem v-for="name in ['代码开发模型（个人）','通用模型（企业）']" :key="name" @click="model=name">{{ name }}</ElDropdownItem>
          </ElDropdownMenu></template>
        </ElDropdown>
      </div>
      <button v-if="pending && !text.trim()" class="circle submit" aria-label="停止生成" @click="emit('stop')"><Square :size="14"/></button>
      <button v-else class="circle submit" :disabled="blocked || (!text.trim() && !attachments.length)" :aria-label="busyAction || '发送'" @click="emit('send')"><ArrowUp :size="19"/></button>
    </div>
  </div>
</template>
<style scoped>
.dev-input { position:relative; padding:9px 8px 7px; margin:0 7px; border:1px solid var(--line-strong); border-radius:19px; background:white; }
.dev-input:focus-within { border-color:var(--accent); }
textarea { height:45px; padding:4px 7px; font-size:14px; }
.tools,button { display:flex; align-items:center; gap:6px; }
.circle { justify-content:center; width:30px; height:30px; background:var(--surface-muted); border-radius:50%; flex:none; }
.circle:hover { background:var(--soft); }
.submit { width:34px; height:34px; background:var(--accent); color:white; }
.submit:enabled:hover { background:var(--action-hover); }
.submit:disabled { color:var(--hint); background:var(--surface-muted); cursor:default; }
.model { margin-left:auto; min-width:0; }
.model :deep(.el-dropdown) { max-width:100%; }
.model button { min-width:0; font-size:13px; }
.model span { white-space:nowrap; text-overflow:ellipsis; overflow:hidden; }
.choices { position:absolute; bottom:100%; left:0; right:0; max-height:180px; overflow:auto; background:white; padding:6px; border:1px solid var(--line); border-radius:10px; box-shadow:0 4px 14px #182f5b14; }
.choices button { width:100%; padding:6px; text-align:left; overflow-wrap:anywhere; }
.choices button:hover { background:var(--soft); }
</style>
