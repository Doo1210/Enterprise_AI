<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElButton, ElDialog } from 'element-plus'
import { useBuilder } from '../smart/store'
import { dateLabel } from '../spaces/store'
import { objectLink, rate, scored, status, type Task } from './quality'
const props=defineProps<{task:Task}>()
defineEmits<{close:[];retry:[]}>()
const b=useBuilder()
const o=computed(()=>b.find(props.task.object))
const bad=ref(false)
const score=computed(()=>rate(props.task.rows))
const failures=computed(()=>props.task.rows.filter(r=>scored(r)===false).length)
function mark(index:number,value?:boolean){
  if(!b.directory.edit)return
  props.task.rows[index].manual=value
  b.directory.log('开发','标注评测结果',props.task.name,'样本 '+(index+1))
}
</script>
<template>
  <ElDialog :model-value="true" title="评测报告" width="760px" align-center class="lc-dialog" @close="$emit('close')">
    <div class="lc-form">
      <div class="lc-row"><b>{{ task.name }}</b>
        <RouterLink class="lc-link lc-end" v-if="o" :to="objectLink(o)">{{ o.config.name }} ↗</RouterLink>
      </div>
      <p class="lc-note">{{ task.dataset }} · {{ task.judge.name }} · {{ dateLabel(task.at,true) }} · 本地模拟</p>
      <div class="lc-box">
        <div class="lc-row">
          <b>{{ task.version }}通过率 {{ score===undefined?'—':score+'%' }}</b>
          <span v-if="task.compare">线上 {{ task.compare }} 通过率 {{ rate(task.rows,true)===undefined?'—':rate(task.rows,true)+'%' }}</span>
          <span class="lc-state lc-end" :class="status(task)==='已达标'?'lc-good':'lc-warn'">{{ status(task) }}</span>
        </div>
        <p class="lc-note">达标线 {{ task.threshold }}% · 共 {{ task.rows.length }} 条 · 未通过 {{ failures }} 条 · 待标注 {{ task.rows.filter(r=>scored(r)===undefined).length }} 条</p>
      </div>
      <div class="lc-row"><h3>评测明细</h3><label class="lc-end lc-note"><input type="checkbox" v-model="bad"/> 仅看未通过</label></div>
      <p v-if="bad&&!failures" class="lc-note">没有未通过的样本</p>
      <template v-for="(row,i) in task.rows" :key="i">
        <div v-if="!bad||scored(row)===false" class="lc-box">
          <div class="lc-row"><b>{{ i+1 }}. {{ row.input }}</b>
            <span class="lc-state lc-end" :class="scored(row)===undefined?'':scored(row)?'lc-good':'lc-bad'">{{ row.manual===undefined?'':'人工' }}{{ scored(row)===undefined?'待标注':scored(row)?'通过':'未通过' }}</span>
          </div>
          <p>参考答案　{{ row.expected }}</p>
          <div :class="{'lc-grid':task.compare}">
            <div><span class="lc-note">{{ task.version }}输出</span><pre>{{ row.output }}</pre></div>
            <div v-if="task.compare"><span class="lc-note">线上 {{ task.compare }} 输出</span><pre>{{ row.baseline }}</pre></div>
          </div>
          <div class="lc-row lc-note">人工标注
            <button class="lc-link" @click="mark(i,true)">通过</button>
            <button class="lc-link" @click="mark(i,false)">不通过</button>
            <button v-if="row.manual!==undefined" class="lc-link" @click="mark(i)">撤销标注</button>
          </div>
        </div>
      </template>
    </div>
    <template #footer>
      <ElButton @click="$emit('close')">关闭</ElButton>
      <ElButton v-if="o" type="primary" @click="$emit('retry')">发起复评</ElButton>
    </template>
  </ElDialog>
</template>
