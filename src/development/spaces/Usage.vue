<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElButton } from 'element-plus'
import { Download } from '@element-plus/icons-vue'
import { MessagesSquare, Coins, FlaskConical } from 'lucide-vue-next'
import PageHeader from './SpaceHeader.vue'
import type { Space } from './store'
import ListPagination from '@/business/components/ListPagination.vue'
import { useListPaging } from '@/business/useListPaging'
import SpaceFilter from './SpaceFilter.vue'
import { useSpaces } from './store'
import { aggregate,daysInPeriod,exportRows,type Dimension,type Metric } from './reports'

const props=defineProps<{managed?:Space}>()

const d=useSpaces()
const space=props.managed??d.current
const period=ref('7')
const model=ref('')
const app=ref('')
const metrics=[['calls','模型调用次数',MessagesSquare],['tokens','Token 消耗',Coins],['tests','调试与评测次数',FlaskConical]] as const
const privateView=!!props.managed&&space.personal
const usage=computed(()=>privateView?space.usage.map(row=>({...row,label:''})):space.usage)
const dimensions:Partial<Record<Dimension,string>>={...privateView?{}:{label:'应用或资源'},model:'模型',date:'日期'}
const dimension=ref<Dimension>(privateView?'model':'label')
const metric=ref<Metric>('calls')
const dates=computed(()=>daysInPeriod(Number(period.value)))
const data=computed(()=>aggregate(usage.value.filter(r=>(!app.value||r.label===app.value)&&(!model.value||r.model===model.value)),dates.value,dimension.value,metric.value))
const peak=computed(()=>Math.max(1,...data.value.daily.map(r=>r[metric.value])))
const paging=useListPaging({directory:()=>space.id+'/usage',rows:true,total:()=>data.value.detail.length,
  filters:()=>[period.value,model.value,app.value,dimension.value,metric.value]})
function reset(){
  period.value='7'
  app.value=model.value=''
}
function download(){
  exportRows(space.name+'-用量统计',[
    ['空间 ID','起始日期','结束日期','对象筛选','模型筛选',dimensions[dimension.value]!,...metrics.map(m=>m[1])],
    ...data.value.detail.map(row=>[space.id,dates.value[0],dates.value.at(-1)!,app.value||'全部',model.value||'全部',row.name,...metrics.map(([key])=>row[key])]),
  ])
}
</script>
<template>
  <PageHeader :managed="managed" title="用量统计">
    <template #actions><ElButton type="primary" :icon="Download" :disabled="!data.detail.length" @click="download">导出明细</ElButton></template>
    <div class="page-toolbar page-tab-toolbar">
      <div class="page-toolbar-filters space-filters">
        <SpaceFilter v-model="period" label="统计周期"><option value="1">今天</option><option value="7">近 7 天</option><option value="30">近 30 天</option></SpaceFilter>
        <SpaceFilter v-if="!privateView" v-model="app" label="筛选对象"><option value="">全部对象</option><option v-for="v in new Set(usage.map(e=>e.label))" :key="v">{{ v }}</option></SpaceFilter>
        <SpaceFilter v-model="model" label="筛选模型"><option value="">全部模型</option><option v-for="v in new Set(usage.map(e=>e.model))" :key="v">{{ v }}</option></SpaceFilter>
        <button class="reset" @click="reset">重置</button>
      </div>
      <span class="count">本地模拟 · Token 为估算值</span>
    </div>
  </PageHeader>
  <div :ref="paging.bind" class="page-body list-scroll catalog">
    <div class="metrics">
      <button v-for="[key,title,icon] in metrics" :key="key" :aria-pressed="metric===key" @click="metric=key">
        <span><component :is="icon" :size="16"/>{{ title }}</span>
        <strong>{{ data.totals[key].toLocaleString() }}</strong>
      </button>
    </div>
    <section class="trend" v-if="period!=='1'">
      <h2>{{ metrics.find(m=>m[0]===metric)?.[1] }}趋势</h2>
      <div class="chart">
        <div v-for="(r,i) in data.daily" :key="r.date" :title="r.date+' · '+r[metric].toLocaleString()">
          <div class="bar" :style="{height:(100*r[metric]/peak)+'%'}"><small v-if="period==='7'">{{ r[metric].toLocaleString() }}</small></div>
          <span v-if="period==='7'||i%5===2">{{ r.date.slice(5).replace('-','/') }}</span>
        </div>
      </div>
    </section>
    <div class="breakdown">
      <h2>用量明细</h2>
      <nav class="page-tabs" aria-label="汇总方式">
        <button v-for="(name,key) in dimensions" :key="key" class="page-tab" :aria-pressed="key===dimension" @click="dimension=key">按{{ name }}</button>
      </nav>
    </div>
    <table v-if="data.detail.length" class="summary-table" aria-label="用量明细">
      <thead><tr><th>{{ dimensions[dimension] }}</th><th v-for="[key,title] in metrics" :key="key">{{ title }}</th></tr></thead>
      <tbody><tr v-for="row in paging.slice(data.detail)" :key="row.name">
        <td class="full name-cell">{{ row.name }}</td>
        <td v-for="[key,title] in metrics" :key="key" :data-label="title" :class="{highlight:key===metric}">{{ row[key].toLocaleString() }}</td>
      </tr></tbody>
    </table>
    <p v-else class="empty">所选范围暂无用量记录<button v-if="app||model||period!=='7'" @click="reset">清除筛选</button></p>
  </div>
  <ListPagination :paging="paging"/>
</template>
<style scoped src="../smart/catalog.css"></style>
<style scoped src="./management.css"></style>
<style scoped>
.metrics { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:14px; margin-bottom:20px }
.metrics button { border-radius:10px; border:1px solid var(--line); padding:16px 20px; text-align:left }
.metrics button span { color:var(--muted); display:flex; align-items:center; gap:8px; font-size:13px }
.metrics button[aria-pressed=true] { background:color-mix(in srgb,var(--accent) 4%,var(--surface)); border-color:color-mix(in srgb,var(--accent) 48%,var(--line)) }
.metrics button[aria-pressed=true] span,.highlight { color:var(--accent) }
.metrics strong { display:block; font-size:25px; margin-top:8px; font-weight:600; overflow-wrap:anywhere }
h2 { font-size:15px; margin:0; font-weight:600 }
.trend { padding:16px 20px 12px; border:1px solid var(--line); border-radius:10px }
.chart { height:144px; display:flex; margin:34px 0 24px; background:repeating-linear-gradient(var(--surface-muted) 0 1px,transparent 1px 25%); border-bottom:1px solid var(--line) }
.chart>div { position:relative; flex:1; display:flex; align-items:end; justify-content:center }
.bar { width:min(48%,42px); background:color-mix(in srgb,var(--accent) 72%,var(--surface)); border-radius:4px 4px 0 0; display:flex; justify-content:center }
.chart>div:hover .bar { background:var(--accent) }
.chart span,.bar small { color:var(--muted); font-size:12px; position:absolute; bottom:-22px; white-space:nowrap }
.bar small { position:relative; bottom:20px; color:var(--text-secondary) }
.breakdown { display:flex; align-items:center; flex-wrap:wrap; gap:8px 16px; margin:18px 0 10px }
.breakdown nav { padding:0 }
th:not(:first-child) { width:22% }
.name-cell { font-weight:600; color:var(--text) }
td { font-variant-numeric:tabular-nums }
@container (max-width:610px) {
  .trend { padding:12px 6px }
  .metrics { gap:5px }
  .metrics button { padding:12px 2px; text-align:center }
  .metrics button span { font-size:11px; justify-content:center }
  .metrics svg { display:none }
  .metrics strong { font-size:15px }
  .chart span,.bar small { font-size:10px }
}
</style>
