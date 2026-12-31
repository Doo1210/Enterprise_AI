<script setup lang="ts">
import { liveLabel } from '../lifecycle/channels'
import { computed, ref } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { ElButton, ElForm, ElFormItem, ElInput, ElOption, ElSelect, ElSlider, ElSwitch } from 'element-plus'
import { ArrowUpRight, Play, Sparkles } from 'lucide-vue-next'
import PageHeader from '@/business/components/PageHeader.vue'
import AssistantIconPicker from '@/business/components/AssistantIconPicker.vue'
import AssistantIdField from '@/business/components/AssistantIdField.vue'
import { usePlatformStore } from '@/business/stores/platform'
import { useBuilder } from './store'
import { useAppDebug } from '../debug/store'
import { type Resource } from './objects'
import { agentSections, categories, agentIcon } from './agentProfile'
import DetailActions from '../lifecycle/DetailActions.vue'
import Bindings from './Bindings.vue'

const props = defineProps<{ item:Resource; home:RouteLocationRaw }>()
const emit = defineEmits<{ smart:[] }>()
const b = useBuilder()
const platform = usePlatformStore()
const c = computed(() => props.item.config)
const readonly = computed(() => !b.directory.edit)
const dirty = computed(() => b.dirty(props.item))
const debug=useAppDebug()
const section = ref(debug.find(props.item.id)?.section||'基本信息')
const category = computed(() => categories.find((_,i) => agentSections[i+2].label === section.value))
const models = computed(() => new Set([c.value.model,...platform.availableComposerModels.map(m=>m.name)]))
const descriptions: Record<string,string> = {
  基本信息:'智能体的展示资料和默认模型。',
  人格:'描述智能体的角色、做事方式和回复风格。',
  记忆:'设置智能体在多轮对话中使用上下文的方式。',
  高级设置:'调整模型生成回复时的随机性。',
}
function save() {
  if (!readonly.value && dirty.value) b.save(props.item)
}
</script>

<template>
  <section class="page-surface page-with-control-inset configuration-page" aria-label="智能体配置"
    @keydown.ctrl.s.prevent="save" @keydown.meta.s.prevent="save">
    <PageHeader :title="c.name || '未命名智能体'" :parent="{label:'应用开发',to:home}">
      <template #after-title>
        <span v-if="item&&liveLabel(b.quality.channels,item)" class="lc-live">{{liveLabel(b.quality.channels,item)}}</span>
        <span class="save-status" :class="{dirty}" aria-live="polite">{{ readonly?'只读配置':dirty?'未保存':'已保存' }}</span>
      </template>
      <template v-if="!readonly" #actions>
        <ElButton class="open-smart" aria-label="在智能开发中打开" title="在智能开发中打开" @click="emit('smart')">
          <Sparkles :size="14"/><span>在智能开发中打开</span>
        </ElButton>
        <ElButton :icon="Play" @click="debug.launch(item,section)">调试</ElButton>
        <ElButton :disabled="!dirty" @click="save">保存</ElButton>
        <DetailActions :item="item"/>
      </template>
    </PageHeader>
    <div class="page-body configuration-layout">
      <nav class="configuration-navigation" aria-label="智能体配置导航">
        <ul class="configuration-section-list">
          <li v-for="(entry,i) in agentSections" :key="entry.label" :class="{divider:[2,5,8].includes(i)}">
            <button class="configuration-section-button" :aria-current="section===entry.label?'page':undefined"
              @click="section=entry.label">
              <component :is="entry.icon" :size="16"/>{{ entry.label }}
            </button>
          </li>
        </ul>
      </nav>
      <div class="configuration-content">
        <div v-if="!category" class="configuration-heading">
          <h2>{{ section }}</h2>
          <p>{{ descriptions[section] }}</p>
        </div>
        <ElForm v-if="section==='基本信息'" label-position="top" class="panel configuration-panel profile" @submit.prevent="save">
          <ElFormItem label="图标">
            <AssistantIconPicker :model-value="agentIcon(c.icon)" noun="智能体" profile :read-only="readonly" @update:model-value="c.icon=$event || 'bot'"/>
          </ElFormItem>
          <div class="profile-text">
            <ElFormItem label="名称" :required="!readonly">
              <ElInput v-model="c.name" :readonly="readonly" aria-label="智能体名称" :maxlength="40" placeholder="输入智能体名称"/>
            </ElFormItem>
            <ElFormItem label="描述">
              <ElInput v-model="c.description" type="textarea" :readonly="readonly" aria-label="描述" :rows="7"
                :maxlength="1024" placeholder="说明这个智能体能帮你完成什么工作"/>
            </ElFormItem>
            <ElFormItem label="智能体 ID"><AssistantIdField :id="item.id" noun="智能体"/></ElFormItem>
            <ElFormItem label="默认模型">
              <div class="model">
                <ElSelect v-model="c.model" :disabled="readonly" aria-label="默认模型">
                  <ElOption v-for="name in models" :key="name" :label="name" :value="name"/>
                </ElSelect>
                <RouterLink v-if="!readonly" class="model-link" to="/models">管理模型<ArrowUpRight :size="13"/></RouterLink>
              </div>
            </ElFormItem>
            <ElFormItem v-if="b.grants.length||c.enterpriseRefs?.length" label="企业资源（开发调试）">
              <ElSelect v-model="c.enterpriseRefs" multiple filterable :disabled="readonly" aria-label="引用企业资源" placeholder="选择本空间获授权的资源">
                <ElOption v-for="item in b.grants" :key="item.id" :value="item.id" :label="item.name+' · '+item.type" :disabled="!item.available"/>
                <ElOption v-for="id in c.enterpriseRefs?.filter(id=>!b.grants.some(item=>item.id===id))" :key="id" :value="id" label="已撤销授权" disabled/>
              </ElSelect>
              <div v-if="b.grantIssue(c.enterpriseRefs)" class="grant-issue">{{ b.grantIssue(c.enterpriseRefs) }}
                <ElButton v-if="!readonly" link type="primary" @click="c.enterpriseRefs=c.enterpriseRefs?.filter(id=>!b.grantIssue([id]))">移除不可用引用</ElButton>
              </div>
            </ElFormItem>
          </div>
        </ElForm>
        <div v-else-if="section==='人格'" class="panel configuration-panel">
          <ElInput v-model="c.prompt" aria-label="角色与指令" type="textarea" :rows="16" :maxlength="20000"
            :readonly="readonly" placeholder="描述智能体的角色、工作方式和回复要求"/>
          <p class="counter">{{ c.prompt.length.toLocaleString() }} / 20,000</p>
        </div>
        <Bindings v-else-if="category" :key="category" :kind="category" :item="item" standalone profile/>
        <div v-else-if="section==='记忆'" class="panel configuration-panel memory">
          保留多轮对话上下文<ElSwitch v-model="c.memory" aria-label="启用记忆" :disabled="readonly"/>
        </div>
        <div v-else class="panel configuration-panel">
          <span>模型温度　{{ c.temperature }}</span>
          <ElSlider v-model="c.temperature" :min="0" :max="1" :step=".1" :disabled="readonly" aria-label="模型温度"/>
        </div>
      </div>
    </div>
  </section>
</template>
<style scoped src="../../business/configurationLayout.css"></style>
<style scoped>
.open-smart span { margin-left:5px }
@container (max-width:900px) {
  .open-smart span { display:none }
}
@container (max-width:360px) {
  .lc-live { display:none }
}
@container (max-width:550px) {
  .configuration-page :deep(.page-toolbar-controls > .el-button) { padding-inline:8px; font-size:13px }
}
.grant-issue { color:var(--el-color-danger);font-size:13px }
.divider { margin-top:6px; padding-top:6px; border-top:1px solid var(--line) }
.save-status,.counter { color:var(--muted); font-size:12px; white-space:nowrap }
.dirty { color:var(--el-color-warning-dark-2) }
.counter { text-align:end; margin-top:8px }
.configuration-panel :deep(.el-textarea__inner) { height:auto }
.profile { display:grid; grid-template-columns:176px minmax(0,1fr); gap:20px; align-items:start }
.profile :deep(.el-form-item) { margin-bottom:0; min-width:0 }
.profile :deep(.el-form-item__label) { color:var(--text-secondary); font-size:13px; font-weight:600 }
.profile > :deep(.el-form-item .el-form-item__content) { justify-content:center }
.profile :deep(.assistant-icon-options .el-button[aria-pressed=true]) {
  border-color:var(--accent); background:var(--soft); color:var(--accent)
}
.profile-text { display:grid; gap:12px; min-width:0 }
.model,.model-link,.memory { display:flex; align-items:center; gap:10px; width:100% }
.memory { justify-content:space-between }
.model-link { flex:none; width:auto; gap:3px; color:var(--link); font-size:13px }
@container (max-width:640px) {
  .divider { margin:0; padding:0 0 0 4px; border-top:0; border-inline-start:1px solid var(--line) }
  .configuration-page :deep(.page-toolbar-controls) { flex-wrap:wrap; gap:6px }
}
@container (max-width:440px) {
  .profile { grid-template-columns:minmax(0,1fr); gap:12px }
  .profile > :deep(.el-form-item .el-form-item__content) { justify-content:flex-start }
  .profile :deep(.assistant-icon-profile) { display:flex; flex-wrap:wrap }
  .profile :deep(.assistant-icon-preview) { width:80px; height:80px }
}
</style>
