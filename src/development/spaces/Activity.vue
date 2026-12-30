<script setup lang="ts">
import { computed,ref } from 'vue'
import { ElButton, ElDialog, ElInput } from 'element-plus'
import { Search, Download } from '@element-plus/icons-vue'
import PageHeader from './SpaceHeader.vue'
import type { Space } from './store'
import ListPagination from '@/business/components/ListPagination.vue'
import { useListPaging } from '@/business/useListPaging'
import { useSpaces,type Activity } from './store'
import { dateLabel, daysInPeriod, exportRows } from './reports'
import SpaceFilter from './SpaceFilter.vue'

const props=defineProps<{managed?:Space}>()

const d=useSpaces()
const space=props.managed??d.current
const query=ref('')
const type=ref('')
const actor=ref('')
const period=ref('')
const selected=ref<Activity>()
const actors=computed(()=>new Map(space.events.map(e=>[e.account||e.actor,e.actor])))
const events=computed(()=>{
  const days=period.value?new Set(daysInPeriod(Number(period.value))):undefined
  const term=query.value.trim().toLowerCase()
  return space.events.filter(e=>(!days||days.has(dateLabel(e.at)))&&(!type.value||e.kind===type.value)
    &&(!actor.value||actor.value===(e.account||e.actor))&&[e.target,e.action,e.detail,e.actor,e.account].join(' ').toLowerCase().includes(term))
    .sort((a,b)=>b.at-a.at)
})
const paging=useListPaging({directory:()=>space.id+'/logs',rows:true,total:()=>events.value.length,filters:()=>[query.value,type.value,actor.value,period.value]})
function reset(){
  query.value=type.value=actor.value=period.value=''
}
function download(){
  exportRows(space.name+'-操作日志',[
    ['空间 ID','操作时间','操作人','账号','类型','操作','对象','详情'],
    ...events.value.map(e=>[space.id,dateLabel(e.at,true),e.actor,e.account||'',e.kind,e.action,e.target,e.detail]),
  ])
}
</script>
<template>
  <PageHeader :managed="managed" title="操作日志">
    <template #actions><ElButton type="primary" :icon="Download" :disabled="!events.length" @click="download">导出日志</ElButton></template>
    <div class="page-toolbar page-tab-toolbar">
      <div class="page-toolbar-filters space-filters">
        <SpaceFilter v-model="period" label="日志时间"><option value="">全部时间</option><option value="1">今天</option><option value="7">近 7 天</option><option value="30">近 30 天</option></SpaceFilter>
        <SpaceFilter v-model="type" label="日志类型"><option value="">全部类型</option><option v-for="k in ['空间','成员','权限','开发','发布']" :key="k">{{ k }}</option></SpaceFilter>
        <SpaceFilter v-model="actor" label="操作人"><option value="">全部操作人</option><option v-for="[key,name] in actors" :key="key" :value="key">{{ name }}{{ key===name?'':' · '+key }}</option></SpaceFilter>
        <ElInput v-model="query" class="app-search" :prefix-icon="Search" aria-label="搜索日志" placeholder="搜索操作或对象" clearable/>
        <button class="reset" @click="reset">重置</button>
      </div>
      <span class="count" aria-live="polite">{{ events.length }} 条记录</span>
    </div>
  </PageHeader>
  <div :ref="paging.bind" class="page-body list-scroll catalog">
    <table v-if="events.length" class="summary-table" aria-label="操作日志列表">
      <thead><tr><th>操作时间</th><th>操作人</th><th>类型</th><th>操作</th><th>对象</th><th>详情</th></tr></thead>
      <tbody>
        <tr v-for="(e,i) in paging.slice(events)" :key="i">
          <td class="full">{{ dateLabel(e.at,true) }}</td>
          <td data-label="操作人">{{ e.actor }}</td>
          <td data-label="类型">{{ e.kind }}</td>
          <td class="full"><button class="name" @click="selected=e">{{ e.action }}</button></td>
          <td data-label="对象">{{ e.target }}</td>
          <td><button class="text-action" @click="selected=e">查看详情</button></td>
        </tr>
      </tbody>
    </table>
    <p v-else class="empty">暂无符合条件的操作记录<button @click="reset">清除筛选</button></p>
  </div>
  <ListPagination :paging="paging"/>
  <ElDialog :model-value="!!selected" title="操作详情" class="spaces-dialog" width="min(480px,94vw)" align-center append-to-body @close="selected=undefined">
    <dl v-if="selected" class="details">
      <dt>开发空间</dt><dd>{{ space.name }}</dd>
      <dt>操作时间</dt><dd>{{ dateLabel(selected.at,true) }}</dd>
      <dt>操作人</dt><dd>{{ selected.actor }}{{ selected.account?' · '+selected.account:'' }}</dd>
      <dt>日志类型</dt><dd>{{ selected.kind }}</dd>
      <dt>操作</dt><dd>{{ selected.action }}</dd>
      <dt>操作对象</dt><dd>{{ selected.target }}</dd>
      <dt>补充信息</dt><dd>{{ selected.detail||'无' }}</dd>
    </dl>
  </ElDialog>
</template>
<style scoped src="../smart/catalog.css"></style>
<style scoped src="./management.css"></style>
<style scoped>
th:first-child { width:166px }
th:nth-child(3) { width:78px }
th:last-child { width:100px }
.name { text-align:left }
.name:hover { color:var(--accent) }
</style>
