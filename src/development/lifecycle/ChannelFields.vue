<script setup lang="ts">
import type { Target } from './channels'
defineProps<{target:Target}>()
</script>
<template>
  <div v-if="target.type==='API 调用'" class="lc-form">
    <div class="lc-grid">
      <label class="lc-field">身份认证<select v-model="target.auth"><option>API Key</option><option>OAuth 2.0</option></select></label>
      <label class="lc-field">调用频率（次/分钟）<input type="number" min="1" max="100000" v-model.number="target.limit"/></label>
    </div>
    <label class="lc-field">IP 白名单（选填）<input v-model.trim="target.ips" placeholder="多个 IPv4 地址用逗号分隔"/></label>
  </div>
</template>
