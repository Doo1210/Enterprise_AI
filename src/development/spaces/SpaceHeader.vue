<script setup lang="ts">
import { useRoute } from 'vue-router'
import PageHeader from '@/business/components/PageHeader.vue'
import type { Space } from './store'
import { spaceSections } from './sections'
defineProps<{managed?:Space;title:string}>()
const route=useRoute()
</script>
<template>
  <PageHeader :title="managed?.name??title" :parent="managed?{label:'开发空间',to:{query:{...route.query,space:undefined,tab:undefined,kind:undefined}}}:title==='资源授权'?{label:'空间设置',to:'/space/settings'}:undefined">
    <template v-if="managed?.disabled" #after-title><span class="paused">已停用</span></template>
    <template v-if="$slots.actions" #actions><slot name="actions"/></template>
    <nav v-if="managed" class="page-tabs" aria-label="空间管理">
      <RouterLink v-for="tab in spaceSections(managed)" :key="tab.id" class="page-tab"
        :to="{query:{...route.query,tab:tab.id,kind:undefined}}" :aria-current="(route.query.tab||'settings')===tab.id?'page':undefined">{{ tab.title }}</RouterLink>
    </nav>
    <slot/>
  </PageHeader>
</template>
<style scoped>
.paused { color:var(--muted); font-size:13px; white-space:nowrap }
</style>
