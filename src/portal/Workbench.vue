<script setup lang="ts">
import DetailBreadcrumbs from '@/business/components/DetailBreadcrumbs.vue'
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { CheckCircle2 } from 'lucide-vue-next'
import PageHeader from '@/business/components/PageHeader.vue'
import WorkbenchRecords from '@/business/components/WorkbenchRecords.vue'
import { usePlatformStore } from '@/business/stores/platform'
import { ET_DESIGN_WORKBENCH_ID } from '@/business/stores/sample'
import { etReviewId } from '@/business/stores/scenarioTasks'
import { useEtDrawingReviewStore } from '@/business/stores/etDrawingReview'
import { provideWorkbenchAssistant } from '@/business/workbenchAssistant'
import PanelToggleIcon from '@/components/PanelToggleIcon.vue'
import { workAgent, type Board } from './catalog'
import { usePortalDemo } from './demo'
import { boardSession, cancelPending, usePortal } from './store'
import Chat from './Chat.vue'
import './portal.css'

const EtDesignWorkbench = defineAsyncComponent(() => import('@/business/components/EtDesignWorkbench.vue'))
const props = defineProps<{ board: Board }>()
const route = useRoute()
const portal = usePortal()
const platform = usePlatformStore()
const boardId = 'workbench/' + props.board.id
const demo=usePortalDemo()
const sample=ref(boardSession(props.board))
const state=computed(()=>demo.scene?sample.value:portal.sessions[props.board.id])
const recordList = ref<HTMLElement>()
function returnToList() {
  recordList.value?.scrollTo({top:0})
  recordList.value?.focus({preventScroll:true})
}
const row = computed(() => portal.current(props.board,state.value))
const records = computed(() => state.value.records.map(item => ({
  id: item.id, title: item.name, owner: item.owner, detail: item.note,
  status: item.done ? props.board.done : props.board.initial,
})))
const open = ref(window.innerWidth >= 1080)
const engineering = props.board.id === 'design'
const et = computed(() => platform.openableWorkbenches.find(w => w.id === ET_DESIGN_WORKBENCH_ID))
const review = engineering ? useEtDrawingReviewStore() : undefined
const hasReview = computed(() => review?.hasWorkspaceAccess && !!et.value)
const normalOpen=ref(open.value)
watch(()=>demo.scene,(mode,previous)=>{
  if(!previous)normalOpen.value=open.value
  if(!mode){open.value=normalOpen.value;return}
  sample.value=boardSession(props.board)
  sample.value.records[0].done=mode==='done'
  open.value=mode==='confirm'
  if(mode==='confirm'){
    const chat=sample.value.chat
    chat.draft='请帮我'+props.board.write
    portal.send(chat,props.board,sample.value)
  }
},{immediate:true})
const reviewing = computed(() => demo.scene!=='confirm' && hasReview.value && route.query.view !== 'list')

// The drawing tools and the record panel use different IDs for the same agent.
if (engineering) {
  const { selection } = provideWorkbenchAssistant(et)
  watch(() => state.value.chat.agent, id => {
    selection.value = id === portal.defaultId ? '' : workAgent(id)
  }, { immediate: true })
  watch(selection, id => {
    const agent = portal.allAgents.find(a => workAgent(a.id) === id)?.id ?? portal.defaultId
    if (state.value.chat.agent === agent) return
    cancelPending(state.value.chat)
    state.value.chat.selected = ''
    state.value.chat.agent = agent
  })
  watch(reviewing, active => {
    if (active) selectRecord(etReviewId)
  }, { immediate: true })
}
function selectRecord(id: string) {
  const index = state.value.records.findIndex(item => item.id === id)
  if (index < 0 || state.value.current === index) return
  cancelPending(state.value.chat)
  state.value.current = index
}
async function processRecord() {
  const record = row.value
  const session = state.value
  try {
    await ElMessageBox.confirm('将对「'+record.id+' · '+record.name+'」执行“'+props.board.write+'”。','确认操作',
      {confirmButtonText:'确认'+props.board.write,cancelButtonText:'取消'})
  } catch {return}
  if(state.value===session)portal.finish(props.board,record.id,undefined,session)
}
</script>

<template>
  <section class="page-surface page-with-control-inset" :aria-label="board.name">
    <EtDesignWorkbench v-if="reviewing" :page-title="etReviewId+' 图纸评审'" review-entry :fallback-label="portal.findAgent(portal.defaultId).name"
      :parent="{label:'图纸列表',to:{path:route.path,query:{view:'list'}}}"/>
    <div v-else class="workbench" :class="{open}">
      <PageHeader :title="board.name">
        <template #actions>
          <el-button v-if="hasReview" type="primary" @click="demo.choose();$router.push(route.path)">打开 {{ etReviewId }} 评审</el-button>
          <el-button :aria-expanded="open" @click="open=!open">
            <PanelToggleIcon side="right" :expanded="open"/>{{ open?'收起':'打开' }} Agent 会话
          </el-button>
        </template>
      </PageHeader>
      <div ref="recordList" class="business" tabindex="-1">
        <WorkbenchRecords :key="demo.scene" :directory="boardId" :title="board.noun" :records="records"
          :statuses="[board.initial,board.done]" :selected="row.id" searchable
          show-owner :done-status="board.done" @select="selectRecord">
          <section class="detail" :aria-label="board.noun+'详情'">
            <div class="record-title">
              <DetailBreadcrumbs :parent="{label:board.noun+'列表',action:returnToList}" :title="row.name" heading="h2"/>
              <small>{{ row.id }}</small>
            </div>
            <p>负责人　{{ row.owner }}</p>
            <label>处理备注<textarea v-model="row.note" :readonly="row.done" maxlength="360"/></label>
            <div class="actions">
              <span v-if="row.done" class="success"><CheckCircle2 :size="15"/>{{ board.done }}</span>
              <template v-else>
                <small>修改在本页自动保留</small>
                <el-button type="primary" @click="processRecord">{{ board.write }}</el-button>
              </template>
            </div>
          </section>
        </WorkbenchRecords>
      </div>
      <div v-if="open" class="rail portal-ui"><Chat :session="state" :chat="state.chat" :board="board"/></div>
    </div>
  </section>
</template>

<style scoped>
.page-surface:has(> .workbench) { height:100%; min-height:0 }
.workbench { height:100%; display:grid; grid-template-rows:auto minmax(0,1fr); grid-template-columns:minmax(0,1fr) }
.workbench.open { grid-template-columns:minmax(0,1fr) clamp(390px,38%,510px) }
.page-controls { grid-column:1/-1; margin-bottom:10px }
.page-controls :deep(.el-button > span) { gap:5px }
.success { display:inline-flex; gap:5px; align-items:center; font-size:13px; color:var(--link) }
.rail { min-height:0; border-left:1px solid var(--line) }
.business { min-width:0; overflow:auto; container-type:inline-size }
small,.detail p { color:var(--muted); font-size:12px; font-weight:400 }
.detail { margin:24px var(--page-control-inline); padding-top:20px; border-top:1px solid var(--line); font-size:13px }
.record-title { display:flex; flex-wrap:wrap; align-items:center; gap:10px; margin:0; font-size:16px; font-weight:600 }
.detail p { margin:10px 0 18px }
.detail textarea { display:block; width:100%; margin:8px 0 14px; padding:10px; border:1px solid var(--line-strong); border-radius:8px; font:inherit; line-height:1.6; min-height:100px; resize:vertical }
.detail textarea:focus { outline:1px solid var(--accent) }
.actions { display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap }
.success { color:#118760 }
@container (max-width:850px) {
  .workbench.open { grid-template-columns:minmax(0,1fr) }
  .open .business { display:none }
  .rail { border:none }
}
</style>
