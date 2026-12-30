<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage, ElSwitch } from 'element-plus'
import { Smile, Quote, Plus, ArrowUpRight } from 'lucide-vue-next'
import { agentSections as sections, categories, agentIcon } from './agentProfile'
import { assistantIconOptions } from '@/business/assistantIcons'
import { usePlatformStore } from '@/business/stores/platform'
import type { Resource } from './objects'
import Bindings from './Bindings.vue'
const props=defineProps<{item:Resource;standalone?:boolean}>()
const emit=defineEmits<{open:[id:string];quote:[text:string]}>()
const page=defineModel<string>({required:true})
const c=computed(()=>props.item.config)
const platform=usePlatformStore()
const quickPick=ref(false)
const prompt=ref<HTMLTextAreaElement>()
const category=computed(()=>categories.find((_,i)=>sections[i+2].label===page.value))
function quote() {
  const input=prompt.value!
  const value=input.value.slice(input.selectionStart,input.selectionEnd)
  if(value) emit('quote',value)
  else ElMessage.info('请先选中一段人格描述')
}
</script>
<template>
  <div class="agent-settings">
    <nav aria-label="智能体配置导航">
      <button v-for="(section,i) in sections" :key="section.label" class="row" :class="{divider:[2,5,8].includes(i)}" :aria-current="page===section.label?'page':undefined" @click="page=section.label">
        <component :is="section.icon" :size="16"/>{{ section.label }}
      </button>
    </nav>
    <div class="fields" :key="page">
      <div v-if="page==='基本信息'">
        <h3>基本信息</h3>
        <div class="row avatars">
          <button v-for="{icon,id,label} in assistantIconOptions" :key="id" :aria-label="'图标 '+label.replace('助理','智能体')" :aria-pressed="id===agentIcon(c.icon)" @click="c.icon=id"><component :is="icon" :size="21"/></button>
        </div>
        <label>名称<input v-model="c.name" maxlength="40" placeholder="输入智能体名称"/></label>
        <label>描述<textarea v-model="c.description" rows="4" maxlength="1024" placeholder="说明智能体能为用户做什么"/></label>
        <label>默认模型
          <select v-model="c.model">
            <option v-for="name in new Set([c.model,...platform.availableComposerModels.map(m=>m.name)])" :key="name">{{ name }}</option>
          </select>
        </label>
        <div class="row metadata">
          <small class="clip" :title="item.id">智能体 ID　{{ item.id }}</small>
          <RouterLink class="link end" to="/models">管理模型<ArrowUpRight :size="13"/></RouterLink>
        </div>
        <div class="row quick-add">
          <button class="minor" @click="page='人格'"><Smile :size="14"/>编辑人格</button>
          <button class="minor" aria-label="添加技能" @click="page='技能';quickPick=true"><Plus :size="14"/>添加技能</button>
        </div>
      </div>
      <template v-if="page==='人格'">
        <h3>人格</h3>
        <p class="hint">描述智能体的角色、做事方式和回复风格。</p>
        <textarea ref="prompt" v-model="c.prompt" class="instructions" aria-label="角色与指令" maxlength="20000"/>
        <div class="row"><button v-if="!standalone" class="link" @click="quote"><Quote :size="13"/>引用选区到会话</button><small class="end">{{ c.prompt.length }} / 20000</small></div>
      </template>
      <Bindings v-else-if="category" :kind="category" :item="item" :standalone="standalone" :auto-pick="quickPick" @open="emit('open',$event)" @picked="quickPick=false"/>
      <label v-else-if="page==='记忆'" class="row">保留多轮对话上下文<ElSwitch v-model="c.memory" aria-label="启用记忆" class="end"/></label>
      <label v-else-if="page==='高级设置'">模型温度 · {{ c.temperature }}<input v-model.number="c.temperature" type="range" min="0" max="1" step=".1"/></label>
    </div>
  </div>
</template>
<style scoped>
.agent-settings { display:flex; min-height:0; flex:1; font-size:13px }
nav { padding:14px 9px; width:clamp(125px,22cqw,172px); overflow:auto; background:#fbfcfe; border-right:1px solid var(--line); flex:none }
nav button { padding:10px 12px; border-radius:7px; color:#505d74; width:100%; position:relative; white-space:nowrap }
nav button:hover { background:#f2f5fa }
nav button[aria-current],.avatars button[aria-pressed=true] { background:var(--soft); color:var(--blue); font-weight:570 }
.divider { margin-top:17px }
.divider:before { content:''; height:1px; background:var(--line); position:absolute; top:-9px; left:8px; right:8px }
.avatars { margin:18px 0 20px; flex-wrap:wrap }
.avatars button { width:37px; height:37px; background:#f6f8fb; border:1px solid var(--line); color:#6a7a93; border-radius:11px; display:grid; place-items:center }
.avatars button[aria-pressed=true] { border-color:#adc1ff }
.instructions { height:max(250px,65%); margin-bottom:8px }
.quick-add { margin-top:22px; border-top:1px solid var(--line); padding-top:16px; flex-wrap:wrap }
@container (max-width:520px) {
  .agent-settings { flex-direction:column }
  nav { width:100%; display:flex; border-right:none; padding:5px; border-bottom:1px solid var(--line) }
  nav button { width:auto; flex:none; padding:8px 10px }
  .divider { margin:0 }
  .divider:before { display:none }
}
</style>
