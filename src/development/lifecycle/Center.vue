<script setup lang="ts">
import { ref, watch } from 'vue'
import { ElInput } from 'element-plus'
import { Search } from '@element-plus/icons-vue'
import { Inbox } from 'lucide-vue-next'
import { useShell } from '@/store'
import PageHeader from '@/business/components/PageHeader.vue'
import ListPagination from '@/business/components/ListPagination.vue'
import { useListPaging } from '@/business/useListPaging'
import { themeVars } from '@/business/themeColors'
import '@/business/styles.css'
import './center.css'

const props=defineProps<{ title:string; tabs:string[]; total:number; columns:string[]; placeholder:string; filters?:string[]; empty:string }>()
const tab=defineModel<string>('tab',{required:true})
const query=defineModel<string>('query',{required:true})
const filter=defineModel<string>('filter',{required:true})
const shell=useShell()
const paging=useListPaging({directory:()=>shell.spaceId+'/'+props.title+'/'+tab.value,rows:true,
  total:()=>props.total,filters:()=>[query.value,filter.value]})
const nav=ref<HTMLElement>()
watch(tab,()=>{
  query.value=filter.value=''
  nav.value?.querySelector('[aria-current]')?.scrollIntoView({block:'nearest',inline:'nearest'})
},{flush:'post'})
</script>

<template>
  <div class="business-root lc-center" :style="themeVars(shell.logos.theme)">
    <section class="page-surface page-with-control-inset list-page">
      <PageHeader :title="title">
        <template #actions><slot name="actions"/></template>
        <nav ref="nav" class="page-tabs" :aria-label="title">
          <button v-for="item in tabs" :key="item" class="page-tab" :aria-current="tab===item?'page':undefined" @click="tab=item">{{ item }}</button>
        </nav>
        <div class="page-toolbar page-tab-toolbar">
          <div class="page-toolbar-filters">
            <ElInput v-model="query" :aria-label="placeholder" :placeholder="placeholder" :prefix-icon="Search" clearable/>
            <select v-if="filters?.length" class="filter-field" v-model="filter" :aria-label="filters[0]">
              <option v-for="(opt,i) in filters" :key="opt" :value="i?opt:''">{{ opt }}</option>
            </select>
          </div>
          <span class="lc-count">共 {{ total }} 条</span>
        </div>
      </PageHeader>
      <div v-if="total" :ref="paging.bind" class="page-body list-scroll">
        <table :aria-label="tab">
          <thead><tr><th v-for="col in columns" :key="col">{{ col }}</th></tr></thead>
          <tbody><slot :slice="paging.slice"/></tbody>
        </table>
      </div>
      <div v-else class="lc-empty">
        <Inbox :size="34"/>
        <template v-if="query||filter">没有符合条件的记录<button class="lc-link" @click="query=filter=''">清除筛选</button></template>
        <template v-else>{{ empty }}<slot name="empty"/></template>
      </div>
      <ListPagination :paging="paging"/>
    </section>
  </div>
</template>
