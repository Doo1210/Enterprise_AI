<script setup lang="ts">
import { ref } from 'vue'
import { ElInput, ElButton, ElMessage, type InputInstance } from 'element-plus'
import { Copy } from 'lucide-vue-next'

const props = withDefaults(defineProps<{ id: string; noun?: string }>(), { noun: '助理' })
const input = ref<InputInstance>()

async function copyId() {
  try {
    await navigator.clipboard.writeText(props.id)
    ElMessage.success('已复制' + props.noun + ' ID')
  } catch {
    input.value?.select()
    ElMessage.warning('已选中' + props.noun + ' ID，请手动复制')
  }
}
</script>

<template>
  <el-input ref="input" :model-value="id" :aria-label="noun + ' ID'" class="assistant-id-input" readonly>
    <template #append><el-button :icon="Copy" :aria-label="'复制' + noun + ' ID'" @click="copyId">复制</el-button></template>
  </el-input>
</template>

<style scoped>
.assistant-id-input :deep(.el-input__inner) { font-family: ui-monospace, SFMono-Regular, monospace; font-size: 12px; }
</style>
