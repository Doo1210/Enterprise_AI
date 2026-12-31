<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CodeXml, Plus, Upload } from 'lucide-vue-next'
import { ElButton, ElMessage } from 'element-plus'
import { dshTools } from '@/business/dshTools'
import ToolCatalogGroups from '@/business/components/ToolCatalogGroups.vue'
import AssistantCardAction from '@/business/components/AssistantCardAction.vue'
import SkillImportDialog from '@/business/components/SkillImportDialog.vue'
import KnowledgeLibraryEditor from '@/business/components/KnowledgeLibraryEditor.vue'
import type { KnowledgeLibraryDraft } from '@/business/stores/organizationAdmin'
import type { ImportedSkill } from '@/business/skillPackage'
import VersionManager from '../lifecycle/VersionManager.vue'
import { objectLink } from '../lifecycle/quality'
import { kinds, referenceOnly, type Resource } from '../smart/objects'
import { useBuilder } from '../smart/store'
import StudioCatalog from './StudioCatalog.vue'
import EnterpriseResources from './EnterpriseResources.vue'
import AssistantCard from '@/business/components/AssistantCard.vue'
import ResourceDetail from './ResourceDetail.vue'
import { categories, documents, field, skillConfig, version, type Category } from './details'

const b=useBuilder()
const route=useRoute()
const router=useRouter()
const kind=route.path.slice(1) as Category
const meta=categories[kind]
const noun=kinds[kind].title
const title=({skills:'技能',tools:'工具',flows:'工作流',knowledge:'知识',connectors:'连接器'} as const)[kind]
const items=computed(()=>b.w.objects.filter(o=>o.kind===kind))
const selected=computed(()=>items.value.find(o=>o.id===route.query.object))
const list=computed(()=>({path:'/'+kind,query:{q:route.query.q,filter:route.query.filter}}))
const location=(o:Resource,edit=false)=>({path:list.value.path,query:{...list.value.query,object:o.id,edit:edit?'1':undefined}})
const editable=computed(()=>b.directory.edit)
const editing=computed(()=>editable.value&&route.query.edit==='1'&&kind!=='knowledge')
const category=(o:Resource)=>version(o).startsWith('v')?'已发布':version(o)
const importing=ref(false)
const knowledgeOpen=ref(false)
const library=ref<Resource>()
function configure(o?:Resource){
  library.value=o
  knowledgeOpen.value=true
}
function edit(o:Resource){
  if(kind==='knowledge')configure(o)
  else void router.push(location(o,true))
}
function start(o:Resource){
  b.start(o)
  void router.push('/smart')
}
function create(){
  if(kind==='knowledge')return configure()
  let index=items.value.length+1
  while(items.value.some(o=>o.config.name==='新'+noun+' '+index))index++
  edit(b.create(kind,'新'+noun+' '+index,false))
}
function importSkill(skill:ImportedSkill){
  if(items.value.some(o=>o.config.name===skill.name||o.config.skillPackage?.slug===skill.skillSlug))
    throw new Error('当前空间已有同名或相同标识的技能。')
  const o=b.create('skills',skill.name,false,skillConfig(skill))
  void router.push(location(o))
  return o.config
}
const knowledgeDraft=computed(()=>{
  const o=library.value
  return o?{name:o.config.name,description:o.config.description,documents:documents(o)}:undefined
})
function saveLibrary(draft:KnowledgeLibraryDraft){
  const o=library.value
  const name=draft.name.trim()
  if(!editable.value||!name||items.value.some(x=>x!==o&&x.config.name===name))return
  const docs=draft.documents.map(d=>({...d,title:d.title.trim(),text:d.text.trim(),meta:d.meta?.trim()}))
  if(docs.some(d=>!d.title||!d.text||d.paragraphs?.some(p=>!p.heading.trim()||!p.body.trim()))||
    new Set(docs.map(d=>d.title)).size!==docs.length)return
  const values={name,description:draft.description.trim(),documents:docs,prompt:''}
  if(!o)return b.create('knowledge',name,false,values).id
  Object.assign(o.config,values)
  if(b.save(o,'silent'))return o.id
}
function openLibrary(id:string){
  const o=b.find(id)
  if(o&&o!==selected.value)void router.push(location(o))
}
function openRelated(id:string){
  const item=b.find(id)
  if(item)void router.push(objectLink(item))
  else ElMessage.warning('该资源已不可用')
}
</script>

<template>
  <StudioCatalog v-if="kind==='tools'&&route.query.tab==='builtin'" title="工具" :rows="dshTools"
    :describe="tool=>[tool.name,tool.description,tool.toolIdentifier,tool.purpose,tool.condition??'','内置工具']">
    <template #grouped="{rows}"><ToolCatalogGroups :tools="rows" hide-builtin-tag/></template>
  </StudioCatalog>
  <EnterpriseResources v-else-if="route.query.tab==='shared'" :title="title"/>
  <VersionManager v-else-if="selected&&route.query.section==='versions'" :key="[b.directory.current.id,b.directory.me,selected.id].join('/')"
    :item="selected" :parent="{label:title,to:list}"/>
  <ResourceDetail v-else-if="selected" :key="selected.id" :item="selected" :parent="{label:title,to:list}"
    :editing="editing" :edit-label="meta.edit" @edit="edit(selected)" @smart="start(selected)"
    @view="router.replace(location(selected))" @open="openRelated"/>
  <StudioCatalog v-else :title="title" :rows="items" :filters="['全部状态','已发布','草稿','未保存']"
    :category="category" :describe="o=>[o.config.name,o.config.description,o.config.skillPackage?.slug??'']">
    <template v-if="editable" #actions>
      <RouterLink class="el-button" :to="meta.directory">{{ kind==='flows'?'场景联调':'查看目录' }}</RouterLink>
      <ElButton v-if="kind==='skills'" :icon="Upload" @click="importing=true">导入技能</ElButton>
      <ElButton type="primary" :icon="Plus" @click="create">新建{{ noun }}</ElButton>
    </template>
    <template #default="{row}">
      <AssistantCard class="object" :kind="title" :name="row.config.name||'未命名'+noun" :detail="location(row)"
        :description="row.config.description||'暂无用途说明'" :metadata="[field(row,b.consumers(row.id)),version(row)].join(' · ')">
        <template v-if="row.sample&&editable" #switch>
          <RouterLink class="sample-link" :to="{path:'/smart',query:{app:row.sample}}"
            role="button" :aria-label="'打开 '+row.config.name+' 代码编辑器'" title="打开示例代码编辑器"><CodeXml :size="16"/></RouterLink>
        </template>
        <template v-if="editable" #actions>
          <AssistantCardAction v-if="!referenceOnly(kind)" kind="chat" label="在智能开发中打开" text="智能开发" :name="row.config.name" @click="start(row)"/>
          <AssistantCardAction v-else kind="view" label="查看详情" text="查看详情" :name="row.config.name" :to="location(row)"/>
          <AssistantCardAction :kind="referenceOnly(kind)?'configure':'edit'" secondary
            :text="meta.edit" :label="meta.edit" :name="row.config.name" @click="edit(row)"/>
        </template>
      </AssistantCard>
    </template>
  </StudioCatalog>
  <SkillImportDialog v-if="kind==='skills'&&editable" v-model="importing" :import-studio="importSkill"/>
  <KnowledgeLibraryEditor v-if="kind==='knowledge'&&editable" v-model="knowledgeOpen" via="studio"
    :resource-id="library?.id" :studio-draft="knowledgeDraft" :save-studio="saveLibrary" @saved="openLibrary"/>
</template>
<style scoped>
.sample-link { display:grid; place-items:center; color:var(--muted) }
.sample-link:hover { color:var(--accent) }
</style>
