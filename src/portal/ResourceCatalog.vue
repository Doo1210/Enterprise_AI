<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElButton } from 'element-plus'
import { CircleCheck, FolderOpen, SearchX } from 'lucide-vue-next'
import type { Resource } from './catalog'
import { centerTab, centerTabs, resourceCard } from './resourceCenter'
import { usePortalDemo } from './demo'
import PortalResourceCard from './PortalResourceCard.vue'
import ResourceDirectory from './ResourceDirectory.vue'

const emit=defineEmits<{
  edit:[resource:Resource]
  open:[resource:Resource]
  activate:[resource:Resource]
}>()
const props=defineProps<{resources:Resource[]}>()
const demo=usePortalDemo()
const route=useRoute()
const router=useRouter()
const tab=computed(()=>centerTab(route.query.type))
const search=ref('')
const count=computed(()=>props.resources.filter(r=>r.owned && r.type===tab.value.type).length)
const items=computed(()=>{
  const term=search.value.trim().toLowerCase()
  return props.resources.filter(r=>!r.personal && !r.shared && r.type===tab.value.type)
    .map(resourceCard).filter(c=>
      [c.r.name,c.r.desc,c.r.toolIdentifier,c.category,c.origin].join(' ').toLowerCase().includes(term))
})
function openMine(currentType=false) {
  const query=currentType ? {view:'mine',type:tab.value.label} : {view:'mine',fromType:tab.value.label}
  router.push({path:'/resources',query})
}
watch([tab,()=>demo.scene],()=>{search.value=''})
</script>
<template>
  <ResourceDirectory v-model:search="search" class="catalog" :placeholder="'搜索'+tab.label"
    title="资源中心" :tabs="centerTabs" :active="tab.type"
    @select="type=>router.push({path:'/resources',query:{type:centerTab(type).label}})">
    <template #shortcut>
      <button class="directory-shortcut" @click="openMine()"><FolderOpen :size="15"/>我的资源</button>
    </template>
    <template #actions>
      <ElButton class="collection" :icon="CircleCheck" @click="openMine(true)">{{ tab.status }} ({{ count }})</ElButton>
    </template>
    <div v-if="items.length" class="resource-grid">
      <PortalResourceCard v-for="card in items" :key="card.r.id" :card="card" mode="catalog"
        @open="emit('open',card.r)" @activate="emit('activate',card.r)" @edit="emit('edit',card.r)"/>
    </div>
    <div v-else class="p-empty" role="status">
      <SearchX :size="32"/>
      <template v-if="search.trim()">
        <p>没有匹配的{{ tab.label }}</p><button class="p-link" @click="search=''">清空搜索</button>
      </template>
      <p v-else>暂无可用的{{ tab.label }}</p>
    </div>
  </ResourceDirectory>
</template>
