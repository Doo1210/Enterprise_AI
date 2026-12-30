<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { ChevronRight } from 'lucide-vue-next'
import { useShell } from '@/store'
const route = useRoute()
const shell = useShell()
const page = computed(() => shell.links.find(link => link.path === route.path)!)
const directory = computed(() => shell.links.filter(l=>l.id !== 'overview'))
</script>

<template>
  <section class="overview">
    <div class="crumb">{{ page.platform === 'studio' ? shell.space : page.area }} <ChevronRight :size="13"/> {{ page.group || page.title }}</div>
    <h1>{{ page.title }}</h1>
    <template v-if="page.id === 'overview'">
      <div class="directory">
        <RouterLink v-for="item in directory" :key="item.id" :to="item.path">
          <component :is="item.icon" :size="18" :style="{color:item.color || 'var(--blue)'}"/>
          {{ item.title }}<ChevronRight :size="15"/>
        </RouterLink>
      </div>
    </template>
    <div v-else class="empty">
      <component :is="page.icon" :size="38"/>
      <p>{{ page.title }}{{ page.group === '工作台' ? '工作台' : '' }}</p>
      <small>导航原型 · 功能页面待设计</small>
      <RouterLink :to="shell.home">返回{{ page.area }}</RouterLink>
    </div>
  </section>
</template>
