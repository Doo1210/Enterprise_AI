<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import { useRoute } from 'vue-router'
import { useSpaces } from '../spaces/store'
import Studio from './Studio.vue'
const spaces=useSpaces()
const route=useRoute()
const CodeStudio=defineAsyncComponent(()=>import('../views/DevelopmentView.vue'))
</script>
<template>
  <CodeStudio v-if="route.query.app&&spaces.edit&&spaces.current.demo" :key="spaces.me"/>
  <Studio v-else/>
</template>
