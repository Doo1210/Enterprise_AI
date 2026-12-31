<script setup lang="ts" generic="T extends {id:string}">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronDown } from 'lucide-vue-next'
import { ElButton, ElEmpty } from 'element-plus'
import AssetCatalog from '@/business/components/AssetCatalog.vue'
import FilterTabs from '@/business/components/FilterTabs.vue'
import { useSpaces } from '../spaces/store'

const props=defineProps<{
  title:'模型'|'技能'|'工具'|'知识'|'工作流'|'MCP'|'连接器'
  rows:T[]
  describe:(row:T)=>string[]
  filters?:string[]
  category?:(row:T)=>string
}>()
const spaces=useSpaces()
const route=useRoute()
const router=useRouter()
const options=computed(()=>[
  {value:'',label:'自定义'},{value:'shared',label:'企业共享'},
  ...(props.title==='工具'?[{value:'builtin',label:'内置'}]:[]),
])
const tab=computed({
  get:()=>options.value.find(option=>option.value===route.query.tab)?.value??'',
  set:(value:string)=>{void router.push({path:route.path,query:{tab:value||undefined}})},
})
const search=computed({
  get:()=>typeof route.query.q==='string'?route.query.q:'',
  set:(q:string)=>{void router.replace({query:{...route.query,q:q||undefined}})},
})
const filter=computed({
  get:()=>props.filters?.slice(1).find(value=>value===route.query.filter)??'',
  set:(value:string)=>{void router.replace({query:{...route.query,filter:value||undefined}})},
})
const results=computed(()=>{
  const term=search.value.trim().toLowerCase()
  return props.rows.filter(row=>(!filter.value||props.category?.(row)===filter.value)
    &&(!term||props.describe(row).join(' ').toLowerCase().includes(term)))
})
const filtered=computed(()=>!!filter.value||!!search.value.trim())
const empty=computed(()=>{
  if(filtered.value)return '没有符合筛选条件的'+props.title
  return '暂无'+options.value.find(option=>option.value===tab.value)?.label+props.title
})
</script>

<template>
  <AssetCatalog v-model:search="search" class="catalog studio-catalog" :grouped="!!$slots.grouped" :directory="'studio:'+route.path+':'+spaces.current.id"
    :title="title" :type="title==='工作流'?'能力扩展':title" :search-label="'搜索'+title" :discover="false" :count="results.length">
    <template v-if="!tab&&$slots.actions" #actions><slot name="actions"/></template>
    <template #tabs><FilterTabs v-model="tab" label="资源来源" :options="options"/></template>
    <template v-if="filters" #filters>
      <div class="type-filter">
        <select v-model="filter" class="filter-field" :aria-label="filters[0]">
          <option v-for="(option,i) in filters" :key="option" :value="i?option:''">{{ option }}</option>
        </select>
        <ChevronDown :size="14" aria-hidden="true"/>
      </div>
    </template>
    <template #cards="{paging}">
      <slot name="grouped" :rows="results">
        <template v-for="row in paging.slice(results)" :key="row.id"><slot :row="row"/></template>
      </slot>
    </template>
    <template #empty>
      <ElEmpty class="asset-empty" :description="empty" :image-size="80">
        <ElButton v-if="filtered" @click="router.replace({query:{...route.query,q:undefined,filter:undefined}})">清除筛选</ElButton>
      </ElEmpty>
    </template>
  </AssetCatalog>
</template>

<style scoped>
.type-filter { position:relative; flex:none }
.type-filter select.filter-field { appearance:none; width:120px; padding-right:32px; cursor:pointer }
.type-filter svg { position:absolute; right:10px; top:50%; transform:translateY(-50%); pointer-events:none; color:var(--muted) }
.studio-catalog :deep(.asset-catalog-filters) { flex-wrap:wrap; flex-basis:min(100%,460px) }
.studio-catalog :deep(.asset-catalog-search) { flex:1 1 150px; max-width:280px }
</style>
