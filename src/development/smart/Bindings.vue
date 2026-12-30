<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElButton, ElDialog, ElEmpty, ElInput, ElSwitch, ElMessageBox } from 'element-plus'
import { Check, Plus, Search, ArrowUpRight, X, Cable } from 'lucide-vue-next'
import { useAssetAccessStore } from '@/business/stores/assetAccess'
import { kinds, referenceOnly, type Kind, type Resource } from './objects'
import AssistantCard from '@/business/components/AssistantCard.vue'
import ObjectIcon from './ObjectIcon.vue'
import { useBuilder } from './store'

const props=defineProps<{item:Resource;kind:Kind|'mcp';standalone?:boolean;profile?:boolean;autoPick?:boolean}>()
const emit=defineEmits<{open:[id:string];picked:[]}>()
const b=useBuilder()
const access=useAssetAccessStore()
const c=computed(()=>props.item.config)
const label=computed(()=>props.kind==='mcp'?'MCP 服务':props.kind==='agents'?'默认智能体':kinds[props.kind].title)
const kindsForCards={skills:'技能',knowledge:'知识',connectors:'连接器',tools:'工具',flows:'工作流',mcp:'MCP',agents:'助理',apps:'工作台',plugins:'会话扩展'} as const
const external=computed(()=>props.kind==='mcp'||referenceOnly(props.kind))
const choices=computed(()=>props.kind==='mcp'?access.mcpDirectory.filter(o=>!o.suspended).map(o=>({
  id:o.id,name:o.name,description:o.description,reason:o.unavailableReason
})):b.w.objects.filter(o=>o.kind===props.kind).map(o=>({id:o.id,name:o.config.name,description:o.config.description,reason:''})))
const ids=computed(()=>props.kind==='mcp'?c.value.mcp:c.value.refs.filter(id=>b.find(id)?.kind===props.kind))
const readOnly=computed(()=>!b.directory.edit)
const filter=ref('')
const bound=computed(()=>ids.value.map(id=>choices.value.find(o=>o.id===id)??{id,name:'服务不可用',description:''})
  .filter(o=>(o.name+o.description).toLowerCase().includes(filter.value.trim().toLowerCase())))
const query=ref('')
const picked=ref<string[]>([...ids.value])
const picking=ref(!!props.autoPick)
const shown=computed(()=>choices.value.filter(o=>(o.name+o.description).toLowerCase().includes(query.value.trim().toLowerCase())))
function pick() {
  picked.value=[...ids.value]
  query.value=''
  picking.value=true
}
function update(values:string[]) {
  if(readOnly.value) return
  if(props.kind==='mcp') c.value.mcp=values
  else {
    c.value.refs=[...c.value.refs.filter(id=>!ids.value.includes(id)),...values]
    c.value.disabled=c.value.disabled.filter(id=>c.value.refs.includes(id))
    if(!props.standalone && !external.value) b.s.ids=[...new Set([...b.s.ids,...values])]
  }
}
function choose(id:string) {
  if(picked.value.includes(id)) picked.value=picked.value.filter(key=>key!==id)
  else picked.value=props.kind==='agents'?[id]:[...picked.value,id]
}
function toggle(id:string) {
  if(readOnly.value) return
  c.value.disabled=c.value.disabled.includes(id)?c.value.disabled.filter(key=>key!==id):[...c.value.disabled,id]
}
async function create() {
  const kind=props.kind
  if(kind==='mcp'||referenceOnly(kind)) return
  const result=await ElMessageBox.prompt(kinds[kind].title+'名称','新建'+kinds[kind].title,{
    inputValidator:value=>!value?.trim()?'请输入名称':b.w.objects.some(o=>o.kind===kind&&o.config.name===value.trim())?'名称已存在':true
  }).catch(()=>undefined)
  if(!result) return
  const item=b.create(kind,result.value.trim())
  update(kind==='agents'?[item.id]:[...ids.value,item.id])
}
</script>
<template>
  <section class="bindings">
    <template v-if="profile">
      <div class="binding-header">
        <h2>{{ label }}</h2>
        <RouterLink v-if="external && !readOnly" :to="'/'+kind">资源中心<ArrowUpRight :size="14"/></RouterLink>
        <ElButton v-if="!readOnly" :icon="Plus" @click="pick">添加{{ label }}</ElButton>
      </div>
      <p class="binding-count">已添加 {{ ids.length }} 项</p>
      <ElInput v-if="ids.length>1||filter" v-model="filter" :prefix-icon="Search" :placeholder="'搜索已添加'+label"
        :aria-label="'搜索已添加'+label" clearable class="binding-search"/>
      <div v-if="bound.length" class="binding-grid">
        <AssistantCard v-for="o in bound" :key="o.id" :name="o.name" :description="o.description"
          :kind="kindsForCards[kind]" :detail="kind==='mcp'?{path:'/mcp',query:{inspect:o.id}}:{path:'/'+kind,query:{object:o.id}}">
          <template v-if="!external" #switch>
            <ElSwitch :disabled="readOnly" :aria-label="'启用'+o.name" :model-value="!c.disabled.includes(o.id)" @change="toggle(o.id)"/>
          </template>
          <template #metadata>
            <span>{{ external?'已引用':c.disabled.includes(o.id)?'已停用':'已启用' }}</span>
            <button v-if="!readOnly" class="remove" :aria-label="'移除'+o.name" @click="update(ids.filter(x=>x!==o.id))">移除</button>
          </template>
        </AssistantCard>
      </div>
      <ElEmpty v-else :description="(filter?'没有符合条件的':'尚未添加')+label" :image-size="72"/>
    </template>
    <template v-else>
      <div class="row heading">
        <strong>{{ label }}</strong><small>{{ ids.length }}</small>
        <RouterLink v-if="external&&!readOnly" :to="'/'+kind" class="link end">资源中心<ArrowUpRight :size="14"/></RouterLink>
        <button v-else-if="!standalone&&!readOnly" class="link end" @click="create">新建{{ kind==='agents'?'智能体':label }}</button>
        <button v-if="!readOnly" class="minor" :aria-label="'添加'+label" @click="pick"><Plus :size="14"/>选择{{ kind==='agents'?'智能体':label }}</button>
      </div>
      <div v-for="id in ids" :key="id" class="row bound">
        <Cable v-if="kind==='mcp'" :size="18"/><ObjectIcon v-else :kind="kind"/>
        <div class="summary">
          <button v-if="kind!=='mcp'" class="clip" @click="emit('open',id)">{{ b.find(id)?.config.name }}</button>
          <span v-else>{{ choices.find(o=>o.id===id)?.name||'服务不可用' }}</span>
          <small class="clip">{{ choices.find(o=>o.id===id)?.description }}</small>
        </div>
        <ElSwitch :disabled="readOnly" v-if="kind!=='mcp'&&!external&&kind!=='agents'" :aria-label="'启用'+b.find(id)?.config.name" :model-value="!c.disabled.includes(id)" @change="toggle(id)"/>
        <button v-if="!readOnly" class="icon" :aria-label="'移除'+choices.find(o=>o.id===id)?.name" @click="update(ids.filter(x=>x!==id))"><X :size="15"/></button>
      </div>
      <p v-if="!ids.length" class="empty-binding">尚未关联{{ label }}</p>
    </template>
    <ElDialog v-model="picking" @closed="emit('picked')" :title="'选择'+label" width="min(440px,92vw)" align-center append-to-body>
      <div class="builder-ui picker-list">
        <label class="row"><Search :size="15"/><input v-model="query" placeholder="搜索名称或用途"/></label>
        <button v-for="o in shown" :key="o.id" class="row" :aria-label="o.name" :aria-pressed="picked.includes(o.id)" :disabled="!!o.reason&&!picked.includes(o.id)" @click="choose(o.id)">
          <Cable v-if="kind==='mcp'" :size="19"/><ObjectIcon v-else :kind="kind"/>
          <span class="summary">{{ o.name }}<small>{{ o.reason||o.description }}</small></span>
          <Check v-if="picked.includes(o.id)" :size="16"/>
        </button>
        <p v-if="!shown.length" class="muted">没有匹配的{{ label }}</p>
      </div>
      <template #footer><button class="finish" @click="update(picked);picking=false">完成</button></template>
    </ElDialog>
  </section>
</template>
<style scoped>
.binding-header { display:flex; align-items:center; gap:8px; flex-wrap:wrap }
.binding-header h2 { margin:0 auto 0 0; font-size:15px; line-height:1.4 }
.binding-header a { display:inline-flex; align-items:center; gap:4px; font-size:13px; color:var(--link) }
.binding-count { margin:3px 0 14px; font-size:12px; color:var(--muted); line-height:1.5 }
.binding-search { width:min(100%,220px); margin-bottom:12px }
.binding-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,268px),1fr)); gap:14px }
.binding-grid .assistant-card { min-height:122px }
.binding-grid :deep(.assistant-card-switch) { margin-inline-start:auto }
.remove { position:relative; margin-inline-start:auto; color:var(--palette-red) }

.heading { flex-wrap:wrap; margin-bottom:14px }
.heading strong { font-size:14px }
.heading .minor { height:28px; padding:0 8px }
.bindings { margin-bottom:20px }
.bound,.empty-binding { border:1px solid var(--line); padding:12px; border-radius:10px; margin-bottom:9px }
.empty-binding { text-align:center; color:var(--muted); padding-block:28px }
.summary { min-width:0; flex:1; text-align:left; overflow-wrap:anywhere }
.summary button { max-width:100%; font-weight:520 }
.summary button:hover { color:var(--blue) }
.summary small { display:block; margin-top:4px }
.picker-list { max-height:55vh; overflow:auto; gap:5px }
.picker-list button,.picker-list label { padding:10px; border-radius:8px; font-size:13px }
.picker-list button:disabled { opacity:.6 }
.picker-list label { border:1px solid var(--line); margin-bottom:8px }
.picker-list input { outline:none; width:100% }
.picker-list button:hover,.picker-list button[aria-pressed=true] { background:var(--soft); color:var(--blue) }
.finish { padding:8px 16px; background:var(--blue); color:white; border-radius:8px }
</style>
