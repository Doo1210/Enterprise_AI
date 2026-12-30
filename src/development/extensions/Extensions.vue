<script setup lang="ts">
import { computed,defineAsyncComponent,ref,watch } from 'vue'
import { useRoute,useRouter } from 'vue-router'
import { ElButton,ElDropdownItem,ElMessage } from 'element-plus'
import { ChevronDown,GitFork,Upload,Plus,MessagesSquare,Info,Copy,Download,Trash2,Tags,Pencil,Play } from 'lucide-vue-next'
import { themeVars } from '@/business/themeColors'
import '@/business/styles.css'
import AssistantCardAction from '@/business/components/AssistantCardAction.vue'
import DetailBreadcrumbs from '@/business/components/DetailBreadcrumbs.vue'
import { useShell } from '@/store'
import MoreActions from '../resources/MoreActions.vue'
import ResourceTable from '../resources/ResourceTable.vue'
import { version } from '../resources/details'
import { useBuilder } from '../smart/store'
import { useApplicationSidebar } from '../smart/workbenchProject'
import type { Resource } from '../smart/objects'
import { content } from './source'
import { downloadProjectFile } from '../pluginProjects'
import '../smart/shared.css'
const Editor=defineAsyncComponent(()=>import('../views/DevelopmentView.vue'))
const ObjectEditor=defineAsyncComponent(()=>import('../smart/ObjectEditor.vue'))
const Dialog=defineAsyncComponent(()=>import('./ExtensionDialog.vue'))
const shell=useShell()
const b=useBuilder()
const route=useRoute()
const router=useRouter()
const editable=computed(()=>b.directory.edit)
const items=computed(()=>b.w.objects.filter(o=>o.kind==='plugins'))
const selected=computed(()=>items.value.find(o=>o.id===route.query.object))
const sorted=computed(()=>[...items.value].sort((a,b)=>route.query.order==='name'
  ?a.config.name.localeCompare(b.config.name,'zh-CN')
  :(b.lastOpened||0)-(a.lastOpened||0)))
const home=computed(()=>({path:'/plugins',query:{filter:route.query.filter,q:route.query.q,order:route.query.order}}))
const location=(row:Resource,tab?:string)=>({path:'/plugins',query:{...home.value.query,object:row.id,tab}})
const modal=ref<{action:string;item?:Resource}>()
watch(selected,o=>{
  if(o){
    modal.value=undefined
    o.lastOpened=Date.now()
  }
},{immediate:true})
const show=(action:string,item?:Resource)=>{modal.value={action,item}}
const status=(o:Resource)=>b.dirty(o)?'未保存':o.versions[0]?.content===o.saved?'已发布':'草稿'
const order=computed({
  get:()=>route.query.order==='name'?'name':'default',
  set:value=>router.replace({query:{...route.query,order:value==='name'?value:undefined}}),
})
useApplicationSidebar(()=>selected.value)
function smart(item:Resource){
  item.lastOpened=Date.now()
  b.start(item)
  void router.push('/smart')
}
async function download(o:Resource){
  try{
    const {packageProject}=await import('@/business/pluginProjects')
    downloadProjectFile(await packageProject({name:o.config.name,...content(o.config)}))
  }catch(e){ElMessage.error((e as Error).message)}
}
</script>
<template>
  <Editor v-if="selected&&editable" :key="selected.id" :extension="selected" :home="home"
    @open-object="id=>router.push(location(b.find(id)!))" @smart="smart(selected)"/>
  <section v-else-if="selected" class="builder-ui readonly">
    <header class="row"><DetailBreadcrumbs :parent="{label:'扩展开发',to:home}" :title="selected.config.name" heading="h1"/><small>只读</small></header>
    <ObjectEditor :item="selected" standalone embedded/>
  </section>
  <div v-else class="business-root extensions" :style="themeVars(shell.logos.theme)">
    <ResourceTable title="扩展开发" noun="扩展" :icon="MessagesSquare" :columns="['扩展类型','版本']"
      :filters="['全部状态','已发布','草稿','未保存']" :category="status" :rows="sorted"
      :describe="o=>({name:o.config.name||'未命名扩展',description:o.config.description,extra:o.config.extension?.bundle})"
      :location="o=>location(o)">
      <template #actions>
        <RouterLink class="el-button" to="/work/resources/extensions?tab=session">查看目录</RouterLink>
        <template v-if="editable">
          <ElButton :icon="Upload" @click="show('导入源码')">导入源码</ElButton>
          <ElButton :icon="GitFork" @click="show('克隆仓库')">克隆仓库</ElButton>
          <ElButton type="primary" :icon="Plus" @click="show('新建会话扩展')">新建会话扩展</ElButton>
        </template>
      </template>
      <template #filters>
        <div class="sort">
          <select class="filter-field" aria-label="排序方式" v-model="order"><option value="default">最近打开</option><option value="name">扩展名称</option></select>
          <ChevronDown :size="14" aria-hidden="true"/>
        </div>
      </template>
      <template #first>会话扩展</template>
      <template #second="{row}">{{ version(row) }}<small v-if="row.builds?.length">构建 {{ row.builds[0].snapshot.tag }}</small></template>
      <template #operations="{row}">
        <template v-if="editable">
          <AssistantCardAction kind="chat" label="在智能开发中打开" text="智能开发" :name="row.config.name" @click="smart(row)"/>
          <AssistantCardAction kind="edit" secondary label="编辑扩展" text="编辑扩展" :name="row.config.name" :to="location(row)"/>
        </template>
        <AssistantCardAction v-else kind="view" label="查看源码" text="查看源码" :name="row.config.name" :to="location(row)"/>
        <MoreActions :name="row.config.name">
          <ElDropdownItem :icon="Info" @click="show('扩展信息',row)">扩展信息</ElDropdownItem>
          <template v-if="editable">
            <ElDropdownItem :icon="Pencil" @click="show('重命名',row)">重命名</ElDropdownItem>
            <ElDropdownItem :icon="Copy" @click="show('复制扩展',row)">复制扩展</ElDropdownItem>
            <ElDropdownItem divided :icon="Play" @click="router.push(location(row,'debug'))">运行并调试</ElDropdownItem>
            <ElDropdownItem :icon="Tags" @click="router.push(location(row,'versions'))">版本管理</ElDropdownItem>
            <ElDropdownItem :icon="Download" @click="download(row)">导出源码</ElDropdownItem>
            <ElDropdownItem divided :icon="Trash2" class="danger-action" @click="show('删除扩展',row)">删除扩展</ElDropdownItem>
          </template>
        </MoreActions>
      </template>
    </ResourceTable>
    <Dialog v-if="modal" v-bind="modal" :items="items" @close="modal=undefined" @open="o=>router.push(location(o))"/>
  </div>
</template>
<style scoped>
.extensions { height:100%; overflow:auto }
.extensions :deep(.actions:has(.el-dropdown) .assistant-action-text) { flex:1 1 0; padding-inline:6px }
.extensions :deep(.filters) { flex-wrap:wrap }
.sort { position:relative; width:116px }
.sort select { width:100%; appearance:none; padding-right:30px; cursor:pointer }
.sort svg { position:absolute; right:10px; top:50%; transform:translateY(-50%); pointer-events:none; color:var(--muted) }
small { display:block; margin-top:3px; color:var(--muted); font-size:12px }
.readonly { height:100% }
.readonly header { padding:16px 24px; border-bottom:1px solid var(--line) }
@container(max-width:580px){
  .extensions :deep(.page-toolbar-controls) { justify-content:flex-start }
  .extensions :deep(.page-toolbar-controls .el-icon) { display:none }
  .sort { width:105px }
}
</style>
