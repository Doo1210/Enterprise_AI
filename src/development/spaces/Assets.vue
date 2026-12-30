<script setup lang="ts">
import { computed,ref } from 'vue'
import { useAdminListQuery } from '@/business/adminListQuery'
import { useListPaging } from '@/business/useListPaging'
import ListPagination from '@/business/components/ListPagination.vue'
import { Search } from 'lucide-vue-next'
import { kinds,types } from '../smart/objects'
import type { Space } from './store'
import { spaceInventory } from './inventory'
import PageHeader from './SpaceHeader.vue'
import SpaceFilter from './SpaceFilter.vue'
const props=defineProps<{managed:Space}>()
const kind=useAdminListQuery().field('kind')
const query=ref('')
const items=spaceInventory(props.managed).items
const rows=computed(()=>items.filter(item=>(!kind.value||item.kind===kind.value)&&item.name.toLowerCase().includes(query.value.trim().toLowerCase())))
const paging=useListPaging({directory:props.managed.id+'/assets',rows:true,total:()=>rows.value.length,filters:()=>[kind.value,query.value]})
</script>
<template>
  <PageHeader :managed="managed" title="应用与资源">
    <div class="page-toolbar page-tab-toolbar">
      <div class="page-toolbar-filters space-filters">
        <SpaceFilter v-model="kind" label="筛选类型"><option value="">全部类型</option><option v-for="k in types" :key="k" :value="k">{{ kinds[k].title }}</option></SpaceFilter>
        <el-input v-model="query" class="app-search" :prefix-icon="Search" placeholder="搜索应用或资源" clearable/>
      </div><span class="count">{{ rows.length }} 项</span>
    </div>
  </PageHeader>
  <div :ref="paging.bind" class="page-body list-scroll catalog">
    <table class="summary-table" v-if="rows.length" aria-label="空间应用与资源">
      <thead><tr><th>名称</th><th>类型</th><th>最新版本</th><th>版本数量</th></tr></thead>
      <tbody><tr v-for="item in paging.slice(rows)" :key="item.id">
        <td class="full"><div class="summary"><span class="app-icon"><component :is="kinds[item.kind].icon" :size="18"/></span>{{ item.name }}</div></td>
        <td>{{ kinds[item.kind].title }}</td><td>{{ item.version||'未发布' }}</td><td data-label="版本数量">{{ item.count }}</td>
      </tr></tbody>
    </table>
    <el-empty v-else description="暂无匹配的应用或资源"/>
  </div>
  <ListPagination :paging="paging"/>
</template>
<style scoped src="../smart/catalog.css"></style>
<style scoped src="./management.css"></style>
