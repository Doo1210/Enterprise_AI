<script setup lang="ts">
import { categories, type Notice } from '@/notifications'
defineProps<{ kind: Notice['kind'] }>()
</script>
<template>
  <span class="notice-symbol" :class="categories[kind][2]" aria-hidden="true">
    <component :is="categories[kind][1]" :size="18"/>
  </span>
</template>
<style scoped>
.notice-symbol { display:grid;place-items:center;width:34px;height:34px;border-radius:10px;color:var(--rail-accent);background:var(--rail-selected) }
.green { color:#087e78;background:#e7f7f4 }
.purple { color:#7552c9;background:#f1edff }
.amber { color:#a56314;background:#fff3df }
.red { color:#bf4141;background:#fff0f0 }
</style>
