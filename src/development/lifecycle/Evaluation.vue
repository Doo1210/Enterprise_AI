<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElButton, ElDialog, ElMessage } from 'element-plus'
import { Plus, Trash2, FlaskConical, ListChecks, Database, SlidersHorizontal } from 'lucide-vue-next'
import { useBuilder } from '../smart/store'
import { kinds, uid } from '../smart/objects'
import { dateLabel } from '../spaces/store'
import { evaluate, objectLink, rate, rules, status, type Dataset, type Judge, type Task } from './quality'
import { snapshots } from './versions'
import Center from './Center.vue'
import Report from './Report.vue'
import ObjectIcon from '../smart/ObjectIcon.vue'

const b=useBuilder()
const q=computed(()=>b.quality)
const route=useRoute()
const tabs=['评测任务','评测集','评估器']
const tab=ref(tabs.find(t=>t===route.query.tab)||tabs[0])
const query=ref(b.find(String(route.query.object))?.config.name||''),filter=ref('')
const match=(...values:string[])=>values.join(' ').toLowerCase().includes(query.value.trim().toLowerCase())
const passes=(value:string)=>!filter.value||filter.value===value
const nameOf=(id:string)=>b.find(id)?.config.name||'未命名对象'
const tasks=computed(()=>q.value.tasks.filter(t=>passes(status(t))&&match(t.name,nameOf(t.object),t.dataset)))
const sets=computed(()=>q.value.datasets.filter(d=>match(d.name)))
const judges=computed(()=>q.value.judges.filter(j=>match(j.name,j.rule)&&passes(j.builtin?'内置':'自定义')))
const meta=computed(()=>[
  {total:tasks.value.length,columns:['任务名称','评测对象','通过率','评测结果','创建时间','操作'],filters:['全部结果','已达标','未达标','已完成'],placeholder:'搜索任务、对象或评测集',empty:'暂无评测任务，选择对象和评测集开始评测。'},
  {total:sets.value.length,columns:['评测集名称','版本','样本数','更新时间','操作'],placeholder:'搜索评测集',empty:'暂无评测集，可新建评测集并添加样本。'},
  {total:judges.value.length,columns:['评估器名称','来源','判定规则','操作'],filters:['全部来源','内置','自定义'],placeholder:'搜索评估器',empty:'暂无评估器'},
][tabs.indexOf(tab.value)])
const dialog=ref('')
const visible=computed({get:()=>!!dialog.value,set:v=>{if(!v) dialog.value=''}})
const object=ref(''),setId=ref(''),judgeId=ref(''),scope=ref('草稿'),name=ref(''),threshold=ref(80)
const target=computed(()=>b.find(object.value))
const dataset=computed(()=>q.value.datasets.find(d=>d.id===setId.value))
const judge=computed(()=>q.value.judges.find(j=>j.id===judgeId.value))
const actor=computed(()=>b.directory.nameOf(b.directory.me))
const current=ref<Task>()
const data=ref<Dataset>()
const rule=ref<Judge['rule']>(rules[0])
const preferred=()=>b.find(String(route.query.object))?.id||b.w.objects[0]?.id||''
const scopeOptions=['草稿','线上版本','对比评测']
function start(id=preferred(),set=q.value.datasets.find(d=>d.object===id)?.id||q.value.datasets[0]?.id,judge=q.value.judges[0].id){
  object.value=id
  scope.value='草稿'
  setId.value=set||''
  judgeId.value=judge
  name.value=''
  threshold.value=80
  dialog.value='新建评测任务'
}
function retry(task:Task){
  start(task.object,task.setId,task.judge.id)
  name.value=(task.name.replace(/( · 复评)+$/,'').slice(0,45)+' · 复评')
  threshold.value=task.threshold
  scope.value=task.compare?'对比评测':task.version
}
function resetList(next:string){
  tab.value=next
  query.value=filter.value=dialog.value=''
}
function changeTarget(){
  scope.value='草稿'
  const linked=q.value.datasets.find(d=>d.object===object.value)
  if(linked)setId.value=linked.id
}
if(route.query.start&&b.directory.edit&&b.find(preferred())){
  start()
  const v=target.value&&snapshots(target.value).find(v=>v.tag===route.query.version)
  if(v)scope.value=v.tag
  name.value=nameOf(object.value)+' · '+scope.value+'评测'
}
function runTask(){
  const o=target.value,d=dataset.value,j=judge.value
  if(!o||!d||!j||!b.directory.edit||!name.value.trim())return
  const selected=snapshots(o).find(v=>v.tag===scope.value)
  if(!selected&&!scopeOptions.includes(scope.value))return
  const task=evaluate(b.w.objects,selected?{...o,versions:[selected]}:o,d,j,name.value.trim(),actor.value,selected?'线上版本':scope.value,threshold.value,b.grantIssue)
  q.value.tasks.unshift(task)
  b.directory.log('开发','执行评测',o.config.name,task.name)
  b.directory.meter(o.config.name,o.config.model,0,true)
  resetList('评测任务')
  current.value=q.value.tasks[0]
}
function edit(d?:Dataset){
  data.value=d?JSON.parse(JSON.stringify(d)):{id:uid(),name:'',version:0,at:0,samples:[{input:'',expected:''}]}
  dialog.value=d?'编辑评测集':'新建评测集'
}
function saveSet(){
  const d=data.value
  if(!d||!b.directory.edit)return
  if(!d.name.trim()||d.samples.some(s=>!s.input.trim()||!s.expected.trim()))return ElMessage.warning('请补全名称、输入和参考答案')
  if(q.value.datasets.some(x=>x.id!==d.id&&x.name===d.name.trim()))return ElMessage.warning('该评测集名称已存在')
  d.name=d.name.trim()
  d.samples=d.samples.map(s=>({input:s.input.trim(),expected:s.expected.trim()}))
  d.version++
  d.at=Date.now()
  q.value.datasets=[d,...q.value.datasets.filter(x=>x.id!==d.id)]
  b.directory.log('开发','保存评测集',d.name,'v'+d.version)
  resetList('评测集')
  ElMessage.success('已保存评测集 v'+d.version)
}
function saveJudge(){
  if(!b.directory.edit||!name.value.trim())return
  if(q.value.judges.some(x=>x.name===name.value.trim()))return ElMessage.warning('该评估器名称已存在')
  q.value.judges.unshift({id:uid(),name:name.value.trim(),rule:rule.value})
  b.directory.log('开发','新建评估器',name.value.trim(),rule.value)
  resetList('评估器')
}
function create(){
  if(tab.value==='评测任务')start()
  if(tab.value==='评测集')edit()
  if(tab.value==='评估器'){name.value='';rule.value=rules[0];dialog.value='新建评估器'}
}
const invalidThreshold=computed(()=>!Number.isFinite(threshold.value)||threshold.value<0||threshold.value>100)
const ruleText:Record<Judge['rule'],string>={
  '包含参考答案':'输出包含样本中的参考答案即通过。','完全匹配':'输出与参考答案逐字一致才通过。',
  '不包含指定文本':'输出不含参考答案中指定的禁用文本即通过。','仅采集输出':'保留输出，交由人工逐条标注。'
}
</script>

<template>
  <Center title="评测中心" :tabs="tabs" v-model:tab="tab" v-model:query="query" v-model:filter="filter" v-bind="meta">
    <template #actions>
      <ElButton type="primary" :icon="Plus" @click="create">新建{{ tab }}</ElButton>
    </template>
    <template #default="{slice}">
      <template v-if="tab==='评测任务'">
        <tr v-for="t in slice(tasks)" :key="t.id">
          <td><button class="lc-name" :title="t.name" @click="current=t">{{ t.name }}</button><small :title="t.dataset">{{ t.dataset }} · {{ t.rows.length }} 条</small></td>
          <td><RouterLink v-if="b.find(t.object)" class="lc-object" :to="objectLink(b.find(t.object)!)"><ObjectIcon :kind="b.find(t.object)!.kind"/><span class="lc-clip">{{ nameOf(t.object) }}</span></RouterLink><span v-else class="lc-note">对象已删除</span></td>
          <td><template v-if="rate(t.rows)!==undefined"><span class="lc-meter" :class="status(t)==='已达标'?'lc-good':'lc-warn'"><i :style="{width:rate(t.rows)+'%'}"/></span>{{ rate(t.rows) }}%</template><span v-else>—</span></td>
          <td><span class="lc-state" :class="status(t)==='已达标'?'lc-good':status(t)==='未达标'?'lc-warn':''">{{ status(t) }}</span></td>
          <td>{{ dateLabel(t.at,true) }}<small>{{ t.actor }}</small></td>
          <td><div class="lc-actions"><button class="lc-link" @click="current=t">查看报告</button><button v-if="b.find(t.object)" class="lc-link" @click="retry(t)">复评</button></div></td>
        </tr>
      </template>
      <template v-else-if="tab==='评测集'">
        <tr v-for="d in slice(sets)" :key="d.id">
          <td><button class="lc-object" @click="edit(d)"><Database :size="16"/><span class="lc-name">{{ d.name }}</span></button></td>
          <td>v{{ d.version }}</td><td>{{ d.samples.length }}</td><td>{{ dateLabel(d.at,true) }}</td>
          <td><div class="lc-actions"><button class="lc-link" @click="edit(d)">查看与编辑</button><button class="lc-link" @click="start(d.object||preferred(),d.id)">发起评测</button></div></td>
        </tr>
      </template>
      <template v-else-if="tab==='评估器'">
        <tr v-for="j in slice(judges)" :key="j.id">
          <td><div class="lc-object"><SlidersHorizontal :size="16"/><span class="lc-name">{{ j.name }}</span></div></td>
          <td>{{ j.builtin?'内置':'自定义' }}</td><td>{{ ruleText[j.rule] }}</td>
          <td><button class="lc-link" @click="start(preferred(),undefined,j.id)">发起评测</button></td>
        </tr>
      </template>
    </template>
  </Center>
  <ElDialog v-model="visible" :title="dialog" width="580px" class="lc-dialog" align-center destroy-on-close :close-on-click-modal="false">
    <div class="lc-form">
      <template v-if="dialog==='新建评测任务'">
        <label class="lc-field">任务名称<input v-model="name" maxlength="50" placeholder="输入任务名称"/></label>
        <div v-if="b.w.objects.length" class="lc-grid">
          <label class="lc-field">评测对象
            <select v-model="object" @change="changeTarget"><option v-for="o in b.w.objects" :key="o.id" :value="o.id">{{ o.config.name }} · {{ kinds[o.kind].title }}</option></select>
          </label>
          <label class="lc-field">运行范围<select v-model="scope"><option v-for="s in scopeOptions" :key="s" :value="s" :disabled="s!=='草稿'&&!target?.versions.length">{{ s==='对比评测'?'草稿与线上版对比':s }}</option><option v-for="v in target?snapshots(target):[]" :key="v.tag">{{ v.tag }}</option></select></label>
        </div>
        <RouterLink v-else class="lc-link" to="/applications">当前空间暂无对象，前往应用开发</RouterLink>
        <label v-if="dataset" class="lc-field">评测集<select v-model="setId"><option v-for="d in q.datasets" :key="d.id" :value="d.id">{{ d.name }} v{{ d.version }} · {{ d.samples.length }} 条</option></select></label>
        <button v-else class="lc-link" @click="edit()">暂无评测集，先新建评测集</button>
        <div class="lc-grid">
          <label class="lc-field">评估器<select v-model="judgeId"><option v-for="j in q.judges" :key="j.id" :value="j.id">{{ j.name }}</option></select></label>
          <label class="lc-field">达标线（%）<input type="number" min="0" max="100" v-model.number="threshold"/></label>
        </div>
        <div class="lc-box"><span v-if="judge">{{ ruleText[judge.rule] }}</span><p class="lc-note">本地模拟全部样本，按已判定样本计算通过率。复评使用最新评测集和当前选定版本。</p></div>
      </template>
      <template v-else-if="dialog==='新建评估器'">
        <label class="lc-field">评估器名称<input v-model="name" maxlength="50"/></label>
        <label class="lc-field">判定规则<select v-model="rule"><option v-for="r in rules" :key="r">{{ r }}</option></select></label>
        <p class="lc-note">{{ ruleText[rule] }}</p>
      </template>
      <template v-else-if="data">
        <label class="lc-field">评测集名称<input v-model="data.name" maxlength="50"/></label>
        <div class="lc-row"><ListChecks :size="16"/>评测样本（{{ data.samples.length }}）<span class="lc-note">保存为 v{{ data.version+1 }}，已有报告保持不变。</span></div>
        <div v-for="(s,i) in data.samples" :key="i" class="lc-box">
          <div class="lc-row">样本 {{ i+1 }}<button v-if="data.samples.length>1" class="lc-link lc-end" :aria-label="'删除样本 '+(i+1)" @click="data.samples.splice(i,1)"><Trash2 :size="15"/></button></div>
          <div class="lc-grid">
            <label class="lc-field">输入<textarea rows="2" v-model="s.input"/></label>
            <label class="lc-field">参考答案<textarea rows="2" v-model="s.expected"/></label>
          </div>
        </div>
        <ElButton :icon="Plus" @click="data.samples.push({input:'',expected:''})">添加样本</ElButton>
      </template>
    </div>
    <template #footer>
      <ElButton @click="visible=false">取消</ElButton>
      <ElButton v-if="dialog==='新建评测任务'" type="primary" :icon="FlaskConical" :disabled="!name.trim()||!dataset||!target||invalidThreshold" @click="runTask">开始评测</ElButton>
      <ElButton v-else-if="dialog==='新建评估器'" type="primary" :disabled="!name.trim()" @click="saveJudge">保存评估器</ElButton>
      <ElButton v-else type="primary" @click="saveSet">保存评测集</ElButton>
    </template>
  </ElDialog>
  <Report v-if="current" :task="current" @close="current=undefined" @retry="retry(current);current=undefined"/>
</template>
