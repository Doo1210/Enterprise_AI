<script setup lang="ts">
import { ElTooltip } from 'element-plus'
import type { WorkspaceDirectoryDisplay } from '@/business/workspaceDirectory'
import ConversationListActions from './ConversationListActions.vue'
import ConversationDirectoryLabel from './ConversationDirectoryLabel.vue'

defineProps<{
  title?: string
  directory?: WorkspaceDirectoryDisplay
  unavailable?: boolean
  embedded?: boolean
}>()
</script>

<template>
  <header class="conversation-header" :class="{ 'is-blank': !title }">
    <ConversationListActions v-if="!embedded" />
    <div v-if="title" class="session-heading">
      <ElTooltip :content="title" placement="bottom-start" popper-class="session-title-tip"
        :show-after="100" :hide-after="0" :offset="6" :show-arrow="false" :enterable="false" :persistent="false">
        <h1>{{ title }}</h1>
      </ElTooltip>
      <ConversationDirectoryLabel :directory="directory" :unavailable="unavailable" />
    </div>
    <slot />
  </header>
</template>

<style scoped>
.conversation-header {
  display: flex; flex: none; align-items: center; gap: 8px; min-width: 0;
  height: var(--conversation-header-height); padding-inline: 12px;
  font-size: var(--conversation-label-size); line-height: 20px; color: var(--text);
}
.conversation-header:not(.is-blank) { box-shadow: inset 0 -1px var(--line); }
.is-blank { justify-content: flex-end; }
.is-blank .conversation-list-actions { margin-inline-end: auto; }
.session-heading { display: flex; flex: 1; align-items: center; gap: 14px; min-width: 0; }
.session-heading h1 {
  min-width: 0; max-width: 65%; margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font: inherit; font-weight: 500;
}
:global(.el-popper.session-title-tip) {
  max-width: min(480px, calc(100vw - 24px)); padding: 3px 7px; line-height: 1.5;
  overflow-wrap: anywhere; transition-duration: 80ms;
}
@container (max-width: 560px) {
  .conversation-header { padding-inline: 8px; gap: 4px; }
  .session-heading { gap: 8px; }
  .session-heading h1 { max-width: 55%; }
}
</style>
