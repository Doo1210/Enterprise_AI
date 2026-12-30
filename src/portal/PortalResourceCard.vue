<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { ElSwitch } from 'element-plus'
import { Check, KeyRound, Plus, Settings2, Trash2 } from 'lucide-vue-next'
import AssistantCard from '@/business/components/AssistantCard.vue'
import ResourceCardField from '@/business/components/ResourceCardField.vue'
import { needsAuth } from './catalog'
import { centerTab, resourceDialogType, type resourceCard } from './resourceCenter'

const props=defineProps<{
  card:ReturnType<typeof resourceCard>
  mode:'catalog'|'mine'
}>()
const emit=defineEmits<{open:[];activate:[];edit:[];toggle:[];remove:[]}>()
import { usePortalDemo } from './demo'
const demo=usePortalDemo()
const item=computed(()=>props.card.r)
const route=useRoute()
const detail=computed(()=>!resourceDialogType(item.value)
  ? {path:route.path,query:{...route.query,detail:item.value.id}} : undefined)
const tab=computed(()=>centerTab(item.value.type))
const disabled=computed(()=>demo.scene==='disabled')
const pending=computed(()=>needsAuth(item.value)&&!item.value.authorized)
const switchable=computed(()=>item.value.owned && props.mode==='mine')
const status=computed(()=>{
  if(!item.value.owned)return
  if(pending.value)return demo.scene==='expired'?'授权已过期':'待授权'
  if(!item.value.enabled)return '已停用'
  if(props.mode==='mine' && needsAuth(item.value))return '已授权'
})
const action=computed(()=>item.value.owned?(demo.scene==='expired'?'重新授权':'去授权'):tab.value.action)
</script>

<template>
  <AssistantCard :kind="tab.label" :name="item.name" :description="item.desc || card.category"
    :connector-id="item.type==='连接器'?item.id.replace(/^directory:/,''):undefined"
    :status="status" :detail="disabled?undefined:detail" :opens-dialog="!disabled&&!detail"
    :unavailable-reason="disabled?'资源已停用，暂不可用':undefined" :open-label="'查看'+item.name" @open="disabled?demo.choose():emit('open')">
    <template v-if="mode==='mine'||item.toolIdentifier" #subtitle>
      <small v-if="mode==='mine'" class="muted">{{ tab.label }} · {{ card.origin }}</small>
      <ResourceCardField v-else-if="item.toolIdentifier" identifier :text="item.toolIdentifier" opens-dialog @open="emit('open')"/>
    </template>
    <template v-if="!disabled&&switchable" #switch>
      <ElSwitch :model-value="item.enabled" @change="emit('toggle')" size="small" :aria-label="'启用'+item.name"/>
    </template>
    <template #metadata>
      <span v-if="mode!=='mine'" class="muted ellipsis">{{ card.category }} · {{ card.origin }}</span>
      <span v-else-if="item.scope!=='智能助理和工作台'" class="muted ellipsis">{{ item.scope }}</span>
      <button v-if="disabled" class="card-action theme-link" @click="demo.choose()">模拟恢复使用</button>
      <div v-else class="card-controls">
        <button v-if="!item.owned||pending" class="card-action theme-link" @click="emit('activate')">
          <component :is="item.owned?KeyRound:Plus" :size="14"/>{{ action }}
        </button>
        <button v-if="mode==='catalog' && item.owned && !pending" class="card-action managed"
          :aria-label="'配置'+item.name" title="资源配置" @click="emit('edit')">
          <Check :size="14"/>{{ tab.status }}
        </button>
        <template v-if="mode==='mine'">
          <button class="icon-button" :aria-label="'配置'+item.name" title="配置" @click="emit('edit')"><Settings2 :size="16"/></button>
          <button class="icon-button remove" :aria-label="'移除'+item.name" title="移除" @click="emit('remove')"><Trash2 :size="16"/></button>
        </template>
      </div>
    </template>
  </AssistantCard>
</template>

<style scoped>
.card-controls,.card-action { display:inline-flex; align-items:center; gap:5px }
.card-controls { margin-left:auto; position:relative; z-index:1 }
.card-action { font-size:13px; font-weight:500; min-height:30px; padding-inline:5px; white-space:nowrap }
.managed { color:var(--muted) }
.managed:hover { color:var(--link) }
.remove:hover { color:var(--palette-red) }
@media (pointer:coarse) {
  .card-controls button { min-height:40px; min-width:40px; justify-content:center }
}
</style>
