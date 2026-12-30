<script setup lang="ts">
import { FolderOpen } from 'lucide-vue-next'
import type { WorkspaceDirectoryDisplay } from '@/business/workspaceDirectory'

defineProps<{ directory?: WorkspaceDirectoryDisplay; unavailable?: boolean }>()
</script>

<template>
  <span class="session-bindings" :title="directory?.path" role="group" aria-label="工作目录">
    <FolderOpen :size="16" aria-hidden="true" />
    <span>{{ directory?.label ?? '原工作目录' }}</span>
    <small v-if="unavailable">不可用</small>
  </span>
</template>

<style scoped>
.session-bindings { display:inline-flex; align-items:center; gap:6px; min-width:0; max-width:42%; color:var(--muted) }
.session-bindings svg, .session-bindings small { flex:none }
.session-bindings span { overflow:hidden; white-space:nowrap; text-overflow:ellipsis }
.session-bindings small { color:var(--text-secondary); font-size:11px }
</style>
