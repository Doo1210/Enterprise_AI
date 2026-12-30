<script setup lang="ts">
import type { LucideIcon } from 'lucide-vue-next'
defineProps<{ item:{icon:LucideIcon;color:string}; size?:number }>()
</script>
<template><i class="tile" :style="{'--tone':item.color,'--edge':(size||42)+'px'}"><component :is="item.icon" :size="Math.round((size||42)*.53)"/></i></template>
<style scoped>
.tile { flex:none;display:grid;place-items:center;width:var(--edge);height:var(--edge);color:var(--tone);background:linear-gradient(140deg,color-mix(in srgb,var(--tone) 9%,white),color-mix(in srgb,var(--tone) 16%,white));border-radius:28% }
</style>
