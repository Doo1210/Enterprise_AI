<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import AssistantCard from '@/business/components/AssistantCard.vue'
import ResourceCardField from '@/business/components/ResourceCardField.vue'
import AssetDetailPage from '@/business/components/asset-details/AssetDetailPage.vue'
import { connectorToolSection, knowledgeDocumentsFor, ownedResourceSections, skillResourceSections, type AssetDetailSection } from '@/business/assetDetailContent'
import { organizationUseGrant } from '@/business/resourceCard'
import { useAssetAccessStore } from '@/business/stores/assetAccess'
import { usePlatformStore } from '@/business/stores/platform'
import { objectLink } from '../lifecycle/quality'
import { kinds } from '../smart/objects'
import { useBuilder } from '../smart/store'
import StudioCatalog from './StudioCatalog.vue'

const props=defineProps<{title:'技能'|'工具'|'知识'|'工作流'|'连接器'}>()
const route=useRoute()
const b=useBuilder()
const access=useAssetAccessStore()
const platform=usePlatformStore()
const personal=computed(()=>b.directory.current.personal)
const list=computed(()=>({path:route.path,query:{tab:'shared',q:route.query.q}}))
type Card={id:string;name:string;description:string;available:boolean;metadata?:string;summaryOnly?:boolean;sections:()=>AssetDetailSection[]}
const cards=computed<Card[]>(()=>{
  const title=props.title
  // 内置工具使用平台统一清单，旧的模拟工具也不再作为企业授权展示。
  const builtins=new Set(title==='工具'?platform.resources.filter(item=>item.builtInTool).map(item=>item.id):[])
  const grants=new Map(b.grants.filter(item=>item.type===title&&!builtins.has(item.id)).map(item=>[item.id,item]))
  const items=new Map<string,Card>()
  if(title==='工作流'){
    const member=platform.currentUser.id
    if(personal.value&&!access.hasAccess({kind:'extension',id:'workflow'},member))return []
    for(const flow of platform.extensionDirectoryItems('workflow','',false,personal.value?member:undefined)){
      const id='workflow:'+flow.id
      if(!personal.value&&!grants.has(id))continue
      items.set(id,{id,name:flow.name,description:flow.description,available:grants.get(id)?.available??true,
        sections:()=>[...flow.overview,...flow.sections]})
    }
  }else if(title==='连接器'){
    for(const item of access.connectorDirectory){
      if(item.personal||(!personal.value&&!grants.has(item.id)))continue
      items.set(item.id,{id:item.id,name:item.name,description:item.description,metadata:item.categoryLabel,
        available:grants.get(item.id)?.available??!item.suspended,sections:()=>[connectorToolSection(item.tools)]})
    }
  }else{
    // 只有账号可查阅的资源才加载文档等详情，空间调试授权只提供目录信息。
    for(const item of platform.visibleResources){
      if(item.scope!=='organization'||item.type!==title||item.builtInTool||(!personal.value&&!grants.has(item.id)))continue
      const metadata=title==='知识'?knowledgeDocumentsFor(item).length+' 份资料':title==='工具'?item.toolIdentifier:item.skillSlug
      items.set(item.id,{id:item.id,name:item.name,description:item.description,metadata,
        available:grants.get(item.id)?.available??(item.status==='可用'),
        sections:()=>item.type==='技能'?skillResourceSections(item,false):ownedResourceSections({...item,kind:'resource'})})
    }
  }
  // 补充仅授权给团队的项目，不读取原件或连接凭据。
  for(const grant of grants.values()){
    if(items.has(grant.id))continue
    items.set(grant.id,{...grant,summaryOnly:true,description:'用于当前开发空间的智能体开发与调试。',sections:()=>[
      {title:'使用范围',description:'在智能体配置中引用该企业资源，用于开发与调试。'},
    ]})
  }
  return [...items.values()]
})
const selected=computed(()=>cards.value.find(row=>row.id===route.query.object))
const references=computed(()=>b.w.objects.filter(o=>selected.value&&o.config.enterpriseRefs?.includes(selected.value.id))
  .map(o=>({id:o.id,name:o.config.name,kind:kinds[o.kind].title,to:objectLink(o)})))
</script>
<template>
  <AssetDetailPage v-if="selected" :title="selected.name" :parent="{label:title,to:list}" :directory="selected.summaryOnly?undefined:title"
    :description="selected.description" :sections="selected.available?selected.sections():[]" :references="references"
    :unavailable="selected.available?undefined:'该企业资源暂不可用'"
    :facts="[{label:'资源类型',value:title},{label:'来源',value:'企业共享'},{label:'授权范围',value:personal?'当前账号':b.directory.current.name}]"/>
  <StudioCatalog v-else :title="title" :rows="cards" :describe="o=>[o.name,o.description,o.metadata??'']">
    <template #default="{row}">
      <AssistantCard class="object" :name="row.name" :description="row.description" :kind="title" :metadata="title==='工具'?undefined:row.metadata"
        :connector-id="title==='连接器'?row.id:undefined" :status="row.available?undefined:'暂不可用'"
        :grant="row.available?organizationUseGrant:undefined" :detail="{path:list.path,query:{...list.query,object:row.id}}">
        <template v-if="title==='工具'&&row.metadata" #subtitle>
          <ResourceCardField identifier :text="row.metadata" class="tool-identifier"/>
        </template>
      </AssistantCard>
    </template>
  </StudioCatalog>
</template>
<style scoped>
.tool-identifier { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--text-secondary); font-size:12px }
</style>
