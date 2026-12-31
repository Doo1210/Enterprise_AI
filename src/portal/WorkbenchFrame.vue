<script setup lang="ts">
import { ElButton } from 'element-plus'
import PageHeader from '@/business/components/PageHeader.vue'
import PanelToggleIcon from '@/components/PanelToggleIcon.vue'
import './portal.css'
defineProps<{title:string}>()
const open=defineModel<boolean>('open',{required:true})
</script>

<template>
  <section class="page-surface page-with-control-inset" :aria-label="title">
    <div class="workbench" :class="{open}">
      <PageHeader :title="title">
        <template #actions>
          <slot name="actions"/>
          <el-button :aria-expanded="open" @click="open=!open">
            <PanelToggleIcon side="right" :expanded="open"/>{{ open?'收起':'打开' }} Agent 会话
          </el-button>
        </template>
      </PageHeader>
      <slot/>
      <div v-if="open" class="rail portal-ui"><slot name="agent"/></div>
    </div>
  </section>
</template>
<style scoped>
.page-surface:has(> .workbench) { height:100%; min-height:0 }
.workbench { height:100%; display:grid; grid-template-rows:auto minmax(0,1fr); grid-template-columns:minmax(0,1fr) }
.workbench.open { grid-template-columns:minmax(0,1fr) clamp(390px,38%,510px) }
.page-controls { grid-column:1/-1; margin-bottom:10px }
.page-controls :deep(.el-button > span) { gap:5px }
.rail { min-height:0; border-left:1px solid var(--line) }
:slotted(.business) { min-width:0; overflow:auto; container-type:inline-size }
@container (max-width:850px) {
  .workbench.open { grid-template-columns:minmax(0,1fr) }
  .open :slotted(.business) { display:none }
  .rail { border:none }
}
</style>
