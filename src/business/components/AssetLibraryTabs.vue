<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { AssetType } from '@/business/assetAccess'
import { assetCatalogTab, assetCatalogTabs } from '@/business/resourceNavigation'
import FilterTabs from './FilterTabs.vue'

const props = defineProps<{ type: AssetType }>()
const route = useRoute()
const router = useRouter()
const options = computed(() => assetCatalogTabs(props.type))
const selection = computed({
  get: () => route.path==='/library'?'shared':assetCatalogTab(props.type, route.query),
  set: (value) => {
    const query={...route.query,scope:undefined,tab:value||undefined}
    void router.push(route.path==='/library'?{name:'asset-resources',query:{...query,type:'技能'}}:{query})
  },
})
</script>

<template>
  <FilterTabs v-if="options.length" v-model="selection" label="资源目录页签" :options="options" />
</template>
