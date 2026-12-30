<script setup lang="ts">
import {computed,ref} from 'vue'
import {ElButton,ElDialog,ElInput} from 'element-plus'
import {ArrowRight,BookOpen,Cable,Check,Library,ListChecks,LockKeyhole,Network,Search,Workflow,Wrench} from 'lucide-vue-next'
import {centerTab,centerTabs} from './resourceCenter'
import type {Resource,ResourceType} from './catalog'

const props=defineProps<{initial:ResourceType;existing:Resource[]}>()
const emit=defineEmits<{close:[];create:[type:ResourceType];add:[resource:Resource]}>()
const choice=ref(props.initial)
const options={
  技能:[ListChecks,'编写指令或导入技能包','#7958bd'],
  工具:[Wrench,'设置输入、处理与输出','#ae6920'],
  知识库:[BookOpen,'整理文档与知识资料','#2273c6'],
  工作流:[Workflow,'按步骤执行多项任务','#089481'],
  'MCP 服务':[Network,'配置 MCP 服务','#197b95'],
  连接器:[Cable,'连接常用业务系统','#4466d4'],
} as const
const browse=ref(false)
const search=ref('')
const selected=ref('')
const matches=computed(()=>props.existing.filter(r=>
  [r.name,r.desc,r.type].join(' ').toLowerCase().includes(search.value.toLowerCase().trim())))
const item=computed(()=>matches.value.find(r=>r.id===selected.value))
</script>
<template>
  <ElDialog :model-value="true" align-center width="min(646px,94vw)" class="resource-picker"
    :title="browse?'添加已有资源':'新建资源'" @close="emit('close')">
    <div v-if="!browse" class="resource-choices">
      <button v-for="{type,label} in centerTabs" :key="type" :aria-label="label" :aria-pressed="choice===type"
        :style="{'--tone':options[type][2]}" @click="choice=type">
        <span><component :is="options[type][0]" :size="21"/></span>
        <b>{{label}}</b><small>{{options[type][1]}}</small>
        <Check v-if="choice===type" class="picked" :size="16" :stroke-width="3"/>
      </button>
    </div>
    <div v-else class="personal-options">
      <ElInput v-model="search" :prefix-icon="Search" placeholder="搜索已有个人资源" clearable/>
      <button v-for="r in matches" :key="r.id" :aria-pressed="selected===r.id" @click="selected=r.id">
        <b>{{r.name}}</b><small>{{centerTab(r.type).label}}</small><Check v-if="selected===r.id" :size="16"/>
      </button>
      <p v-if="!matches.length">暂无匹配的个人资源</p>
    </div>
    <template #footer>
      <div class="picker-actions">
        <button v-if="existing.length || browse" class="other" @click="browse=!browse"><Library :size="15"/>{{browse?'新建资源':'从已有资源添加'}}</button>
        <small v-else><LockKeyhole :size="14"/>仅本人可见</small>
        <ElButton @click="emit('close')">取消</ElButton>
        <ElButton v-if="browse" type="primary" :disabled="!item" @click="item&&emit('add',item)">确认添加</ElButton>
        <ElButton v-else type="primary" @click="emit('create',choice)">下一步 <ArrowRight :size="15"/></ElButton>
      </div>
    </template>
  </ElDialog>
</template>
<style>
.el-dialog.resource-picker{padding:0;border-radius:16px;max-height:92dvh;display:flex;flex-direction:column;overflow:hidden}
.resource-picker .el-dialog__header{padding:23px 48px 20px 26px}
.resource-picker .el-dialog__title{font-size:16px;font-weight:600;color:#1c2437}
.resource-picker .el-dialog__headerbtn{top:9px;right:8px}
.resource-picker .el-dialog__body{min-height:0;overflow:auto;padding:1px 26px 23px}
.resource-picker .el-dialog__footer{border-top:1px solid #e9ecf2;padding:16px 26px}
</style>
<style scoped>
.resource-choices{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.resource-choices button,.personal-options button{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;border:1px solid #dfe5ee;border-radius:12px;min-height:129px;padding:12px 4px;color:#1c2437;background:white}
.resource-choices span,.picker-actions,.picker-actions small,.other{display:flex;align-items:center;gap:6px}
.resource-choices span{height:39px;width:39px;justify-content:center;background:color-mix(in srgb,var(--tone) 9%,white);color:var(--tone);border-radius:11px;margin-bottom:4px}
.resource-choices b{font-size:15px;font-weight:600}
.resource-choices button:hover,.personal-options button:hover{border-color:#86a5ff}
button[aria-pressed=true]{color:var(--el-color-primary);border-color:currentColor;box-shadow:0 0 0 .5px currentColor;background:#f4f7ff}
.picked{position:absolute;top:9px;right:9px;border-radius:50%;color:white;background:var(--el-color-primary);padding:2px}
small{color:#69758a;font-size:12px}
.picker-actions>:first-child{margin-right:auto}
.other{font-size:13px;color:var(--el-color-primary)}
.personal-options{display:grid;gap:8px}
.personal-options button{flex-direction:row;gap:12px;min-height:46px;justify-content:start;padding:10px 14px;overflow-wrap:anywhere;text-align:left}
.personal-options small{margin-left:auto;flex:none}
@media(max-width:590px){
 .resource-choices{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
 .resource-choices button{min-height:100px}
 .resource-choices small,.other svg{display:none}
 .picker-actions :deep(.el-button){padding-inline:10px;margin-left:0}
}
</style>
