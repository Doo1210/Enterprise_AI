<script setup lang="ts">
import { ShieldCheck } from 'lucide-vue-next'
import { useShell } from '@/store'
import { platformUrl } from '@/navigation'
const shell = useShell()
</script>

<template>
  <section class="empty">
    <ShieldCheck :size="36" />
    <RouterLink v-if="shell.allowed" :to="shell.home">进入{{ shell.title }}</RouterLink>
    <template v-else>
      <h1>当前账号没有{{ shell.title }}权限</h1>
      <p>点击左下角头像，选择「切换账号」即可更换演示账号。</p>
      <a :href="platformUrl('portal')">前往应用平台</a>
    </template>
  </section>
</template>

<style scoped>
h1 { font-size: 18px; margin-top: 14px }
.empty p { font-size: 14px; color: var(--muted); margin: 8px }
</style>
