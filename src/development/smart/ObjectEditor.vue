<script setup lang="ts">
import { computed, ref, defineAsyncComponent } from 'vue'
import { ArrowDown, ArrowUp, X, Plus, Play, Save, CodeXml, CirclePlay, CircleStop, Workflow, Terminal } from 'lucide-vue-next'
import { ElSelect, ElOption } from 'element-plus'
import { kinds, type Resource, check, skillFiles } from './objects'
import { sources,workbenchPreview } from './source'
import { useAppDebug } from '../debug/store'
import { useBuilder } from './store'
import ObjectIcon from './ObjectIcon.vue'
import SkillDetail from '@/business/components/asset-details/SkillDetail.vue'
import CodePane from './CodePane.vue'
const AgentSettings=defineAsyncComponent(()=>import('./AgentSettings.vue'))
const Bindings=defineAsyncComponent(()=>import('./Bindings.vue'))
const props=defineProps<{item:Resource;standalone?:boolean;embedded?:boolean;workbenchPane?:string}>()
const emit=defineEmits<{open:[id:string]; quote:[text:string,path?:string,offset?:number]}>()
const b=useBuilder()
const debug=useAppDebug()
const o=computed(()=>props.item)
const c=computed(()=>o.value.config)
const ide=computed(()=>['apps','tools','plugins'].includes(o.value.kind))
const tabs=computed(()=>({
  agents:[],skills:[],flows:['画布','配置','能力'],apps:props.workbenchPane?['预览','应用配置','Agent 配置']:['代码','预览','应用配置','Agent 配置'],
  tools:['代码','接口配置','参数','调用测试'],connectors:['连接配置','参数'],plugins:['代码','配置'],knowledge:['配置','参考内容'],
})[o.value.kind])
const initial=props.workbenchPane||tabs.value[0]||'基本信息'
const local=ref(initial)
const tab=computed({
  get:()=>props.standalone?local.value:b.s.view[o.value.id]||initial,
  set:(value:string)=>{if(props.standalone) local.value=value; else b.s.view[o.value.id]=value}
})
const test=ref('')
const sample=ref('{\n  "id": "PO-1024"\n}')
const result=ref('')
const code=ref<InstanceType<typeof CodePane>>()
const skill=computed(()=>skillFiles(c.value))
const preview=computed(()=>workbenchPreview(c.value.code,c.value.files['src/style.css']))
function run() {
  if(props.standalone) {
    b.recordDebug(o.value)
    test.value=check(o.value)||'模拟调试通过，已检查 '+c.value.refs.length+' 个直接引用。'
  } else if(ide.value && tab.value==='代码') code.value?.run()
  else if(o.value.kind==='apps')debug.launch(o.value)
  else b.debug(o.value)
}
defineExpose({run})
function simulate() {
  try {
    const issue=check(o.value)
    if(issue) { result.value=issue;return }
    const input=JSON.parse(sample.value)
    const missing=Object.keys(JSON.parse(c.value.params)).filter(key=>input?.[key]==null)
    result.value=missing.length?'缺少参数 '+missing.join('、'):JSON.stringify(Object.fromEntries(
      Object.keys(JSON.parse(c.value.returns)).map(key=>[key,input?.[key]??(key==='status'?'success':'示例值')])
    ),null,2)
  } catch {result.value='请检查输入和参数配置的 JSON 格式'}
}
function move(index:number,offset:number) {
  const steps=c.value.steps
  steps.splice(index+offset,0,...steps.splice(index,1))
}
</script>
<template>
  <div v-if="!b.directory.edit" class="object-editor">
    <header v-if="!embedded" class="row">
      <ObjectIcon :kind="o.kind"/><strong class="clip">{{ c.name }}</strong><small class="badge">只读</small>
    </header>
    <div class="read-detail">
      <p>{{ c.description || '暂无描述' }}</p>
      <template v-if="o.kind==='agents'"><h3>模型</h3>{{ c.model }}<h3>角色设定</h3><pre>{{ c.prompt }}</pre></template>
      <ol v-if="o.kind==='flows'"><li v-for="(step,index) in c.steps" :key="index">{{ step }}</li></ol>
      <template v-if="c.refs.length"><h3>引用资源</h3><span v-for="id in c.refs" :key="id" class="badge">{{ b.find(id)?.config.name || '不可用' }}</span></template>
      <SkillDetail v-if="o.kind==='skills'" :instructions="c.code" :editing="false" :skill="skill"/>
      <template v-else-if="ide">
        <details v-for="(source,path) in sources(o)" :key="path" :open="source===c.code">
          <summary>{{ path }}</summary><pre>{{ source }}</pre>
        </details>
      </template>
      <pre v-else-if="c.code">{{ c.code }}</pre>
    </div>
  </div>
  <div v-else class="object-editor" @keydown.ctrl.s.prevent.stop="b.save(o)" @keydown.meta.s.prevent.stop="b.save(o)">
    <header v-if="!embedded" class="row">
      <ObjectIcon :kind="o.kind"/><strong class="clip">{{ c.name || '未命名'+kinds[o.kind].title }}</strong>
      <small class="badge">{{ b.dirty(o)?'未保存':o.versions[0]?.content===o.saved?o.versions[0].tag:'草稿' }}</small>
      <button v-if="standalone&&!workbenchPane" class="minor end" @click="run"><Play :size="13"/>调试</button>
      <button class="minor" :class="{end:!standalone||workbenchPane}" @click="b.save(o)"><Save :size="14"/>保存</button>
    </header>
    <p v-if="test" class="hint">{{ test }}</p>
    <nav v-if="tabs.length" class="row views">
      <button v-for="v in tabs" :key="v" :aria-pressed="tab===v" @click="tab=v">{{ v }}</button>
      <button v-if="ide&&!standalone" class="end" title="切换终端" aria-label="切换终端" @click="b.s.dock==='终端'?b.s.dock='':b.dock('终端')"><Terminal :size="16"/></button>
      <RouterLink class="link" v-if="o.kind==='plugins'" :to="{path:'/plugins',query:{object:o.id}}" title="打开扩展编辑器" aria-label="打开扩展编辑器"><CodeXml :size="17"/></RouterLink>
      <RouterLink class="link" v-else-if="o.sample&&!workbenchPane" :to="{path:'/smart',query:{app:o.sample}}" title="打开示例代码编辑器" aria-label="打开示例代码编辑器"><CodeXml :size="16"/></RouterLink>
    </nav>
    <AgentSettings v-if="o.kind==='agents'" v-model="tab" :item="o" :standalone="standalone" @open="emit('open',$event)" @quote="emit('quote',$event)"/>
    <div v-else-if="o.kind==='skills'" class="skill-body">
      <div class="skill-meta">
        <label>技能名称<input v-model="c.name" maxlength="40" aria-label="技能名称"/></label>
        <label>技能标识<input :value="c.skillPackage?.slug||o.id" readonly :title="c.skillPackage?.slug||o.id"/></label>
        <label>技能描述<textarea v-model="c.description" rows="2" maxlength="1024" aria-label="技能描述"/></label>
      </div>
      <SkillDetail v-model:instructions="c.code" :skill="skill" editing/>
    </div>
    <CodePane v-else-if="ide&&tab==='代码'" ref="code" :item="o" :standalone="standalone" @quote="(text,path,offset)=>emit('quote',text,path,offset)"/>
    <template v-else-if="tab==='预览'">
      <small class="notice">静态预览 · 展示 App.vue 模板与样式</small>
      <iframe sandbox="" :srcdoc="preview" title="工作台页面预览"/>
    </template>
    <div v-else-if="tab==='画布'" class="canvas">
      <template v-for="(_,index) in c.steps" :key="index">
        <div v-if="index" class="connector"><button :aria-label="'在节点 '+index+' 后插入'" @click="c.steps.splice(index,0,'新节点')"><Plus :size="13"/></button></div>
        <div class="row step">
          <component :is="!index?CirclePlay:index===c.steps.length-1?CircleStop:Workflow" :size="19"/>
          <input v-model="c.steps[index]" :aria-label="'节点 '+(index+1)"/>
          <button class="icon" :disabled="!index" title="上移节点" @click="move(index,-1)"><ArrowUp :size="14"/></button>
          <button class="icon" :disabled="index===c.steps.length-1" title="下移节点" @click="move(index,1)"><ArrowDown :size="14"/></button>
          <button class="icon" :disabled="c.steps.length===1" title="删除节点" @click="c.steps.splice(index,1)"><X :size="14"/></button>
        </div>
      </template>
      <button class="minor" @click="c.steps.push('新节点')"><Plus :size="14"/>添加节点</button>
    </div>
    <div v-else class="fields">
      <template v-if="['配置','接口配置','应用配置','连接配置'].includes(tab)">
        <h3>基本信息</h3>
        <label>名称<input v-model="c.name" maxlength="40"/></label>
        <label>描述<textarea v-model="c.description" rows="4"/></label>
        <template v-if="['tools','connectors'].includes(o.kind)">
          <label>请求方式<select v-model="c.method"><option>GET</option><option>POST</option><option>PUT</option></select></label>
          <label>接口地址<input v-model="c.url"/></label>
          <Bindings v-if="o.kind==='tools'" :item="o" kind="connectors" :standalone="standalone" @open="emit('open',$event)"/>
        </template>
      </template>
      <template v-if="tab==='能力'||tab==='Agent 配置'">
        <Bindings :item="o" :kind="tab==='能力'?'skills':'agents'" :standalone="standalone" @open="emit('open',$event)"/>
        <Bindings :item="o" kind="tools" :standalone="standalone" @open="emit('open',$event)"/>
        <template v-if="tab==='Agent 配置'">
          <label v-if="b.grants.length||c.enterpriseRefs?.length">企业应用与资源
            <ElSelect v-model="c.enterpriseRefs" multiple filterable :disabled="!b.directory.edit" aria-label="引用企业应用与资源" placeholder="选择本空间已获授权的智能体或资源">
              <ElOption v-for="item in b.grants.filter(g=>g.type!=='工作台')" :key="item.id" :label="item.name+' · '+item.type" :value="item.id" :disabled="!item.available"/>
              <ElOption v-for="id in c.enterpriseRefs?.filter(id=>!b.grants.some(g=>g.id===id))" :key="id" :value="id" label="已撤销授权" disabled/>
            </ElSelect>
            <small v-if="b.grantIssue(c.enterpriseRefs)">{{ b.grantIssue(c.enterpriseRefs) }}</small>
          </label>
          <label>工作台上下文<textarea v-model="c.context" rows="4"/></label>
          <p class="hint">进入工作台或切换智能体时，自动提供此处启用的工具和上下文。</p>
        </template>
      </template>
      <template v-if="tab==='参数'">
        <label>输入参数<textarea v-model="c.params" rows="7" aria-label="请求参数" class="code"/></label>
        <label v-if="o.kind==='tools'">输出参数<textarea v-model="c.returns" rows="7" class="code"/></label>
      </template>
      <template v-if="tab==='调用测试'">
        <label>输入示例<textarea v-model="sample" rows="6" class="code"/></label>
        <button class="primary" @click="simulate"><Play :size="14"/>模拟调用</button>
        <p class="hint">按参数定义模拟返回结果，不发送网络请求。</p>
        <pre v-if="result">{{ result }}</pre>
      </template>
      <textarea v-if="tab==='代码'" v-model="c.code" class="code" aria-label="代码" rows="18"/>
      <textarea v-if="tab==='参考内容'" v-model="c.prompt" rows="14" aria-label="参考内容"/>
    </div>
  </div>
</template>
<style scoped>
.read-detail { overflow:auto; padding:8px 22px 30px; line-height:1.7; overflow-wrap:anywhere }
.read-detail pre { white-space:pre-wrap; background:#f7f9fc; padding:14px; border-radius:8px }
.read-detail summary { cursor:pointer; padding:8px 0 }
.read-detail h3 { margin:18px 0 6px; font-size:14px }
.object-editor { display:flex; flex:1; min-width:0; min-height:0; flex-direction:column; background:#fff; container-type:inline-size; --surface-muted:#f7f9fc; --surface-hover:#edf2fa; --text-secondary:#58657a; --text:var(--ink); --radius-surface:10px }
header { padding:12px 16px; flex:none; border-bottom:1px solid var(--line) }
header strong { font-size:15px; font-weight:600 }
.views { padding:0 16px; gap:18px!important; border-bottom:1px solid var(--line); flex:none; overflow:auto }
.views button { padding:10px 0; white-space:nowrap; color:#66738b; font-size:13px; border-bottom:2px solid transparent; display:flex }
.views button[aria-pressed=true] { color:var(--blue); border-color:currentColor; font-weight:550 }
:deep(.fields),.skill-body { padding:clamp(14px,3cqw,28px); min-width:0; overflow:auto; font-size:13px; flex:1 }
:deep(.fields h3) { margin:0 0 18px; font-size:15px; font-weight:600 }
:deep(.fields label),.skill-meta label { display:block; color:#505c70; margin-bottom:16px; min-width:0 }
:deep(.fields label input),:deep(.fields textarea),:deep(.fields select),.skill-meta :is(input,textarea) { display:block; width:100%; margin-top:7px; padding:9px 11px; background:white; border:1px solid #dfe5ef; border-radius:8px; color:var(--ink); font:inherit; line-height:1.65; resize:vertical }
:deep(.fields :is(input,textarea,select):focus),.skill-meta :focus { outline:1px solid #96aeff }
.fields textarea.code,pre { font:13px/1.8 Menlo,Consolas,monospace; background:#fbfcfe }
pre { padding:14px; white-space:pre-wrap; overflow-wrap:anywhere }
.skill-body { display:flex; flex-direction:column }
.skill-meta { display:grid; grid-template-columns:1.2fr 1fr; gap:0 14px }
.skill-meta label:last-child { grid-column:1/-1 }
.skill-meta input:read-only { background:#f6f8fb; color:var(--muted); text-overflow:ellipsis }
.skill-body :deep(.page-segments) { display:flex; padding:3px; border-radius:7px; background:#edf1f6 }
.skill-body :deep(.page-segment) { display:flex; align-items:center; position:relative; border-radius:5px; cursor:pointer }
.skill-body :deep(.page-segment input) { position:absolute; inset:0; opacity:0; width:100%; cursor:pointer; margin:0 }
.skill-body :deep(.page-segment:has(input:checked)) { color:var(--blue); background:white; box-shadow:0 1px 3px #22314c18 }
.skill-body :deep(.page-segment:focus-within) { outline:1px solid var(--blue) }
.notice { padding:10px 16px }
iframe { width:100%; border:none; flex:1; min-height:0 }
.canvas { flex:1; overflow:auto; background:radial-gradient(#dfe5ef .85px,transparent 1px) #fafbfe; background-size:16px 16px; padding:36px 12px; display:flex; align-items:center; flex-direction:column }
.connector { flex:none; height:46px; position:relative; display:grid; place-items:center }
.connector:before { content:''; position:absolute; inset:0 50%; width:1px; background:#adc1e6 }
.connector button { position:relative; width:20px; height:20px; color:#6184c6; background:white; border:1px solid #ccdaef; border-radius:50%; display:grid; place-items:center }
.connector button:hover { background:var(--blue); color:white }
.step { flex:none; background:white; border:1px solid #ccdaff; border-radius:10px; width:min(100%,340px); padding:13px 10px 13px 16px; gap:2px!important; box-shadow:0 3px 9px #3455900a }
.step:focus-within { border-color:var(--blue) }
.step>svg { color:var(--blue); margin-right:8px }
.step input { flex:1; min-width:0; font-size:13px; outline:none }
.step .icon:disabled { opacity:.3 }
.canvas>.minor { margin-top:22px }
@container(max-width:420px){header{padding:10px 8px}header strong{font-size:14px}header .minor svg{display:none}.views{gap:13px!important}.skill-meta{display:block}}
</style>
