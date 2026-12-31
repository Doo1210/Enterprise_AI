<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import { computed, ref } from 'vue'
import { ElButton, ElInput, ElMessage } from 'element-plus'
import { Pencil, Play, Sparkles } from 'lucide-vue-next'
import type { DetailBreadcrumbParent } from '@/business/components/DetailBreadcrumbs.vue'
import PageHeader from '@/business/components/PageHeader.vue'
import AssetDetailPage from '@/business/components/asset-details/AssetDetailPage.vue'
import SkillDetail from '@/business/components/asset-details/SkillDetail.vue'
import { useBuilder } from '../smart/store'
import { kinds, referenceOnly, skillFiles, type Resource } from '../smart/objects'
import { objectLink } from '../lifecycle/quality'
import ObjectEditor from '../smart/ObjectEditor.vue'
import '../smart/shared.css'
import { categories, field, sections, version, type Category } from './details'

const props=defineProps<{item:Resource;parent:DetailBreadcrumbParent;editing:boolean;editLabel:string}>()
const emit=defineEmits<{edit:[];view:[];open:[id:string];smart:[]}>()
const b=useBuilder()
const route=useRoute(),router=useRouter()
function versions(){
  router.push({path:route.path,query:{...route.query,edit:undefined,section:'versions'}})
}
const o=computed(()=>props.item)
const c=computed(()=>o.value.config)
const skill=computed(()=>skillFiles(c.value))
const title=computed(()=>c.value.name||'未命名'+kinds[o.value.kind].title)
const directory=computed(()=>o.value.kind==='knowledge'?'知识':kinds[o.value.kind].title)
const consumers=computed(()=>b.consumers(o.value.id))
const facts=computed(()=>[
  {label:'开发空间',value:b.directory.current.name},
  {label:'当前版本',value:version(o.value)},
  {label:categories[o.value.kind as Category].field,value:field(o.value,consumers.value)||'—'},
  {label:'资源标识',value:o.value.id},
])
const references=computed(()=>consumers.value.map(item=>({id:item.id,name:item.config.name,kind:kinds[item.kind].title,to:objectLink(item)})))
const detail=computed(()=>sections(o.value,consumers.value,b.find))
const tested=ref('')
function debug(){
  const run=b.recordDebug(o.value,true)
  if(!run)return
  const errors=run.trace.filter(s=>s.error)
  tested.value=errors.length?run.output:run.output+' '+run.trace.map(t=>t.name).join(' → ')
  if(errors.length)ElMessage.warning(run.output)
  else ElMessage.success('模拟调试通过，已写入调试记录')
}
function save(){
  if(!props.editing)return
  if(b.save(o.value))tested.value=''
}
</script>
<template>
  <section v-if="o.kind==='skills'||editing" class="page-surface page-with-control-inset skill-page" :aria-label="title"
    @keydown.ctrl.s.prevent="save" @keydown.meta.s.prevent="save">
    <PageHeader :title="title" :parent="parent">
      <template #actions>
        <ElButton @click="versions">版本管理</ElButton>
        <span class="skill-grant">{{ b.directory.edit?version(o):'只读' }}</span>
        <template v-if="b.directory.edit">
          <ElButton v-if="!referenceOnly(o.kind)" :icon="Sparkles" @click="emit('smart')">在智能开发中打开</ElButton>
          <ElButton :icon="Play" @click="debug">调试</ElButton>
          <template v-if="editing">
            <ElButton @click="emit('view')">查看详情</ElButton>
            <ElButton type="primary" @click="save">保存</ElButton>
          </template>
          <ElButton v-else type="primary" :icon="Pencil" @click="emit('edit')">{{ editLabel }}</ElButton>
        </template>
      </template>
    </PageHeader>
    <p v-if="tested" class="test-result" role="status">{{ tested }}</p>
    <div v-if="o.kind==='skills'" class="page-body asset-detail-main">
      <div class="skill-fields" :class="{'is-readonly':!editing}">
        <label>技能名称<ElInput v-model="c.name" :readonly="!editing" maxlength="60" aria-label="技能名称"/></label>
        <label class="description">技能描述<ElInput v-model="c.description" :readonly="!editing" type="textarea" :rows="1" resize="none" aria-label="技能描述" maxlength="1024" :show-word-limit="editing"/></label>
        <label class="identifier">技能标识<input :value="c.skillPackage?.slug||o.id" :title="c.skillPackage?.slug||o.id" aria-label="技能标识" readonly/></label>
      </div>
      <div v-if="!editing&&references.length" class="usage">
        配置引用
        <RouterLink v-for="r in references" :key="r.id" :to="r.to">{{ r.kind }} · {{ r.name }}</RouterLink>
      </div>
      <SkillDetail :key="String(editing)" :skill="skill" :editing="editing" :start-in-editor="editing" v-model:instructions="c.code"/>
    </div>
    <div v-else class="builder-ui resource-editor">
      <ObjectEditor :item="o" standalone embedded @open="emit('open',$event)"/>
    </div>
  </section>
  <AssetDetailPage v-else :title="title" :parent="parent" :directory="directory" :description="c.description"
    :facts="facts" :references="references" :sections="detail" :can-edit="b.directory.edit" :notice="tested" class="detail-scroll">
    <template #actions>
      <ElButton @click="versions">版本管理</ElButton>
      <template v-if="b.directory.edit">
        <ElButton v-if="!referenceOnly(o.kind)" :icon="Sparkles" @click="emit('smart')">在智能开发中打开</ElButton>
        <ElButton v-if="o.kind!=='knowledge'" :icon="Play" @click="debug">{{ o.kind==='connectors'?'测试连接':'调试' }}</ElButton>
        <ElButton type="primary" :icon="Pencil" @click="emit('edit')">{{ editLabel }}</ElButton>
      </template>
      <span v-else class="skill-grant">只读</span>
    </template>
  </AssetDetailPage>
</template>
<style scoped src="../../business/views/skillDetail.css"></style>
<style scoped>
.detail-scroll { height:100%; overflow:auto }
.resource-editor { flex:1; padding-inline:var(--page-control-inline) }
.test-result { margin:6px var(--page-control-inline); padding:10px 14px; background:var(--surface-muted); border-radius:8px; overflow-wrap:anywhere }
.usage { display:flex; gap:8px 16px; flex-wrap:wrap; color:var(--muted); font-size:13px }
.usage a { color:var(--accent); overflow-wrap:anywhere }
</style>
