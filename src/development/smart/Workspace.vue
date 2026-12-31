<script setup lang="ts">
import PanelToggleIcon from '@/components/PanelToggleIcon.vue'
import { computed, nextTick, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { FolderOpen, Maximize2, Minimize2, Check, ClipboardList, GitCompare, GitFork, Plus, X, RotateCcw, Play, Compass, Terminal, FileBox, MessageSquare } from 'lucide-vue-next'
import EditorDock from './EditorDock.vue'
import { codingDiff } from '../stores/codingWorkbench'
import { useAppDebug } from '../debug/store'
import { useBuilder } from './store'
import { kinds, referenceOnly, type Kind } from './objects'
import ObjectEditor from './ObjectEditor.vue'
import ObjectIcon from './ObjectIcon.vue'
import Relations from './Relations.vue'
import CodePane from './CodePane.vue'
const b=useBuilder()
const {s,w,active,target,agentWorkbench}=storeToRefs(b)
defineProps<{directory:boolean;sidebar:boolean}>()
const emit=defineEmits<{directory:[]; chat:[]; quote:[text:string,path?:string,offset?:number]; pick:[]}>()
const editor=ref<InstanceType<typeof ObjectEditor | typeof CodePane>>()
const debug=useAppDebug()
function run(){
  const app=target.value
  if(app?.kind==='agents'||(app?.kind==='apps'&&!editor.value))return debug.launch(app)
  if(editor.value) editor.value.run()
  else b.debug(target.value)
}
defineExpose({run})
const strip=ref<HTMLElement>()
const zone=ref<HTMLElement>()
function terminal(){
  b.dock('终端')
  nextTick(()=>zone.value?.querySelector<HTMLInputElement>('.log input')?.focus())
}
const special:Record<string,string>={plan:'开发方案',graph:'对象关系图',diff:'修改差异'}
const names={name:'名称',prompt:'角色与指令',code:'代码',description:'描述'}
const plan=computed(()=>s.value.plan)
const patch=computed(()=>s.value.patch)
const count=computed(()=>plan.value?.rows.filter(r=>!r.reuse).length||0)
const list=(kind:Kind)=>w.value.objects.filter(o=>o.kind===kind)
watch(()=>s.value.tab,()=>nextTick(()=>strip.value?.querySelector('.current')?.scrollIntoView({block:'nearest',inline:'nearest'})),{immediate:true})
</script>

<template>
  <section ref="zone" class="editor-zone" :aria-label="w.layout==='agent'?'开发右侧栏':'编辑器'">
    <div v-if="!agentWorkbench || s.tabs.length>1" class="tabline row">
      <div v-if="!s.tabs.length" class="row start-label"><Compass :size="14"/>开始</div>
      <div v-else class="tabs row" ref="strip" @wheel="e=>{if(strip) strip.scrollLeft+=e.deltaY}">
        <div v-for="id in s.tabs" :key="id" class="row tab" :class="{current:id===s.tab}">
          <button class="row" :title="special[id] || b.find(id)?.config.name" :aria-pressed="id===s.tab" @click="b.open(id)">
            <component :is="id==='plan'?ClipboardList:id==='graph'?GitFork:id==='diff'?GitCompare:kinds[b.find(id)!.kind].icon" :size="14"/>
            <span class="clip">{{ special[id] || b.find(id)?.config.name }}</span>
          </button>
          <button class="icon" :aria-label="'关闭'+(special[id]||b.find(id)?.config.name)" @click="b.close(id)"><X :size="12"/></button>
        </div>
      </div>
      <button v-if="s.tabs.length" class="icon directory" aria-label="工作目录" title="工作目录" :aria-pressed="directory" @click="emit('directory')"><FolderOpen :size="16"/></button>
      <button v-if="s.tabs.length" class="icon" aria-label="打开对象" title="打开对象" @click="emit('pick')"><Plus :size="16"/></button>
      <button class="icon maximize" :title="s.maximized?'还原编辑器':'最大化编辑器'" @click="s.directory=false;s.maximized=!s.maximized"><component :is="s.maximized?Minimize2:Maximize2" :size="15"/></button>
      <button v-if="!sidebar" class="icon collapse" :aria-label="w.layout==='agent'?'收起右侧栏':'收起编辑器'" :title="w.layout==='agent'?'收起右侧栏':'收起编辑器'" @click="s.editOpen=false;emit('chat')"><PanelToggleIcon :side="w.layout==='agent'?'right':'left'" expanded/></button>
    </div>
    <CodePane v-if="agentWorkbench" :key="agentWorkbench.id" :item="agentWorkbench" ref="editor" workbench
      @quote="(text,path,offset)=>emit('quote',text,path,offset)">
      <template v-if="s.tabs.length===1" #controls>
        <button class="icon directory" aria-label="工作目录" title="工作目录" :aria-pressed="directory" @click="emit('directory')"><FolderOpen :size="16"/></button>
        <button class="icon" aria-label="打开对象" title="打开对象" @click="emit('pick')"><Plus :size="16"/></button>
        <button class="icon maximize" :title="s.maximized?'还原编辑器':'最大化编辑器'" @click="s.directory=false;s.maximized=!s.maximized"><component :is="s.maximized?Minimize2:Maximize2" :size="15"/></button>
        <button v-if="!sidebar" class="icon collapse" :aria-label="w.layout==='agent'?'收起右侧栏':'收起编辑器'" :title="w.layout==='agent'?'收起右侧栏':'收起编辑器'" @click="s.editOpen=false;emit('chat')"><PanelToggleIcon side="right" expanded/></button>
      </template>
      <EditorDock/>
    </CodePane>
    <ObjectEditor v-else-if="active" :key="active.id" :item="active" ref="editor" @open="b.open" @quote="(text,path,offset)=>emit('quote',text,path,offset)" />
    <div v-else-if="s.tab==='plan' && plan" class="document">
      <div class="row"><h2>开发方案</h2><span class="badge end">{{ plan.created.length?'已确认':'待确认' }}</span></div>
      <p class="hint">{{ plan.request }}</p>
      <div class="row total"><b>开发对象</b><small class="end">新建 {{ count }}　复用 {{ plan.rows.length-count }}</small></div>
      <div v-for="(row,i) in plan.rows" :key="i" class="plan-row row">
        <ObjectIcon :kind="row.kind"/><small>{{ kinds[row.kind].title }}</small>
        <button v-if="plan.created.length" class="clip" @click="b.open(plan.created[i])">{{ b.find(plan.created[i])?.config.name }}</button>
        <input v-else-if="!row.reuse" :readonly="!b.directory.edit" v-model="row.name" :aria-label="'对象名称 '+(i+1)">
        <span v-else class="clip">{{ b.find(row.reuse)?.config.name }}</span>
        <span class="badge end" :class="{green:row.reuse}">{{ row.reuse?'复用':'新建' }}</span>
        <label v-if="b.directory.edit&&!plan.created.length" class="adjust">更换<select class="replace" :aria-label="'调整'+row.name" v-model="row.reuse">
          <option v-if="!referenceOnly(row.kind)" value="">新建</option>
          <option v-for="o in list(row.kind)" :key="o.id" :value="o.id">复用 {{ o.config.name }}</option>
        </select></label>
        <button v-if="b.directory.edit&&!plan.created.length&&i" class="icon" :aria-label="'移除'+row.name" @click="plan.rows.splice(i,1)"><X :size="14"/></button>
      </div>
      <div class="row buttons" v-if="b.directory.edit&&!plan.created.length">
        <button class="minor" @click="emit('chat')"><MessageSquare :size="14"/>调整需求</button>
        <button class="primary" @click="b.confirm(plan)"><Check :size="15"/>确认并开始开发</button>
      </div>
      <button v-else-if="plan.created.length" class="minor" @click="b.open('graph')"><GitFork :size="15"/>查看关系图</button>
    </div>
    <div v-else-if="s.tab==='graph'" class="document">
      <div class="row"><h2>对象关系图</h2><button v-if="b.directory.edit" class="primary end" @click="b.debug(target,true)"><Play :size="13"/>联合调试</button></div>
      <p class="hint">点击节点查看配置，修改引用后关系图将同步更新。</p>
      <Relations/>
    </div>
    <div v-else-if="s.tab==='diff' && patch" class="document">
      <h2>修改差异</h2><p class="hint">{{ b.find(patch.id)?.config.name }} · {{ patch.path || names[patch.field] }}</p>
      <p v-if="b.consumers(patch.id).length" class="warn">修改将影响引用此对象的 {{ b.consumers(patch.id).map(o=>o.config.name).join('、') }}</p>
      <div v-if="patch.path" class="code-diff">
        <pre v-for="(line,i) in codingDiff(patch.before,patch.after)" :key="i" :class="line.kind">{{ line.kind==='added'?'+':line.kind==='removed'?'−':' ' }} {{ line.text }}</pre>
      </div>
      <template v-else><pre>− {{ patch.before }}</pre><pre class="added">+ {{ patch.after }}</pre></template>
      <div class="row buttons" v-if="patch.status==='待确认'">
        <button class="minor" @click="b.resolve(patch,'已忽略')">忽略</button>
        <button class="primary" @click="b.resolve(patch,'已应用')">应用修改</button>
      </div>
      <div v-else class="row">{{ patch.status }}<button v-if="patch.status==='已应用'" class="minor" @click="b.resolve(patch,'已撤销')"><RotateCcw :size="13"/>撤销</button></div>
    </div>
    <div v-else class="guide">
      <Compass class="guide-icon" :size="52"/>
      <div class="guide-tools">
        <button @click="emit('directory')"><FolderOpen :size="20" color="#ce8b25"/>工作目录</button>
        <button @click="emit('pick')"><FileBox :size="20"/>打开开发对象</button>
        <button v-if="b.directory.edit" @click="terminal"><Terminal :size="20"/>{{ b.currentDock==='终端'?'返回终端':'新建终端' }}</button>
      </div>
    </div>
    <EditorDock v-if="!agentWorkbench"/>
  </section>
</template>
<style scoped>
.editor-zone { flex:1; display:flex; flex-direction:column; min-width:0; min-height:0; container-type:inline-size }
.directory[aria-pressed=true] { background:var(--soft); color:var(--blue) }
@container ide (max-width:759px){.directory,.maximize{display:none!important}}
.tabline.row { height:44px; flex:none; padding:0 12px; gap:3px; background:white; border-bottom:1px solid var(--line) }
.tabline>.icon { width:32px; height:32px }
.editor-zone .collapse { border-radius:50% }
.tabline>.icon:hover,.editor-zone .collapse:hover { background:#f3f4f6; color:var(--ink) }
.tabs.row,.start-label.row { flex:1; overflow:auto; gap:3px; font-size:12px; color:#646b79 }
.start-label.row { padding:0 6px; gap:5px }
.tab.row { flex:none; gap:0; border-radius:8px }
.tab .clip { max-width:min(132px,36cqw) }
.tab .icon { width:18px; height:23px; margin-right:3px; opacity:0 }
.tab:is(.current,:hover,:focus-within) .icon { opacity:1 }
.tab.current,.tab:hover { background:#f3f4f6; color:var(--ink) }
.tab button:first-child { gap:5px; min-height:30px; padding:5px 6px }
@container(max-width:420px){.tabline.row { padding-inline:5px; gap:1px }.tabline>.icon { width:27px }}
.document { padding:22px; flex:1; overflow:auto; font-size:13px }
h2 { font-size:18px; margin:0; font-weight:600 }
.total { margin:18px 0 10px }
.plan-row { min-height:50px; border-top:1px solid var(--line) }
.plan-row small { width:38px; flex:none }
.plan-row input { min-width:0; flex:1; padding:5px; border-radius:6px; border:1px solid var(--line) }
.adjust{position:relative; color:var(--blue); flex:none; font-size:12px; padding:4px}
.adjust:focus-within{outline:1px solid var(--blue)}
.plan-row .replace{position:absolute;inset:0;width:100%;opacity:0;cursor:pointer}
.plan-row .icon { width:20px }
.buttons { margin-top:22px; justify-content:flex-end; flex-wrap:wrap }
.warn { background:#fff6e6; color:#9c5a16; padding:12px; border-radius:6px }
pre { padding:14px; white-space:pre-wrap; overflow-wrap:anywhere; background:#fff0f0; color:#ac3943; line-height:1.8 }
.code-diff { border:1px solid var(--line); border-radius:8px; overflow:auto }
.code-diff pre { margin:0; padding:1px 12px; font-size:12px }
.code-diff .same { background:white; color:var(--ink) }
.added { background:#eaf9f3; color:#177357 }
.guide { flex:1; overflow:auto; display:flex; flex-direction:column; justify-content:safe center; align-items:center; gap:20px; padding:18px clamp(12px,4cqw,24px) }
.guide .guide-icon { flex:none; color:#b5b8bf; stroke-width:1.3 }
.guide-tools { display:grid; gap:9px; width:min(100%,356px) }
.guide-tools button { display:flex; align-items:center; gap:12px; min-height:56px; padding:9px 16px; border:1px solid #e4e9f1; border-radius:16px; font-size:14px; color:#1f2329 }
.guide-tools button:hover { background:#f3f4f6; border-color:#d2d9e4 }
.guide-tools svg { color:#427bc8 }
@container(max-width:445px){.document{padding:13px}.plan-row small{display:none}.plan-row{gap:4px}}
</style>
