<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { LockKeyhole } from 'lucide-vue-next'
import { useSpaces } from './store'
import { useShell } from '@/store'
import PageHeader from '@/business/components/PageHeader.vue'
import { themeVars } from '@/business/themeColors'
import '@/business/styles.css'
import Settings from './Settings.vue'
import Members from './Members.vue'
import Activity from './Activity.vue'
import Usage from './Usage.vue'
import Grants from './Grants.vue'
const d=useSpaces()
const route=useRoute()
const shell=useShell()
const title=computed(()=>shell.links.find(l=>l.path===route.path)?.title||'空间管理')
</script>
<template>
  <div class="business-root space-management" :style="themeVars(shell.logos.theme)">
    <section class="page-surface page-with-control-inset list-page" :aria-label="title">
      <Grants v-if="route.path==='/space/settings'&&route.query.tab==='grants'&&!d.current.personal"/>
      <Settings v-else-if="route.path==='/space/settings'"/>
      <Members v-else-if="route.path==='/space/members'"/>
      <template v-else-if="!d.manage">
        <PageHeader :title="title"/>
        <div class="empty"><LockKeyhole :size="24"/><p>仅空间所有者和空间管理员可查看{{ title }}。</p>
          <RouterLink to="/space/members">查看我的空间角色</RouterLink>
        </div>
      </template>
      <Usage v-else-if="route.path==='/space/usage'"/>
      <Activity v-else/>
    </section>
  </div>
</template>
<style scoped>
.space-management { height:100%; overflow:auto }
.empty { margin:64px auto; text-align:center; color:var(--muted); line-height:2.2 }
.empty a { color:var(--accent) }
</style>
