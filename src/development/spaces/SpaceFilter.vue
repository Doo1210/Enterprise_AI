<script setup lang="ts">
import { ChevronDown } from 'lucide-vue-next'
defineProps<{label:string}>()
const value=defineModel<string>({required:true})
</script>
<template>
  <div class="type-filter">
    <select v-model="value" :aria-label="label" class="filter-field"><slot/></select>
    <ChevronDown :size="14" aria-hidden="true"/>
  </div>
</template>
<style scoped>
.type-filter { position:relative; min-width:0; max-width:100% }
.type-filter select.filter-field { appearance:none; width:100%; min-width:120px; padding-right:30px; text-overflow:ellipsis; cursor:pointer }
.type-filter svg { position:absolute; right:10px; top:50%; transform:translateY(-50%); pointer-events:none; color:var(--muted) }
</style>
