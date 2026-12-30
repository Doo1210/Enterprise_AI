<script setup lang="ts">
import DetailBreadcrumbs, { type DetailBreadcrumbParent } from './DetailBreadcrumbs.vue'

import { useAdminSection } from '../adminSection'
import { ref, watch, nextTick } from 'vue'

const section = useAdminSection()
const tabs = ref<HTMLElement>()
watch(() => section.value?.page.id, async () => {
  await nextTick()
  tabs.value?.querySelector('[aria-current="page"]')?.scrollIntoView({block:'nearest',inline:'nearest'})
}, {immediate:true})
defineProps<{ adminTabs?: boolean; title: string; titleId?: string; parent?: DetailBreadcrumbParent | DetailBreadcrumbParent[] }>()
</script>

<template>
  <header class="page-controls">
    <div class="page-title-row">
      <div class="page-title-start">
        <DetailBreadcrumbs v-if="parent" :parent="parent" :title="title" :title-id="titleId" heading="h1" />
        <h1 v-else :id="titleId">{{ adminTabs && section ? section.item.title : title }}</h1>
        <slot name="after-title" />
      </div>
      <div v-if="$slots.actions" class="page-toolbar-controls">
        <slot name="actions" />
      </div>
    </div>
    <nav v-if="adminTabs && section?.item.pages" ref="tabs" class="page-tabs admin-page-tabs" :aria-label="section.item.title + '分类'">
      <RouterLink v-for="page in section.item.pages" :key="page.id" :to="'/' + page.id" class="page-tab"
        :aria-current="section.page.id === page.id ? 'page' : undefined">{{ page.title }}</RouterLink>
    </nav>
    <slot />
  </header>
</template>
