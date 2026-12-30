<script setup lang="ts">
import { useTemplateRef } from 'vue'
import type { DropdownInstance } from 'element-plus'
import { Ellipsis, FileText, Folder, LogOut, Pencil, Trash2, UsersRound } from 'lucide-vue-next'
import ResourceCardFooter from './ResourceCardFooter.vue'
import type { RouteLocationRaw } from 'vue-router'

defineProps<{
  cards: {
    id: string
    name: string
    description: string
    ownerName: string
    memberCount: number
    fileCount: number
    permission: string
    isOwner: boolean
    to: RouteLocationRaw
  }[]
}>()

const ownerActions = [
  { id: 'edit', label: '编辑空间信息', icon: Pencil, destructive: false },
  { id: 'members', label: '管理成员', icon: UsersRound, destructive: false },
  { id: 'delete', label: '删除空间', icon: Trash2, destructive: true },
] as const
const memberActions = [
  { id: 'members', label: '查看成员', icon: UsersRound, destructive: false },
  { id: 'leave', label: '退出空间', icon: LogOut, destructive: true },
] as const
type SpaceAction = (typeof ownerActions | typeof memberActions)[number]['id']
const emit = defineEmits<{ action: [command: SpaceAction, spaceId: string] }>()
const menus = useTemplateRef<DropdownInstance[]>('menus')

function closeMenu(spaceId: string) {
  const triggerId = 'shared-space-menu-' + spaceId
  menus.value?.find(menu => menu.triggerId === triggerId)?.handleClose()
  document.getElementById(triggerId)?.focus({ preventScroll: true })
}
</script>

<template>
  <ul class="workspace-card-grid" role="list" aria-label="共享空间">
    <li v-for="card in cards" :key="card.id">
      <div class="workspace-card resource-card-elevated" data-resource-kind="共享空间">
        <RouterLink :to="card.to" class="card-link" :aria-labelledby="'shared-space-name-' + card.id"
          :aria-describedby="`shared-space-permission-${card.id} shared-space-owner-${card.id} shared-space-summary-${card.id} shared-space-stats-${card.id}`">
          <div class="card-heading">
            <span class="card-icon"><Folder :size="22" aria-hidden="true" /></span>
            <div class="card-title">
              <div class="card-title-line">
                <span class="card-name" :id="'shared-space-name-' + card.id" :title="card.name">{{ card.name }}</span>
                <span class="workspace-permission-badge" :id="'shared-space-permission-' + card.id" title="我的权限">
                  <span class="visually-hidden">我的权限 </span>{{ card.permission }}
                </span>
              </div>
              <span class="card-owner" :id="'shared-space-owner-' + card.id" :title="card.ownerName">
                <span class="visually-hidden">创建者 </span>{{ card.ownerName }}
              </span>
            </div>
          </div>
          <p v-show="card.description" class="card-description" :id="'shared-space-summary-' + card.id" :title="card.description">{{ card.description }}</p>
        </RouterLink>
        <ResourceCardFooter :id="'shared-space-stats-' + card.id">
          <button type="button" class="card-count member-count" aria-haspopup="dialog"
            :title="card.isOwner ? '管理成员' : '查看成员'"
            :aria-label="`${card.memberCount} 名成员，${card.isOwner ? '管理成员' : '查看成员'}：${card.name}`"
            @click="emit('action', 'members', card.id)">
            <UsersRound :size="14" aria-hidden="true" />{{ card.memberCount }} 名成员
          </button>
          <span class="card-count"><FileText :size="14" aria-hidden="true" />{{ card.fileCount }} 个文件</span>
        </ResourceCardFooter>
      </div>
      <el-dropdown ref="menus" :id="'shared-space-menu-' + card.id" class="card-menu" trigger="click" placement="bottom-end"
        :persistent="false" @command="emit('action', $event, card.id)">
        <button type="button" class="card-menu-trigger" :aria-label="'更多操作：' + card.name" title="更多操作"
          @keydown.esc.stop="closeMenu(card.id)">
          <Ellipsis :size="18" aria-hidden="true" />
        </button>
        <template #dropdown>
          <el-dropdown-menu @keydown.esc.capture.stop="closeMenu(card.id)">
            <el-dropdown-item v-for="action in card.isOwner ? ownerActions : memberActions" :key="action.id"
              :command="action.id" :icon="action.icon" :class="{ 'card-menu-danger': action.destructive }">
              {{ action.label }}
            </el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </li>
  </ul>
</template>

<style scoped src="./workspaceCards.css"></style>
<style scoped>
.member-count {
  position: relative; padding: 5px 4px; margin: -5px -4px;
  border: 0; border-radius: 5px; color: var(--link); background: transparent;
}
.member-count:is(:hover, :focus-visible) { background: var(--surface-hover); }
.visually-hidden { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.card-menu { position: absolute; inset-block-start: 10px; inset-inline-end: 9px; }
.card-menu-trigger {
  display: grid;
  place-items: center;
  width: var(--card-menu-size);
  height: var(--card-menu-size);
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--muted);
}
.card-menu-trigger:hover, .card-menu-trigger[aria-expanded="true"] {
  color: var(--text);
}
.card-menu-danger { color: var(--el-color-danger); }
</style>
