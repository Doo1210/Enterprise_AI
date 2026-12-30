<script setup lang="ts">
import { kinds, type Kind } from './objects'
defineProps<{kind:Kind; size?:number}>()
</script>
<template>
  <i class="obj-icon" :style="{color:kinds[kind].color}"><component :is="kinds[kind].icon" :size="size||16"/></i>
</template>
<style scoped>
.obj-icon { display:inline-grid; place-items:center; flex:none; width:27px; height:27px; background:color-mix(in srgb,currentColor 10%,white); border-radius:8px }
</style>
