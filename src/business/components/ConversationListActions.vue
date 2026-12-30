<script lang="ts">
import type { InjectionKey } from 'vue'

export const conversationPanelKey: InjectionKey<{
  narrow: boolean
  collapsed: boolean
  toggle: () => void
  newChat: () => void
}> = Symbol('conversationPanel')
</script>

<script setup lang="ts">
import PanelToggleIcon from '@/components/PanelToggleIcon.vue'
import NewConversationIcon from '@/components/NewConversationIcon.vue'
import { computed, inject } from 'vue'

const panel = inject(conversationPanelKey, null)
const label = computed(() => panel?.narrow ? '会话列表' : panel?.collapsed ? '展开会话列表' : '收起会话列表')
</script>

<template>
  <div v-if="panel" class="conversation-list-actions">
    <button type="button" :aria-label="label" :title="label" @click="panel.toggle"
      :aria-controls="panel.narrow ? undefined : 'session-panel'"
      :aria-expanded="panel.narrow ? undefined : !panel.collapsed">
      <PanelToggleIcon :expanded="!panel.narrow && !panel.collapsed" />
    </button>
    <button v-if="!panel.narrow && panel.collapsed" type="button" aria-label="新建会话" title="新建会话" @click="panel.newChat">
      <NewConversationIcon />
    </button>
  </div>
</template>

<style scoped>
.conversation-list-actions { display:flex; align-items:center; flex:none; gap:2px }
.conversation-list-actions button { display:grid; place-items:center; width:var(--conversation-action-size); height:var(--conversation-action-size); border-radius:6px; color:var(--muted) }
.conversation-list-actions button:first-child { border-radius:50% }
.conversation-list-actions button:hover { background:var(--surface-hover); color:var(--text) }
</style>
