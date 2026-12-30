<script setup lang="ts" generic="T extends {id:string}">
import { computed } from 'vue'
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router'
import { ElInput } from 'element-plus'
import { Search } from '@element-plus/icons-vue'
import { ChevronDown, type LucideIcon } from 'lucide-vue-next'
import PageHeader from '@/business/components/PageHeader.vue'
import ListPagination from '@/business/components/ListPagination.vue'
import { useListPaging } from '@/business/useListPaging'
import { useSpaces } from '../spaces/store'

const props=defineProps<{
  title:string; noun:string; icon:LucideIcon; columns:[string,string]; rows:T[]
  filters:string[]; category:(row:T)=>string; describe:(row:T)=>{name:string;description:string;extra?:string}
  location?:(row:T)=>RouteLocationRaw
}>()
const emit=defineEmits<{open:[row:T]}>()
const route=useRoute()
const router=useRouter()
const spaces=useSpaces()
const param=(key:string)=>computed({
  get:()=>typeof route.query[key]==='string'?route.query[key] as string:'',
  set:(value:string)=>router.replace({query:{...route.query,[key]:value||undefined}}),
})
function openRow(event:MouseEvent,row:T){
  if((event.target as Element).closest('a,button,.operations')||window.getSelection()?.toString())return
  if(props.location)void router.push(props.location(row))
  else emit('open',row)
}
const search=param('q')
const filter=param('filter')
const results=computed(()=>{
  const term=search.value.trim().toLowerCase()
  return props.rows.filter(row=>{
    if(filter.value&&filter.value!==props.category(row))return false
    const {name,description,extra}=props.describe(row)
    return [name,description,extra].join(' ').toLowerCase().includes(term)
  })
})
const paging=useListPaging({directory:()=>route.path+'/'+spaces.current.id,rows:true,
  total:()=>results.value.length,filters:()=>[search.value,filter.value]})
</script>

<template>
  <section class="page-surface page-with-control-inset list-page" :aria-label="title">
    <PageHeader :title="title">
      <template #actions><slot name="actions"/></template>
      <div class="page-toolbar page-tab-toolbar">
        <div class="page-toolbar-filters filters">
          <div class="type-filter">
            <select v-model="filter" class="filter-field" :aria-label="filters[0]">
              <option v-for="(option,i) in filters" :key="option" :value="i?option:''">{{ option }}</option>
            </select>
            <ChevronDown :size="14" aria-hidden="true"/>
          </div>
          <slot name="filters"/>
          <ElInput v-model="search" class="app-search" :prefix-icon="Search" :aria-label="'搜索'+title" placeholder="搜索名称或描述" clearable/>
        </div>
        <span class="count" aria-live="polite">{{ results.length }} 个{{ /^[A-Z]/.test(noun)?' '+noun:noun }}</span>
      </div>
    </PageHeader>
    <div v-if="results.length" :ref="paging.bind" class="page-body list-scroll catalog">
      <table :aria-label="title+'列表'">
        <thead><tr><th>{{ noun }}名称</th><th>{{ columns[0] }}</th><th>{{ columns[1] }}</th><th>操作</th></tr></thead>
        <tbody>
          <tr v-for="row in paging.slice(results)" :key="row.id" class="object" @click="openRow($event,row)">
            <td class="identity">
              <div class="summary">
                <span class="app-icon"><component :is="icon" :size="20"/></span>
                <div class="info">
                  <div class="name">
                    <RouterLink v-if="location" :to="location(row)" :title="describe(row).name">{{ describe(row).name }}</RouterLink>
                    <button v-else :title="describe(row).name" @click="emit('open',row)">{{ describe(row).name }}</button>
                    <slot name="suffix" :row="row"/>
                  </div>
                  <p v-if="describe(row).description" :title="describe(row).description">{{ describe(row).description }}</p>
                </div>
              </div>
            </td>
            <td><slot name="first" :row="row"/></td>
            <td class="version"><slot name="second" :row="row"/></td>
            <td class="operations"><div class="actions"><slot name="operations" :row="row"/></div></td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-else class="empty">{{ filter||search.trim()?'没有符合筛选条件的'+noun:'暂无可用的'+noun }}
      <button v-if="filter||search.trim()" @click="router.replace({query:{...route.query,q:undefined,filter:undefined}})">清除筛选</button>
    </p>
    <ListPagination :paging="paging"/>
  </section>
</template>

<style scoped src="../smart/catalog.css"></style>
<style scoped>
.name button { text-align:left; white-space:nowrap; overflow:hidden; text-overflow:ellipsis }
.name button:hover,.empty button { color:var(--accent) }
.empty button { margin-inline-start:10px }
td { overflow-wrap:anywhere }
td:not(.operations) { cursor:pointer }
.actions:has(.el-dropdown) :deep(.assistant-action-text) { flex:0 0 110px }
.actions { flex-wrap:wrap }
@media(max-width:800px){ .catalog { padding-inline-start:26px } }
</style>
