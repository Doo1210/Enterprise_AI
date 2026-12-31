<script setup lang="ts">
import { computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useShell } from '@/store'
import { themeVars } from '@/business/themeColors'
import '@/business/styles.css'
import PluginDebugToolbar from '@/business/components/PluginDebugToolbar.vue'
import RunTrace from './RunTrace.vue'
import TestWorkbench from './TestWorkbench.vue'
import { snapshots } from '../lifecycle/versions'
import { useBuilder } from '../smart/store'
import { useAppDebug } from './store'
import TestChat from './TestChat.vue'

const debug=useAppDebug()
const builder=useBuilder()
const route=useRoute()
const router=useRouter()
const shell=useShell()
const run=computed(()=>debug.active)
const versions=computed(()=>{
  const o=run.value&&builder.find(run.value.object)
  return o?snapshots(o):[]
})
function changeVersion(e:Event){
  const select=e.target as HTMLSelectElement
  if(run.value&&!debug.reload(run.value,select.value))select.value=run.value.session.version
}
const board=computed(()=>run.value?.app.kind==='apps')
const full=computed(()=>route.query.full==='1')
function fullscreen(){
  void router.replace({query:{...route.query,full:full.value?undefined:'1'}})
}
function escape(e:KeyboardEvent){
  if(e.defaultPrevented||e.key!=='Escape'||!run.value||shell.mobileOpen||document.querySelector('.el-overlay:not([style*="display: none"]),.el-popper:not([style*="display: none"])'))return
  if(run.value.session.panel!=='collapsed')run.value.session.panel='collapsed'
  else if(full.value)fullscreen()
  else debug.back(run.value)
}
onMounted(()=>window.addEventListener('keydown',escape))
onUnmounted(()=>window.removeEventListener('keydown',escape))
watch(()=>shell.spaceId,()=>{if(route.name==='studio-debug')void router.replace('/applications')})
</script>

<template>
  <section v-if="run" :key="run.id" class="business-root runtime page-with-control-inset" aria-label="应用调试预览"
    :class="{fullscreen:full}" :style="themeVars(shell.logos.theme)">
    <div class="stage" :class="{workbench:board}" data-debug-area>
      <PluginDebugToolbar v-model="run.position" :project-id="run.object" application
        :fullscreen="full" :has-error="!!(run.issue||run.session.error)" :panel-open="run.session.panel!=='collapsed'" @fullscreen="fullscreen"
        @panel="run.session.panel=run.session.panel==='collapsed'?'open':'collapsed'"
        @back="debug.back(run)" @reload="debug.reload(run)" @stop="debug.stop(run)"/>
      <TestWorkbench v-if="board" :run="run"/>
      <TestChat v-else :run="run"/>
    </div>
    <aside v-if="run.session.panel!=='collapsed'" class="inspector" :class="{expanded:run.session.panel==='full'}" aria-label="运行追踪侧栏"
      @keydown.esc.stop="run.session.panel='collapsed'">
      <RunTrace :run="run">
        <select v-if="versions.length" :value="run.session.version" aria-label="调试版本" @change="changeVersion">
          <option>草稿</option>
          <option v-for="v in versions" :key="v.tag" :value="v.tag">{{v.tag}}</option>
        </select>
      </RunTrace>
    </aside>
  </section>
  <div v-else class="ended"><p>调试已结束，或当前空间无权访问。</p><RouterLink to="/applications">返回应用开发</RouterLink></div>
</template>
<style scoped>
.runtime { height:100%; position:relative; display:flex; overflow:hidden; container:runtime / inline-size }
.runtime.fullscreen { position:fixed; inset:0; z-index:1000; background:var(--surface) }
.stage { flex:1; display:flex; flex-direction:column; min-width:0; position:relative; container-type:inline-size }
.stage :deep(.debug-layer) { flex:none }
.stage.workbench { --debug-top:13px; --debug-right:192px; --debug-below:56px }
.stage:not(.workbench):has(.has-sidebar) { --debug-top:48px; --debug-right:12px }
.stage :deep(.debug-layer:not(.moved) + *) { --bar-width:500px }
.stage :deep(.debug-layer.folded:not(.moved) + *) { --bar-width:78px }
.stage :deep(.session-heading) { margin-right:var(--bar-width,0) }
.stage :deep(.has-sidebar .session-heading) { margin-right:0 }
.stage.workbench :deep(.page-title-start) { max-width:calc(100% - 176px - var(--bar-width,0px)) }
.stage.workbench :deep(.page-title-start h1) { white-space:nowrap; overflow:hidden; text-overflow:ellipsis }
@container (max-width:950px) {
  .stage :deep(.debug-layer:not(.moved,.folded) + *) { --bar-width:260px }
}
@container (max-width:609px) {
  .stage :deep(.debug-layer:not(.moved,.folded) + *) { --bar-width:0px }
  .stage.workbench :deep(.debug-layer.folded:not(.moved) .debug-toolbar) { right:166px }
  .stage.workbench :deep(.page-title-start) { max-width:calc(100% - 203px) }
}
.inspector { display:flex; flex-direction:column; flex:none; container-type:inline-size; z-index:12; background:var(--surface); border-left:1px solid var(--line); --page-control-inline:16px }
.inspector select { font:inherit; font-size:12px; border:1px solid var(--line); background:var(--surface); padding:4px 6px; border-radius:6px; color:var(--text-secondary); cursor:pointer }
.inspector.expanded { position:absolute; inset:0; width:100% }
.inspector:not(.expanded) { width:clamp(320px,100% - 870px,min(32%,520px)) }
@container runtime (max-width:1190px) {
  .inspector:not(.expanded) { position:absolute; inset:0 0 0 auto; width:min(100%,420px); box-shadow:-6px 0 24px #152c5412 }
  .stage:has(+ .inspector) :deep(.debug-layer) { visibility:hidden }
}
.ended { padding:10vh 20px; text-align:center; color:var(--muted); line-height:2.5 }
.ended a { color:var(--blue) }
</style>
