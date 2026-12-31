<script setup lang="ts">
import { useRoute } from 'vue-router'
const route=useRoute()
</script>

<template>
  <nav class="page-tabs" aria-label="资源详情">
    <RouterLink class="page-tab" :to="{path:route.path,query:{...route.query,section:undefined,tab:undefined}}">资源详情</RouterLink>
    <button class="page-tab" aria-current="page">版本管理</button>
  </nav>
</template>
