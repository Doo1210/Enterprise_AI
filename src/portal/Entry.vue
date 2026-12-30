<script setup lang="ts">
import { useRoute } from 'vue-router'
import Center from './Center.vue'
import Resources from './Resources.vue'
import './portal.css'

const route=useRoute()
</script>
<template>
  <div class="portal-ui">
    <Center v-if="route.path==='/apps'"/>
    <Resources v-else-if="route.path==='/resources'"/>
  </div>
</template>
