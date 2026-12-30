<script setup lang="ts">
import { ElDrawer } from 'element-plus'
import ObjectEditor from './ObjectEditor.vue'
import type { Resource } from './objects'
defineProps<{workbench:Resource}>()
const appPanel=defineModel<string>({required:true})
const emit=defineEmits<{open:[id:string]}>()
</script>
<template>
    <ElDrawer v-if="appPanel" :model-value="true" title="工作台配置" size="min(680px,100vw)"
      append-to-body class="workbench-options" @closed="appPanel=''">
      <div class="builder-ui">
        <ObjectEditor :item="workbench" standalone :workbench-pane="appPanel" @open="id=>{appPanel='';emit('open',id)}"/>
      </div>
    </ElDrawer>
</template>
<style>
.workbench-options.el-drawer .el-drawer__header { margin:0; padding:16px 20px; border-bottom:1px solid var(--line); color:var(--text) }
.workbench-options.el-drawer .el-drawer__body { min-height:0; padding:0 }
</style>
