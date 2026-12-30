<script setup lang="ts">
import { computed } from 'vue'
import { ElButton } from 'element-plus'
import type { DetailBreadcrumbParent } from '@/business/components/DetailBreadcrumbs.vue'
import PageHeader from '@/business/components/PageHeader.vue'
import AssetDialog from '@/business/components/AssetDialog.vue'
import AssetDetailPage from '@/business/components/asset-details/AssetDetailPage.vue'
import SkillDetail from '@/business/components/asset-details/SkillDetail.vue'
import McpToolList from '@/business/components/McpToolList.vue'
import { connectorToolSection, knowledgeDocumentsFor, type AssetDetailSection } from '@/business/assetDetailContent'
import { mcpOperations } from '@/business/connectorTools'
import { useAssetAccessStore } from '@/business/stores/assetAccess'
import { useOrganizationAdminStore } from '@/business/stores/organizationAdmin'
import { usePlatformStore } from '@/business/stores/platform'
import { themeVars } from '@/business/themeColors'
import { operations,inputTypes } from '@/business/personalDefinition'
import { toolUsage } from '@/business/toolPresentation'
import { needsAuth, type Resource } from './catalog'
import { centerTab, resourceCard, resourceDialogType } from './resourceCenter'
import { usePortal } from './store'

const { item, parent } = defineProps<{ item:Resource; parent:DetailBreadcrumbParent }>()
const emit=defineEmits<{close:[];activate:[resource:Resource];remove:[resource:Resource]}>()
const portal=usePortal()
const platform=usePlatformStore()
const access=useAssetAccessStore()
const organization=useOrganizationAdminStore()
const theme=computed(()=>themeVars(organization.appearance.theme))
const dialogType=computed(()=>resourceDialogType(item))
const tab=computed(()=>centerTab(item.type))
const card=computed(()=>resourceCard(item))
const id=computed(()=>item.id.replace(/^directory:/,''))
const source=computed(()=>item.directory ? platform.visibleResources.find(r=>r.id===id.value) : undefined)
const pending=computed(()=>needsAuth(item)&&!item.authorized)
const status=computed(()=>!item.owned?'未添加':pending.value?'待授权':item.enabled?'已启用':'已停用')
const action=computed(()=>item.owned ? pending.value?'去授权':'资源配置' : '添加')
const facts=computed(()=>[
  {label:'资源类型',value:tab.value.label},
  {label:'来源',value:card.value.origin},
  {label:'分类',value:card.value.category},
  {label:'状态',value:status.value},
  ...(item.owned?[{label:'生效范围',value:item.scope}]:[]),
  ...(item.toolIdentifier?[{label:'调用名',value:item.toolIdentifier}]:[]),
])
const references=computed(()=>portal.allAgents.filter(a=>a.id==='general'
  ? item.owned && item.enabled && !pending.value && item.scope!=='仅工作台'
  : a.builtins.includes(item.id)).map(a=>({id:a.id,kind:'智能体',name:a.name})))
const tools=computed(()=>mcpOperations[id.value] ?? access.connectorTools(id.value))
const endpoint=computed(()=>platform.myMcpConnections.find(c=>c.id===id.value)?.endpoint)
const usage=computed(()=>source.value?.type==='工具' ? toolUsage(source.value) : undefined)
const skillFiles=computed(()=>{
  if(source.value && platform.resourceAccess(source.value.id).canEdit)return source.value
})
const instructions=computed(()=>skillFiles.value?.skillInstructions ?? '')
const sections=computed<AssetDetailSection[]>(()=>{
  const def=item.definition
  if(def?.kind==='工作流')return [
    {title:'流程步骤',steps:['接收输入 '+def.input,def.tool?'调用工具 · '+def.tool:'直接判断输入','条件分支 · '+def.operator+' '+def.threshold]},
    {title:'分支结果',entries:[{title:'满足条件',text:def.yes},{title:'不满足条件',text:def.no}]},
  ]
  if(def?.kind==='连接器')return [{title:'本人账号',description:def.app+' · '+def.account+'（模拟授权）'}]
  if(item.type==='工作流')return item.workflowSections ?? []
  if(item.type==='知识库'){
    const documents=knowledgeDocumentsFor(source.value ?? {id:id.value})
    return [
      {title:'知识文档',entries:documents},
      {title:'使用与引用',steps:['在兼容的会话或工作台中说明要查询的主题。','按文档标题、章节或关键词查找依据。','核对引用文档的版本和适用范围。']},
    ]
  }
  return [
    {title:'相关连接',columns:['连接名称','授权状态','调用身份'],rows:[[item.name,item.authorized?'已授权':'未授权','演示账号']]},
    connectorToolSection(tools.value),
    {title:'使用说明',description:'添加后可在智能助理和兼容的工作台中调用。当前原型仅模拟授权，不会连接外部系统。'},
  ]
})
</script>

<template>
  <div v-if="!dialogType" class="business-root resource-detail" :style="theme">
    <section v-if="item.type==='技能'" class="page-surface page-with-control-inset skill-page" :aria-label="item.name">
      <PageHeader :parent="parent" :title="item.name">
        <template #actions>
          <span class="skill-state">{{ card.origin }} · {{ status }}</span>
          <ElButton v-if="item.owned" @click="emit('remove',item)">移除</ElButton>
          <ElButton type="primary" @click="emit('activate',item)">{{ action }}</ElButton>
        </template>
      </PageHeader>
      <div class="page-body skill-body">
        <dl class="skill-fields">
          <div><dt>技能名称</dt><dd>{{ item.name }}</dd></div>
          <div class="description"><dt>技能描述</dt><dd>{{ item.desc }}</dd></div>
          <div><dt>技能标识</dt><dd class="identifier" :title="source?.skillSlug || id">{{ source?.skillSlug || id }}</dd></div>
        </dl>
        <SkillDetail :skill="skillFiles" :editing="false" :instructions="skillFiles?instructions:''">
          <template #usage>
            <p>{{ item.desc }}</p>
            <p>添加后，在智能助理或兼容的工作台中说明任务目标和需要处理的资料，即可按需使用「{{ item.name }}」。</p>
          </template>
        </SkillDetail>
      </div>
    </section>
    <AssetDetailPage v-else :parent="parent" :title="item.name" :directory="tab.label"
      :description="item.desc" :facts="facts" :sections="sections" :references="references">
      <template #actions>
        <ElButton v-if="item.owned" @click="emit('remove',item)">移除</ElButton>
        <ElButton type="primary" @click="emit('activate',item)">{{ action }}</ElButton>
      </template>
    </AssetDetailPage>
  </div>
  <AssetDialog v-else class="business-root portal-resource-dialog" :style="theme" :model-value="true"
    :type="dialogType" :title="item.name" :parent-label="parent.label" :description="usage?.scope===item.desc?undefined:item.desc" :facts="facts"
    :compact="item.type!=='MCP 服务'" @update:model-value="emit('close')">
    <template v-if="item.type==='MCP 服务'">
      <section v-if="endpoint" class="asset-dialog-section"><h3>服务地址</h3><p>{{ endpoint }}</p></section>
      <section class="asset-dialog-section">
        <h3>工具列表（{{ tools.length }}）</h3>
        <McpToolList v-if="tools.length" :tools="tools"/>
        <p v-else>暂无已登记的工具。原型不会向服务地址发起请求。</p>
      </section>
    </template>
    <section v-else-if="item.definition?.kind==='工具'" class="asset-dialog-section">
      <h3>输入参数</h3><p>{{item.definition.input}} · {{inputTypes[item.definition.inputType]}} · {{item.definition.required?'必填':'可选'}}</p>
      <h3>处理方式</h3><p>{{operations[item.definition.operation]}}</p><h3>输出字段</h3><p>{{item.definition.output}}</p>
    </section>
    <template v-else-if="usage">
      <section class="asset-dialog-section"><h3>操作范围</h3><p>{{ usage.scope }}</p></section>
      <section class="asset-dialog-section"><h3>使用限制</h3><p>{{ usage.limit }}</p></section>
    </template>
    <template #footer>
      <ElButton v-if="item.owned" @click="emit('remove',item)">移除</ElButton>
      <ElButton @click="emit('close')">关闭</ElButton>
      <ElButton type="primary" @click="emit('activate',item)">{{ action }}</ElButton>
    </template>
  </AssetDialog>
</template>

<style>
.portal-resource-dialog.el-dialog { display:flex; flex-direction:column; max-height:calc(100dvh - 24px) }
.portal-resource-dialog .el-dialog__body { overflow:auto; min-height:0 }
.portal-resource-dialog .asset-dialog-content { max-height:none }
.portal-resource-dialog .asset-dialog-facts { grid-template-columns:repeat(2,minmax(0,1fr)) }
</style>
<style scoped>
.resource-detail { height:100%; min-width:0; overflow:auto }
.resource-detail :deep(.page-title-start) { max-width:100% }
.skill-page,.skill-body { display:flex; flex-direction:column; min-height:0 }
.skill-page { height:100% }
.skill-page :deep(.page-controls) { flex:none }
.skill-body { flex:1; gap:16px; padding-bottom:20px; overflow:auto }
.skill-state { color:var(--muted); font-size:13px }
.skill-fields { display:grid; flex:none; grid-template-columns:25% minmax(0,1fr) fit-content(26%); gap:10px 20px; margin:0 }
.skill-fields div { display:flex; gap:8px; min-width:0; font-size:13px; line-height:22px }
.skill-fields dt { flex:none; padding-block:5px }
.skill-fields dd { flex:1; min-width:0; margin:0; padding:5px 10px; background:var(--surface-muted); border-radius:6px; overflow-wrap:anywhere }
.skill-fields .identifier { color:var(--text-secondary); background:transparent; font-family:ui-monospace,monospace; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; padding-inline:0 }
@container (max-width:940px) {
  .skill-fields { grid-template-columns:1fr fit-content(42%) }
  .skill-fields .description { grid-area:2/1/3/-1 }
}
@container (max-width:580px) {
  .skill-fields { grid-template-columns:minmax(0,1fr); gap:6px }
  .skill-body { gap:12px }
}
</style>
