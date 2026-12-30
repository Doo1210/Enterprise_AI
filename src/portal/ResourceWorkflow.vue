<script setup lang="ts">
import { computed,ref,watch } from 'vue'
import { ArrowDown,ArrowRight,Flag,GitBranch,Play,Wrench } from 'lucide-vue-next'
import FilterTabs from '@/business/components/FilterTabs.vue'
import {definitionIssue,runTool,type FlowDefinition} from '@/business/personalDefinition'
import {usePortal} from './store'
const flow=defineModel<FlowDefinition>({required:true})
const portal=usePortal()
const tools=computed(()=>portal.owned.flatMap(item=>item.definition?.kind==='工具' && item.enabled
  ? [{id:item.id,name:item.name,definition:item.definition}] : []))
const selectedTool=computed(()=>tools.value.find(t=>t.id===flow.value.toolId))
const tool=computed(()=>selectedTool.value?.definition)
const missing=computed(()=>!!flow.value.toolId&&!tool.value)
const selection=computed({
  get:()=>flow.value.toolId||flow.value.tool,
  set:(value:string)=>{
    const item=tools.value.find(t=>t.id===value)
    flow.value.toolId=item?.id
    flow.value.tool=item?.name??value
  },
})
const source=computed(()=>tool.value?.output || (flow.value.tool==='计算延期天数'?'days':flow.value.tool?'length':flow.value.input))
const rule=computed(()=>[source.value,flow.value.operator,flow.value.threshold].join(' '))
const view=ref('canvas')
const node=ref(2)
const nodes=computed(()=>[
  {icon:Play,title:'开始',sub:flow.value.input},
  {icon:Wrench,title:selectedTool.value?.name||flow.value.tool||'添加工具',sub:missing.value?'工具不可用':flow.value.tool?'输出 · '+source.value:'可选，直接判断输入'},
  {icon:GitBranch,title:'条件分支',sub:rule.value},
])
const trial=ref('')
const result=ref('')
watch([flow,trial],()=>result.value='',{deep:true})
function test(){
  const f=flow.value
  const issue=definitionIssue(f)
  if(missing.value){result.value='所选工具不可用，请重新选择';return}
  if(issue){result.value=issue;return}
  try{
    const value=trial.value
    const output=tool.value?runTool(tool.value,value):f.tool==='字符数统计'?Array.from(value).length:value
    const n=Number(output),limit=Number(f.threshold)
    if(!value.trim()||!Number.isFinite(n))throw new Error('请输入有效的测试值，判断字段需为数值')
    const passed={'≥':n>=limit,'>':n>limit,'≤':n<=limit,'<':n<limit,'=':n===limit}[f.operator]
    result.value=source.value+' = '+n+'，'+(passed?f.yes:f.no)
  }catch(e){result.value=(e as Error).message}
}
</script>
<template>
  <FilterTabs v-model="view" label="工作流视图" :options="[{value:'canvas',label:'流程画布'},{value:'overview',label:'流程概览'}]"/>
  <div v-if="view==='canvas'" class="flow-editor">
    <div class="canvas">
      <template v-for="(step,i) in nodes" :key="i">
        <ArrowDown v-if="i" :size="18"/>
        <button :aria-pressed="node===i" @click="node=i"><component :is="step.icon" :size="19"/>
          <span><b>{{step.title}}</b><small>{{step.sub}}</small></span>
        </button>
      </template>
      <div class="fork"></div>
      <div class="branches">
        <button v-for="(label,i) in ['满足','不满足']" :key="label" :aria-pressed="node===3" @click="node=3">
          <Flag :size="17"/><span><b>{{label}}</b><small>{{i?flow.no:flow.yes}}</small></span>
        </button>
      </div>
    </div>
    <aside class="pr-stack inspector">
      <h3>{{['开始','调用工具','条件分支','分支结果'][node]}}</h3>
      <label v-if="node===0" class="pr-field">输入字段<input v-model.trim="flow.input" required/></label>
      <template v-if="node===1">
        <label class="pr-field">调用工具<select v-model="selection">
          <option v-if="missing" :value="flow.toolId" disabled>工具不可用</option>
          <option value="">跳过工具，直接判断输入</option>
          <option>计算延期天数</option><option>字符数统计</option>
          <option v-for="t in tools" :key="t.id" :value="t.id">{{t.name}}</option>
        </select></label>
        <small>{{flow.input}} → {{tool?.input || '输入'}} → {{source}}</small>
      </template>
      <template v-if="node===2">
        <label class="pr-field">判断字段来源<output>{{flow.tool?'工具输出':'开始'}} · {{source}}</output></label>
        <label class="pr-field">比较方式<select v-model="flow.operator"><option v-for="op in ['≥','>','≤','<','=']" :key="op">{{op}}</option></select></label>
        <label class="pr-field">判断阈值<input type="number" v-model.number="flow.threshold" step="any" required/></label>
      </template>
      <template v-if="node===3">
        <label class="pr-field">满足条件<input v-model="flow.yes" required/></label>
        <label class="pr-field">不满足条件<input v-model="flow.no" required/></label>
      </template>
      <button v-if="node<3" class="theme-link" @click="node++">{{['配置下一步','配置条件分支','配置分支结果'][node]}} <ArrowRight :size="15"/></button>
      <button v-else class="theme-link" @click="view='overview'">查看概览并试运行</button>
    </aside>
  </div>
  <div v-else class="pr-cols">
    <section class="pr-stack"><h3>流程步骤</h3>
      <p v-for="(step,i) in nodes" :key="i">{{i+1}}. {{step.title}} · {{step.sub}}</p>
      <h3>分支结果</h3><p>满足时 {{flow.yes}}，否则 {{flow.no}}</p>
    </section>
    <section class="pr-stack"><h3>工作流试运行</h3>
      <label class="pr-field">测试输入<input v-model="trial" :placeholder="flow.input" @keyup.enter="test"/></label>
      <button class="theme-link" @click="test"><Play :size="15"/>试运行</button>
      <output v-if="result">{{result}}</output>
    </section>
  </div>
</template>
<style scoped>
.flow-editor{display:grid;grid-template-columns:minmax(0,1fr) minmax(265px,30%);flex:1 0 420px;border:1px solid var(--line);border-radius:10px;overflow:clip}
.canvas{background:radial-gradient(#dce3f0 .9px,transparent 1px) 0 0 / 14px 14px,#f8faff;display:flex;align-items:center;justify-content:center;flex-direction:column;padding:20px 10px;min-width:0}
.canvas button{display:flex;border:1px solid #dbe2ef;border-radius:9px;background:white;text-align:left;align-items:center;padding:10px 14px;gap:12px;width:min(100%,210px);min-width:0;box-shadow:0 2px 5px #31476608;font-size:14px;color:var(--text)}
.canvas button:hover,.canvas button[aria-pressed=true]{border-color:var(--accent);box-shadow:0 0 0 2px #e1ebff}
.canvas svg{color:var(--accent);flex:none}
.canvas button:first-child svg{color:#22897e}
.canvas button:nth-child(3) svg{color:#b47330}
.canvas>svg{margin:6px;color:#92a3bd}
.canvas span,.canvas small,.canvas b{display:block;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;line-height:1.55}
.branches{display:flex;gap:12px;width:100%;max-width:360px}
.branches button{width:calc(50% - 6px)}
.fork{width:calc(min(100%,360px) / 2 + 6px);height:18px;border:1px solid #aabbd2;border-bottom:0;margin-top:18px;position:relative;border-radius:6px 6px 0 0}
.fork:before{content:'';position:absolute;height:19px;border-left:1px solid #aabbd2;top:-19px;left:50%}
.inspector{padding:22px;border-left:1px solid var(--line)}
@container(max-width:700px){.flow-editor{grid-template-columns:minmax(0,1fr);flex:0 0 auto}.inspector{border-left:0;border-top:1px solid var(--line)}.branches button{gap:5px;padding-inline:8px}}
</style>
