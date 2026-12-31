<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { Bot, PanelsTopLeft } from 'lucide-vue-next'
import WorkbenchFrame from '@/portal/WorkbenchFrame.vue'
import Chat from '@/portal/Chat.vue'
import type { Agent, Board } from '@/portal/catalog'
import type { BoardSession, Capability } from '@/portal/store'
import { assistantIconOption } from '@/business/assistantIcons'
import BomPreviewView from '@/business/views/BomPreviewView.vue'
import { files } from '@/business/stores/bomPreview'
import { agentIcon } from '../smart/agentProfile'
import { workbenchPreview } from '../smart/source'
import { useBuilder } from '../smart/store'
import { isBom, log, useAppDebug, type Instance } from './store'

const {run}=defineProps<{run:Instance}>()
const debug=useAppDebug()
const b=useBuilder()
const config=computed(()=>run.app.config)
const preview=computed(()=>workbenchPreview(config.value.code,config.value.files['src/style.css']))
const agents=computed<Agent[]>(()=>[
  {id:'',name:'工作台助手',color:'#4268ee',desc:'',icon:Bot,builtins:[]},
  ...b.grants.filter(g=>g.type==='智能体'&&g.available&&config.value.enterpriseRefs?.includes(g.id))
    .map(g=>({id:g.id,name:g.name,icon:Bot,color:'#4268ee',desc:'企业智能体',builtins:[]})),
  ...b.w.objects.filter(o=>o.kind==='agents'&&!config.value.disabled.includes(o.id)).map(o=>{
    const c=(run.objects.find(x=>x.id===o.id)??o).config
    return {id:o.id,name:c.name,icon:assistantIconOption(agentIcon(c.icon)).icon,color:'#4268ee',desc:c.description,builtins:c.refs}
  }),
])
const board=computed<Board>(()=>({
  id:run.object,name:config.value.name,desc:config.value.description,icon:PanelsTopLeft,color:'#4464eb',
  agent:run.objects.find(x=>x.kind==='agents')?.id??'', noun:isBom(run)?'清单':'页面',
  read:isBom(run)?'对比两份 BOM 清单':'查看当前页面上下文',
  write:isBom(run)?'只看新增物料':'有哪些可用的能力？',rows:[],initial:'',done:'',
}))
// 工作台使用应用端的会话组件，读写本次调试的数据。
const selected=ref('')
const session:BoardSession=reactive({
  current:0,
  get records(){
    const s=run.session
    return isBom(run)?[{id:files[s.base].name,name:files[s.target].name,owner:'',note:'',done:false}]:[]
  },
  chat:{
    get agent(){return run.agent},
    set agent(id:string){run.agent=id;log(run,'控制台','切换智能体',agents.value.find(a=>a.id===id)?.name??'工作台助手')},
    get draft(){return run.input},set draft(text:string){run.input=text},
    get attachments(){return run.files},
    selected,
    get turns(){return run.turns.map(t=>({agent:t.agentId??'',prompt:t.input,reply:t.output,used:t.files,context:t.context??''}))},
  },
})
const capabilities=computed<Capability[]>(()=>[
  ...['read','write'].map(id=>({id,name:id==='read'?board.value.read:board.value.write,source:'当前工作台',reason:'',desc:config.value.name})),
  ...run.objects.filter(o=>o.kind==='tools'&&(config.value.refs.includes(o.id)||agents.value.find(a=>a.id===run.agent)?.builtins.includes(o.id)))
    .map(o=>({id:o.id,name:o.config.name,source:config.value.refs.includes(o.id)?'当前工作台':'Agent 自带',desc:'工具',reason:''})),
  ...run.files.map(name=>({id:'file:'+name,name,source:'本次会话',desc:'文件',reason:''})),
])
function submit(){
  const option=capabilities.value.find(x=>x.id===selected.value)
  const input=[option&&!run.input.includes(option.name)?option.name:'',run.input].filter(Boolean).join(' · ')
  debug.send(run,input,run.files)
  selected.value=''
}
</script>
<template>
  <div class="shell-main">
    <WorkbenchFrame v-model:open="run.chat" :title="config.name">
      <div class="business">
        <BomPreviewView v-if="isBom(run)" :runtime="run.session" embedded @compared="debug.recordComparison(run,$event)"/>
        <iframe v-else sandbox="" :key="run.generation" :srcdoc="preview" title="工作台页面预览"/>
      </div>
      <template #agent>
        <Chat :board="board" :chat="session.chat" :session="session"
          :runtime="{agents,capabilities,description:config.description||'我可以帮你查看当前工作台的内容。',submit}"/>
      </template>
    </WorkbenchFrame>
  </div>
</template>
<style scoped>
.business { display:flex; flex-direction:column; min-height:0 }
.business :deep(.bom) { min-height:0; flex:1 }
iframe { display:block; width:100%; border:0; flex:1 }
</style>
