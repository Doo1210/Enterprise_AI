<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { ElInput } from 'element-plus'
import DetailBreadcrumbs, { type DetailBreadcrumbParent } from '@/business/components/DetailBreadcrumbs.vue'
import { Search, X } from 'lucide-vue-next'
import { useOrganizationAdminStore } from '@/business/stores/organizationAdmin'
import { themeVars } from '@/business/themeColors'
import '@/business/styles.css'
import './resourceDirectory.css'

const props=defineProps<{
  title:string
  tabsLabel?:string
  parent?:DetailBreadcrumbParent | DetailBreadcrumbParent[]
  placeholder:string
  tabs?:readonly {type:string;label:string}[]
  active?:string
  category?:string
}>()
const emit=defineEmits<{select:[type:string]}>()
const search=defineModel<string>('search',{required:true})
const organization=useOrganizationAdminStore()
const theme=computed(()=>themeVars(organization.appearance.theme))
const list=ref<HTMLElement>()
const segments=ref<HTMLElement>()
const field=ref<InstanceType<typeof ElInput>>()
const toggle=ref<HTMLButtonElement>()
const searching=ref(false)
async function toggleSearch() {
  searching.value=!searching.value
  await nextTick()
  if(searching.value)field.value?.focus()
  else toggle.value?.focus()
}
watch([search,()=>props.category,()=>props.active,()=>props.tabs],()=>{
  list.value?.scrollTo(0,0)
})
watch([()=>props.active,()=>props.tabs],async()=>{
  searching.value=false
  await nextTick()
  segments.value?.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})
},{immediate:true})
</script>

<template>
  <div class="business-root resource-directory" :style="theme">
    <section class="page-surface page-with-control-inset list-page" :aria-label="title">
      <header class="page-controls" :class="{'is-searching':searching}">
        <div class="page-title-row">
          <DetailBreadcrumbs v-if="parent" :parent="parent" :title="title" heading="h1"/>
          <h1 v-else>{{ title }}</h1>
          <slot name="shortcut"/>
        </div>
        <div class="page-tab-toolbar resource-toolbar">
          <nav v-if="tabs" ref="segments" class="types page-segments" :aria-label="tabsLabel || '资源类型'">
            <button v-for="tab in tabs" :key="tab.type" class="page-segment" :aria-pressed="tab.type===active"
              @click="emit('select',tab.type)">{{ tab.label }}</button>
          </nav>
          <slot name="filter"/>
          <ElInput ref="field" v-model="search" class="directory-search filter-field" type="search" :prefix-icon="Search"
            :placeholder="placeholder" :aria-label="placeholder" clearable @keydown.esc="searching && toggleSearch()"/>
          <button ref="toggle" class="icon-button search-toggle" :class="{filtered:search.trim()}" :aria-expanded="searching"
            :aria-label="searching?'关闭搜索':search.trim()?'打开搜索（已筛选）':'打开搜索'" @click="toggleSearch">
            <component :is="searching?X:Search" :size="16"/>
          </button>
          <div class="page-toolbar-controls directory-actions"><slot name="actions"/></div>
        </div>
      </header>
      <div ref="list" class="list-scroll resource-table">
        <slot/>
      </div>
    </section>
  </div>
</template>
