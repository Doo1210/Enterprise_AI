<script setup lang="ts">
import { ElDropdown,ElDropdownMenu } from 'element-plus'
import { Ellipsis } from 'lucide-vue-next'
defineProps<{name:string}>()
</script>
<template>
  <ElDropdown trigger="click" placement="bottom-end">
    <button :aria-label="'更多操作：'+name" title="更多操作"><Ellipsis :size="18"/></button>
    <template #dropdown><ElDropdownMenu><slot/></ElDropdownMenu></template>
  </ElDropdown>
</template>
<style scoped>
button { display:grid; place-items:center; width:34px; height:34px; border:1px solid var(--line); border-radius:8px; color:var(--muted) }
button:hover { background:var(--surface-hover) }
</style>
